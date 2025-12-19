import * as vscode from 'vscode';
import { ChatAnalyzer } from './chatAnalyzer';
import { AgentsMdParser } from './agentsMdParser';
import { AgentsMdUpdater } from './agentsMdUpdater';
import { SuggestionProvider } from './suggestionProvider';
import { ChatResponse, ISuggestionAnalyzer } from './types';
import { CopilotSuggestionAnalyzer } from './analyzers/copilotAnalyzer';
import { LMStudioSuggestionAnalyzer } from './analyzers/lmStudioAnalyzer';
import { FakeSuggestionAnalyzer } from './analyzers/FakeSuggestionAnalyzer';

// Factory function to create analyzer based on configuration
function createAnalyzer(): ISuggestionAnalyzer {
    const config = vscode.workspace.getConfiguration('aiChatAnalyzer');
    const analyzerType = config.get<string>('analyzer') || 'copilot';

    if (analyzerType === 'lmstudio') {
        return new LMStudioSuggestionAnalyzer();
    } else if (analyzerType === 'fake') {
        return new FakeSuggestionAnalyzer();
    } else {
        return new CopilotSuggestionAnalyzer();
    }
}

// Global references for dynamic reconfiguration
let currentAnalyzer: ISuggestionAnalyzer;
let currentSuggestionProvider: SuggestionProvider | null = null;

export function activate(context: vscode.ExtensionContext) {
    console.log('VS Code AI Chat Analyzer extension is now active!');
    vscode.window.showInformationMessage('AI Chat Analyzer is now active and monitoring your chat feedback.');
    
    const chatAnalyzer = new ChatAnalyzer();
    
    // Initialize analyzer
    currentAnalyzer = createAnalyzer();

    // Create a chat participant to capture feedback
    const participant = vscode.chat.createChatParticipant('vscode-ai-chat-analyzer.feedback', async (
        request: vscode.ChatRequest,
        context: vscode.ChatContext,
        stream: vscode.ChatResponseStream,
        token: vscode.CancellationToken
    ): Promise<vscode.ChatResult> => {
        // This participant just captures feedback, doesn't respond to chat
        stream.markdown('Chat analyzer is listening for feedback...');
        
        return {
            metadata: {
                response: request.prompt,
                timestamp: Date.now()
            }
        };
    });

    // Register feedback handler on the chat participant
    participant.onDidReceiveFeedback(async (feedback: vscode.ChatResultFeedback) => {
        const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
        if (!workspaceFolder) {
            return;
        }

        try {
            const agentsMdPath = vscode.Uri.joinPath(workspaceFolder.uri, 'AGENTS.md').fsPath;
            const agentsMdParser = new AgentsMdParser(agentsMdPath);
            const agentsMdUpdater = new AgentsMdUpdater(agentsMdPath);
            const suggestionProvider = new SuggestionProvider(chatAnalyzer, agentsMdParser, agentsMdUpdater, currentAnalyzer);

            // Extract chat response content from metadata
            const chatContent = feedback.result.metadata?.response || 'Unknown response';
            
            // Convert feedback kind to accuracy score
            // Helpful (kind: 1) = high accuracy (0.9)
            // Unhelpful (kind: 0) = low accuracy (0.3)
            const accuracy = feedback.kind === vscode.ChatResultFeedbackKind.Helpful ? 0.9 : 0.3;
            
            const chatResponse: ChatResponse = {
                id: `${Date.now()}`,
                content: chatContent,
                accuracy: accuracy
            };

            // Analyze the feedback
            const suggestions = await suggestionProvider.generateSuggestions([chatResponse]);
            await agentsMdUpdater.updateAgents(suggestions);
            
            const feedbackType = feedback.kind === vscode.ChatResultFeedbackKind.Helpful ? 'positive' : 'negative';
            vscode.window.showInformationMessage(
                `Recorded ${feedbackType} feedback. AGENTS.md updated with analysis.`
            );
        } catch (error: any) {
            console.error('Error handling chat feedback:', error);
            const config = vscode.workspace.getConfiguration('aiChatAnalyzer');
            const analyzerType = config.get<string>('analyzer') || 'copilot';
            
            let troubleshootMsg = 'Failed to analyze chat feedback. ';
            if (analyzerType === 'copilot') {
                troubleshootMsg += 'Check that GitHub Copilot is enabled and you are signed in. ';
            } else {
                troubleshootMsg += 'Check that LM Studio is running with a model loaded. ';
            }
            troubleshootMsg += `Error: ${error.message || error}`;
            
            vscode.window.showErrorMessage(troubleshootMsg);
        }
    });

    // Keep the manual command for backwards compatibility and testing
    const manualCommand = vscode.commands.registerCommand('vscode-ai-chat-analyzer.analyzeChat', async () => {
        const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
        if (!workspaceFolder) {
            vscode.window.showErrorMessage('No workspace folder found');
            return;
        }
        
        try {
            const agentsMdPath = vscode.Uri.joinPath(workspaceFolder.uri, 'AGENTS.md').fsPath;
            const agentsMdParser = new AgentsMdParser(agentsMdPath);
            const agentsMdUpdater = new AgentsMdUpdater(agentsMdPath);
            const suggestionProvider = new SuggestionProvider(chatAnalyzer, agentsMdParser, agentsMdUpdater, currentAnalyzer);
            
            const chatResponsesInput = await vscode.window.showInputBox({ 
                prompt: 'Enter AI chat response for manual analysis',
                placeHolder: 'Paste the chat response here...'
            });
            
            if (chatResponsesInput) {
                const accuracy = await vscode.window.showQuickPick(
                    ['High (0.9)', 'Medium (0.7)', 'Low (0.3)'],
                    { placeHolder: 'Select accuracy level' }
                );
                
                const accuracyValue = accuracy?.includes('High') ? 0.9 : 
                                     accuracy?.includes('Medium') ? 0.7 : 0.3;
                
                const chatResponse: ChatResponse = {
                    id: `manual-${Date.now()}`,
                    content: chatResponsesInput,
                    accuracy: accuracyValue
                };
                
                const suggestions = await suggestionProvider.generateSuggestions([chatResponse]);
                await agentsMdUpdater.updateAgents(suggestions);
                vscode.window.showInformationMessage('AGENTS.md has been updated based on the analysis.');
            }
        } catch (error: any) {
            console.error('Error in manual analysis:', error);
            const config = vscode.workspace.getConfiguration('aiChatAnalyzer');
            const analyzerType = config.get<string>('analyzer') || 'copilot';
            
            let troubleshootMsg = 'Failed to analyze chat response. ';
            if (analyzerType === 'copilot') {
                troubleshootMsg += 'Check that GitHub Copilot is enabled and you are signed in. ';
            } else {
                troubleshootMsg += 'Check that LM Studio is running with a model loaded. ';
            }
            troubleshootMsg += `Error: ${error.message || error}`;
            
            vscode.window.showErrorMessage(troubleshootMsg);
        }
    });

    // Watch for configuration changes
    const configWatcher = vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('aiChatAnalyzer')) {
            const config = vscode.workspace.getConfiguration('aiChatAnalyzer');
            const analyzerType = config.get<string>('analyzer');
            
            // If analyzer type changed, recreate the analyzer
            const previousAnalyzerType = currentAnalyzer instanceof CopilotSuggestionAnalyzer ? 'copilot' : 'lmstudio';
            if (analyzerType !== previousAnalyzerType) {
                currentAnalyzer = createAnalyzer();
                vscode.window.showInformationMessage(`Switched to ${analyzerType} analyzer`);
            }
        }
    });

    context.subscriptions.push(participant, manualCommand, configWatcher);
}

export function deactivate() {}