import * as vscode from 'vscode';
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
    } else if (analyzerType === 'copilot') {
        return new CopilotSuggestionAnalyzer();
    } else {
        throw new Error(`Unknown analyzer type: ${analyzerType}`);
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
    analyzer: ISuggestionAnalyzer
): SuggestionProvider {
    const agentsMdPath = vscode.Uri.joinPath(workspaceFolder.uri, 'AGENTS.md').fsPath;
    const agentsMdParser = new AgentsMdParser(agentsMdPath);
    const agentsMdUpdater = new AgentsMdUpdater(agentsMdPath);
    return new SuggestionProvider(agentsMdParser, agentsMdUpdater, analyzer);
}

// Process suggestions for a single chat response
async function processSuggestions(
    suggestionProvider: SuggestionProvider,
    chatResponse: ChatResponse
): Promise<{ applied: number } | null> {
    const suggestions = await suggestionProvider.generateSuggestions(chatResponse);
    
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
    
    // Initialize analyzer
    currentAnalyzer = createAnalyzer();

    // Create a chat participant to capture feedback with natural language
    const participant = vscode.chat.createChatParticipant('vscode-ai-chat-analyzer.feedback', async (
        request: vscode.ChatRequest,
        context: vscode.ChatContext,
        stream: vscode.ChatResponseStream,
        token: vscode.CancellationToken
    ): Promise<vscode.ChatResult> => {
        const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
        if (!workspaceFolder) {
            stream.markdown('❌ No workspace folder found. Please open a workspace with an AGENTS.md file.');
            return { metadata: { error: 'No workspace folder' } };
        }

        // Extract conversation history from the chat context
        // Note: context.history only contains turns for THIS participant
        // To get context from other participants, users can paste/reference it
        const historyContext = context.history.map(turn => {
            if (turn instanceof vscode.ChatRequestTurn) {
                return `User: ${turn.prompt}`;
            } else if (turn instanceof vscode.ChatResponseTurn) {
                // Extract text content from response parts
                const responseText = turn.response
                    .filter((part): part is vscode.ChatResponseMarkdownPart => part instanceof vscode.ChatResponseMarkdownPart)
                    .map(part => part.value.value)
                    .join('\n');
                return `Assistant: ${responseText}`;
            }
            return '';
        }).filter(s => s).join('\n\n');

        // The user's current feedback/instruction
        const userFeedback = request.prompt;

        // Check if user included any references (e.g., selected code, files)
        const references = request.references.map(ref => {
            const value = ref.value;
            if (typeof value === 'string') {
                return value;
            } else if (value instanceof vscode.Uri) {
                return `[File: ${value.fsPath}]`;
            } else if (value && typeof value === 'object' && 'uri' in value) {
                return `[Location: ${(value as vscode.Location).uri.fsPath}]`;
            }
            return '[Reference]';
        }).join('\n');

        // Handle slash commands
        const command = request.command;
        
        // /show command - display current AGENTS.md
        if (command === 'show') {
            try {
                const agentsMdPath = vscode.Uri.joinPath(workspaceFolder.uri, 'AGENTS.md');
                const content = await vscode.workspace.fs.readFile(agentsMdPath);
                const text = Buffer.from(content).toString('utf8');
                stream.markdown(`📄 **Current AGENTS.md content:**\n\n\`\`\`markdown\n${text}\n\`\`\``);
                return { metadata: { command: 'show' } };
            } catch (error) {
                stream.markdown('❌ No AGENTS.md file found in this workspace. One will be created when you add your first feedback.');
                return { metadata: { error: 'No AGENTS.md' } };
            }
        }

        // Build command-specific context prefix
        let commandPrefix = '';
        let commandEmoji = '📝';
        switch (command) {
            case 'learn':
                commandPrefix = 'POSITIVE PATTERN TO REINFORCE: ';
                commandEmoji = '✅';
                break;
            case 'stop':
                commandPrefix = 'NEGATIVE BEHAVIOR TO STOP: ';
                commandEmoji = '🛑';
                break;
            case 'remember':
                commandPrefix = 'PROJECT-SPECIFIC RULE TO REMEMBER: ';
                commandEmoji = '📌';
                break;
            default:
                commandPrefix = '';
                commandEmoji = '📝';
        }

        stream.markdown(`${commandEmoji} **Processing your feedback...**\n\n`);
        
        if (historyContext) {
            stream.markdown(`📜 Found ${context.history.length} previous turns in this conversation.\n\n`);
        }

        try {
            const suggestionProvider = createSuggestionProvider(workspaceFolder, currentAnalyzer);

            // Build rich context for the analyzer with command-specific prefix
            const feedbackContext = [
                `## User Feedback/Instruction`,
                commandPrefix + userFeedback,
                references ? `\n## Referenced Content\n${references}` : '',
                historyContext ? `\n## Conversation History\n${historyContext}` : ''
            ].filter(s => s).join('\n\n');

            // Create a chat response with the rich context
            // High accuracy (0.9) since this is explicit user instruction
            const chatResponse: ChatResponse = {
                id: `feedback-${Date.now()}`,
                content: feedbackContext,
                accuracy: 0.9  // User is explicitly telling us what to learn
            };

            const suggestions = await suggestionProvider.generateSuggestions(chatResponse);
            
            if (suggestions.length === 0) {
                stream.markdown('ℹ️ No suggestions generated. Try being more specific about what should be added to AGENTS.md.');
                return { metadata: { suggestions: 0 } };
            }

            stream.markdown(`\n✅ Generated **${suggestions.length}** suggestion(s) for AGENTS.md:\n\n`);
            suggestions.forEach((s, i) => {
                stream.markdown(`${i + 1}. **${s.description || 'Suggestion'}**\n   ${s.text}\n\n`);
            });

            // Show selection UI
            const selectedSuggestionIds = await showSuggestionSelection(suggestions);
            
            if (selectedSuggestionIds === null || selectedSuggestionIds.length === 0) {
                stream.markdown('\n⏭️ No suggestions applied.');
                return { metadata: { applied: 0 } };
            }

            const selectedSuggestions = suggestions.filter(s => selectedSuggestionIds.includes(s.id));
            await suggestionProvider.updateAgentsMd(selectedSuggestions);
            
            stream.markdown(`\n🎉 Applied **${selectedSuggestions.length}** suggestion(s) to AGENTS.md!`);
            
            return {
                metadata: {
                    feedback: userFeedback,
                    applied: selectedSuggestions.length,
                    timestamp: Date.now()
                }
            };
        } catch (error: any) {
            console.error('Error processing feedback:', error);
            stream.markdown(`\n❌ Error: ${error.message || error}`);
            return { metadata: { error: error.message } };
        }
    });

    // Register feedback handler on the chat participant
    participant.onDidReceiveFeedback(async (feedback: vscode.ChatResultFeedback) => {
        const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
        if (!workspaceFolder) {
            return;
        }

        try {
            const suggestionProvider = createSuggestionProvider(workspaceFolder, currentAnalyzer);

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

            const result = await processSuggestions(suggestionProvider, chatResponse);
            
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
            const suggestionProvider = createSuggestionProvider(workspaceFolder, currentAnalyzer);
            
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
            
            await processSuggestions(suggestionProvider, chatResponse);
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