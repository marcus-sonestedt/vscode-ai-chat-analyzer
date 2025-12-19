import * as vscode from 'vscode';
import { ChatAnalyzer } from './chatAnalyzer';
import { AgentsMdParser } from './agentsMdParser';
import { AgentsMdUpdater } from './agentsMdUpdater';
import { SuggestionProvider } from './suggestionProvider';
import { ChatResponse, ISuggestionAnalyzer } from './types';
import { CopilotSuggestionAnalyzer } from './analyzers/copilotAnalyzer';
import { LMStudioSuggestionAnalyzer } from './analyzers/lmStudioAnalyzer';
import { FakeSuggestionAnalyzer } from './analyzers/FakeSuggestionAnalyzer';
import { showSuggestionSelection, showUpdateSuccess } from './suggestionUi';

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

// Build troubleshooting error message based on analyzer type
function buildTroubleshootMessage(baseMessage: string, error: any): string {
    const config = vscode.workspace.getConfiguration('aiChatAnalyzer');
    const analyzerType = config.get<string>('analyzer') || 'copilot';
    
    let troubleshootMsg = baseMessage;
    if (analyzerType === 'copilot') {
        troubleshootMsg += 'Check that GitHub Copilot is enabled and you are signed in. ';
    } else {
        troubleshootMsg += 'Check that LM Studio is running with a model loaded. ';
    }
    troubleshootMsg += `Error: ${error.message || error}`;
    
    return troubleshootMsg;
}

// Create SuggestionProvider for a workspace folder
function createSuggestionProvider(
    workspaceFolder: vscode.WorkspaceFolder,
    chatAnalyzer: ChatAnalyzer,
    analyzer: ISuggestionAnalyzer
): SuggestionProvider {
    const agentsMdPath = vscode.Uri.joinPath(workspaceFolder.uri, 'AGENTS.md').fsPath;
    const agentsMdParser = new AgentsMdParser(agentsMdPath);
    const agentsMdUpdater = new AgentsMdUpdater(agentsMdPath);
    return new SuggestionProvider(chatAnalyzer, agentsMdParser, agentsMdUpdater, analyzer);
}

// Process suggestions: show UI, let user select, and apply selected suggestions
async function processSuggestions(
    suggestionProvider: SuggestionProvider,
    chatResponses: ChatResponse[]
): Promise<{ applied: number } | null> {
    const suggestions = await suggestionProvider.generateSuggestions(chatResponses);
    
    if (suggestions.length === 0) {
        vscode.window.showInformationMessage('No suggestions generated from the analysis.');
        return { applied: 0 };
    }

    const selectedSuggestionIds = await showSuggestionSelection(suggestions);
    
    if (selectedSuggestionIds === null) {
        // User cancelled
        return null;
    }

    if (selectedSuggestionIds.length === 0) {
        vscode.window.showInformationMessage('No suggestions selected. AGENTS.md was not updated.');
        return { applied: 0 };
    }

    const selectedSuggestions = suggestions.filter(s => selectedSuggestionIds.includes(s.id));
    await suggestionProvider.updateAgentsMd(selectedSuggestions);
    showUpdateSuccess(selectedSuggestions.length);
    
    return { applied: selectedSuggestions.length };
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
            const suggestionProvider = createSuggestionProvider(workspaceFolder, chatAnalyzer, currentAnalyzer);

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

            const result = await processSuggestions(suggestionProvider, [chatResponse]);
            
            if (result && result.applied > 0) {
                const feedbackType = feedback.kind === vscode.ChatResultFeedbackKind.Helpful ? 'positive' : 'negative';
                console.log(`Applied ${result.applied} ${feedbackType} feedback suggestions to AGENTS.md`);
            }
        } catch (error: any) {
            console.error('Error handling chat feedback:', error);
            vscode.window.showErrorMessage(
                buildTroubleshootMessage('Failed to analyze chat feedback. ', error)
            );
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
            const suggestionProvider = createSuggestionProvider(workspaceFolder, chatAnalyzer, currentAnalyzer);
            
            const chatResponsesInput = await vscode.window.showInputBox({ 
                prompt: 'Enter AI chat response for manual analysis',
                placeHolder: 'Paste the chat response here...'
            });
            
            if (!chatResponsesInput) {
                return;
            }

            const accuracy = await vscode.window.showQuickPick(
                ['High (0.9)', 'Medium (0.7)', 'Low (0.3)'],
                { placeHolder: 'Select accuracy level' }
            );
            
            if (!accuracy) {
                return;
            }

            const accuracyValue = accuracy.includes('High') ? 0.9 : 
                                 accuracy.includes('Medium') ? 0.7 : 0.3;
            
            const chatResponse: ChatResponse = {
                id: `manual-${Date.now()}`,
                content: chatResponsesInput,
                accuracy: accuracyValue
            };
            
            await processSuggestions(suggestionProvider, [chatResponse]);
        } catch (error: any) {
            console.error('Error in manual analysis:', error);
            vscode.window.showErrorMessage(
                buildTroubleshootMessage('Failed to analyze chat response. ', error)
            );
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