import { ChatResponse, ISuggestionAnalyzer, Suggestion } from '../types';
import { PromptBuilder } from './promptBuilder';
import * as vscode from 'vscode';

interface LMStudioMessage {
    role: 'system' | 'user' | 'assistant';
    content: string;
}

interface LMStudioRequest {
    model?: string;
    messages: LMStudioMessage[];
    temperature?: number;
    max_tokens?: number;
}

interface LMStudioResponse {
    choices: Array<{
        message: {
            role: string;
            content: string;
        };
        finish_reason: string;
    }>;
    error?: {
        message: string;
        type: string;
    };
}

export class LMStudioSuggestionAnalyzer implements ISuggestionAnalyzer {
    async analyzeSuggestions(
        analysisReport: { totalResponses: number; accurateResponses: number; accuracyRate: number; lowAccuracyResponses?: any[] },
        agentsData: any,
        chatResponses: ChatResponse[]
    ): Promise<Suggestion[]> {
        // Read configuration on each call for on-the-fly updates
        const config = vscode.workspace.getConfiguration('aiChatAnalyzer');
        const endpoint = config.get<string>('lmStudioEndpoint') || 'http://localhost:1234';
        const model = config.get<string>('lmStudioModel') || undefined;

        // Build prompt
        const { systemPrompt, userPrompt } = PromptBuilder.buildPrompt(
            analysisReport,
            agentsData,
            chatResponses
        );

        // Prepare request body (OpenAI-compatible format)
        const requestBody: LMStudioRequest = {
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt }
            ],
            temperature: 0.7,
            max_tokens: 4096
        };

        // Add model if specified (otherwise LM Studio uses loaded model)
        if (model) {
            requestBody.model = model;
        }

        const url = `${endpoint}/v1/chat/completions`;
        
        console.log('[LMStudio] Endpoint:', url);
        console.log('[LMStudio] Request body:', JSON.stringify(requestBody, null, 2));

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(requestBody)
            });

            // Handle HTTP errors
            if (!response.ok) {
                const errorText = await response.text();
                let errorMessage = `LM Studio returned HTTP ${response.status}`;
                
                try {
                    const errorJson = JSON.parse(errorText);
                    if (errorJson.error?.message) {
                        errorMessage += `: ${errorJson.error.message}`;
                    }
                } catch {
                    errorMessage += `: ${errorText.substring(0, 200)}`;
                }

                if (response.status === 404) {
                    throw new Error(
                        `${errorMessage}. Make sure LM Studio is running and has a model loaded. ` +
                        `Check that the endpoint "${endpoint}" is correct in settings (aiChatAnalyzer.lmStudioEndpoint).`
                    );
                } else if (response.status >= 500) {
                    throw new Error(
                        `${errorMessage}. LM Studio server error. Try restarting LM Studio or loading a different model.`
                    );
                } else {
                    throw new Error(errorMessage);
                }
            }

            // Parse response
            let data: LMStudioResponse;
            try {
                data = await response.json();
            } catch (parseError: any) {
                throw new Error(
                    `Failed to parse LM Studio response as JSON: ${parseError.message}. ` +
                    `Make sure LM Studio is running in server mode.`
                );
            }

            console.log('[LMStudio] Response received:', JSON.stringify(data, null, 2));

            // Check for API error in response
            if (data.error) {
                throw new Error(`LM Studio API error: ${data.error.message} (${data.error.type})`);
            }

            // Extract suggestions
            if (!data.choices || data.choices.length === 0) {
                throw new Error('LM Studio returned empty response. Try a different model or adjust parameters.');
            }

            const content = data.choices[0].message.content;
            
            // Parse suggestions (one per line, filtering empty lines)
            const suggestionTexts = content
                .split('\n')
                .map(s => s.trim())
                .filter(s => s.length > 0 && !s.match(/^[\d\-\*\.]+\s/)); // Remove numbering/bullets

            console.log('[LMStudio] Parsed suggestions:', suggestionTexts);

            if (suggestionTexts.length === 0) {
                throw new Error('LM Studio returned no valid suggestions. The model may need better prompting or fine-tuning.');
            }

            // Convert to Suggestion objects
            const suggestions: Suggestion[] = suggestionTexts.map((text, index) => ({
                id: `suggestion-${Date.now()}-${index}`,
                text: text,
                description: `Suggestion based on feedback analysis`,
                reasoning: `Generated from chat response analysis with accuracy score`
            }));

            return suggestions;

        } catch (error: any) {
            // Handle network errors
            if (error.cause?.code === 'ECONNREFUSED' || error.message?.includes('ECONNREFUSED')) {
                throw new Error(
                    `Cannot connect to LM Studio at "${endpoint}". ` +
                    `Please ensure LM Studio is running with server mode enabled. ` +
                    `Check the endpoint in settings (aiChatAnalyzer.lmStudioEndpoint).`
                );
            }

            if (error.cause?.code === 'ETIMEDOUT' || error.message?.includes('timeout')) {
                throw new Error(
                    `Request to LM Studio timed out. The model may be too slow or the server is overloaded. ` +
                    `Try using a smaller/faster model.`
                );
            }

            // Re-throw errors we've already formatted
            if (error.message?.includes('LM Studio')) {
                throw error;
            }

            // Generic error
            throw new Error(`LM Studio error: ${error.message || error}`);
        }
    }
}
