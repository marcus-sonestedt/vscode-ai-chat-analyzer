import * as vscode from 'vscode';
import { ChatResponse, ISuggestionAnalyzer } from '../types';
import { PromptBuilder } from './promptBuilder';

export class CopilotSuggestionAnalyzer implements ISuggestionAnalyzer {
    async analyzeSuggestions(
        analysisReport: { totalResponses: number; accurateResponses: number; accuracyRate: number; lowAccuracyResponses?: any[] },
        agentsData: any,
        chatResponses: ChatResponse[]
    ): Promise<string[]> {
        // Get configured model
        const config = vscode.workspace.getConfiguration('aiChatAnalyzer');
        const modelFamily = config.get<string>('copilotModel') || 'gpt-4o-mini';

        // Select Copilot model
        const models = await vscode.lm.selectChatModels({
            vendor: 'copilot',
            family: modelFamily
        });

        if (models.length === 0) {
            throw new Error(
                `No GitHub Copilot models available for family "${modelFamily}". ` +
                `Please ensure GitHub Copilot is enabled in VS Code and you are signed in. ` +
                `You can also try changing the 'aiChatAnalyzer.copilotModel' setting.`
            );
        }

        const model = models[0];

        // Build prompt
        const { systemPrompt, userPrompt } = PromptBuilder.buildPrompt(
            analysisReport,
            agentsData,
            chatResponses
        );

        // Create chat messages
        const messages = [
            vscode.LanguageModelChatMessage.User(systemPrompt),
            vscode.LanguageModelChatMessage.User(userPrompt)
        ];

        try {
            // Send request to Copilot
            const response = await model.sendRequest(messages, {}, new vscode.CancellationTokenSource().token);

            // Collect response
            let fullResponse = '';
            for await (const fragment of response.text) {
                fullResponse += fragment;
            }

            // Parse suggestions (one per line, filtering empty lines)
            const suggestions = fullResponse
                .split('\n')
                .map(s => s.trim())
                .filter(s => s.length > 0 && !s.match(/^[\d\-\*\.]+\s/)); // Remove numbering/bullets

            return suggestions;

        } catch (error: any) {
            if (error.message?.includes('model')) {
                throw new Error(
                    `Failed to get response from Copilot model "${modelFamily}": ${error.message}. ` +
                    `Try switching to a different model in settings (aiChatAnalyzer.copilotModel).`
                );
            }
            throw new Error(`Copilot API error: ${error.message || error}`);
        }
    }
}
