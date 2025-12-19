import * as vscode from 'vscode';
import { ChatResponse, ISuggestionAnalyzer, Suggestion } from '../types';
import { PromptBuilder } from './promptBuilder';

export class CopilotSuggestionAnalyzer implements ISuggestionAnalyzer {
    async analyzeSuggestions(
        analysisReport: { totalResponses: number; accurateResponses: number; accuracyRate: number; lowAccuracyResponses?: any[] },
        agentsData: any,
        chatResponses: ChatResponse[]
    ): Promise<Suggestion[]> {
        // Get configured model
        const config = vscode.workspace.getConfiguration('aiChatAnalyzer');
        const modelFamily = config.get<string>('copilotModel') || 'gpt-4o-mini';

        console.log('[Copilot] Using model family:', modelFamily);

        // Debug: List all available language models
        const allModels = await vscode.lm.selectChatModels();
        console.log('[Copilot] Total available models:', allModels.length);
        for (const m of allModels) {
            console.log(`[Copilot]   - Model: ${m.id}, vendor: ${m.vendor}, family: ${m.family}, version: ${m.version}`);
        }

        // Select Copilot model
        const models = await vscode.lm.selectChatModels({
            vendor: 'copilot',
            family: modelFamily
        });

        console.log('[Copilot] Available Copilot models for family', modelFamily + ':', models.length);

        if (models.length === 0) {
            // Try without family filter to see if any Copilot models exist
            const anyCopilotModels = await vscode.lm.selectChatModels({ vendor: 'copilot' });
            console.log('[Copilot] Available Copilot models (any family):', anyCopilotModels.length);
            for (const m of anyCopilotModels) {
                console.log(`[Copilot]   - Available: ${m.id}, family: ${m.family}`);
            }

            throw new Error(
                `No GitHub Copilot models available for family "${modelFamily}". ` +
                `Please ensure GitHub Copilot is enabled in VS Code and you are signed in. ` +
                `Available Copilot families: ${anyCopilotModels.map(m => m.family).join(', ') || 'none'}. ` +
                `You can change the 'aiChatAnalyzer.copilotModel' setting.`
            );
        }

        const model = models[0];
        console.log('[Copilot] Selected model:', model.id, 'vendor:', model.vendor, 'family:', model.family);

        // Build prompt
        const { systemPrompt, userPrompt } = PromptBuilder.buildPrompt(
            analysisReport,
            agentsData,
            chatResponses
        );

        console.log('[Copilot] System prompt length:', systemPrompt.length, 'chars');
        console.log('[Copilot] User prompt length:', userPrompt.length, 'chars');
        console.log('[Copilot] System prompt preview:', systemPrompt.substring(0, 150) + '...');
        console.log('[Copilot] User prompt preview:', userPrompt.substring(0, 150) + '...');

        // Create chat messages
        const messages = [
            vscode.LanguageModelChatMessage.User(systemPrompt),
            vscode.LanguageModelChatMessage.User(userPrompt)
        ];

        try {
            console.log('[Copilot] Sending request to model...');
            // Send request to Copilot
            const response = await model.sendRequest(messages, {}, new vscode.CancellationTokenSource().token);

            // Collect response
            let fullResponse = '';
            for await (const fragment of response.text) {
                fullResponse += fragment;
            }

            console.log('[Copilot] Response received:', fullResponse);

            // Parse suggestions (one per line, filtering empty lines)
            const suggestionTexts = fullResponse
                .split('\n')
                .map(s => s.trim())
                .filter(s => s.length > 0 && !s.match(/^[\d\-\*\.]+\s/)); // Remove numbering/bullets

            console.log('[Copilot] Parsed suggestions:', suggestionTexts);

            // Convert to Suggestion objects
            const suggestions: Suggestion[] = suggestionTexts.map((text, index) => ({
                id: `suggestion-${Date.now()}-${index}`,
                text: text,
                description: `Suggestion based on feedback analysis`,
                reasoning: `Generated from chat response analysis with accuracy score`
            }));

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
