import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { AgentsMdParser } from './agentsMdParser';
import { AgentsMdUpdater } from './agentsMdUpdater';
import { SuggestionProvider } from './suggestionProvider';
import { ChatResponse, ISuggestionAnalyzer } from './types';
import { CopilotSuggestionAnalyzer } from './analyzers/copilotAnalyzer';
import { LMStudioSuggestionAnalyzer } from './analyzers/lmStudioAnalyzer';
import { FakeSuggestionAnalyzer } from './analyzers/FakeSuggestionAnalyzer';
import { showSuggestionSelection, showUpdateSuccess } from './suggestionUi';
import { parseChatExportToText } from './chatExportParser';

// Default filename for exported chats
const CHAT_EXPORT_FILENAME = '.copilot-chat-export.md';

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

// Global references for dynamic reconfiguration
let currentAnalyzer: ISuggestionAnalyzer;
let currentSuggestionProvider: SuggestionProvider | null = null;

// Get the chat export file path for a workspace
function getChatExportPath(workspaceFolder: vscode.WorkspaceFolder): string {
    return path.join(workspaceFolder.uri.fsPath, CHAT_EXPORT_FILENAME);
}

// Read and parse chat content from the exported file
async function readChatExportFile(workspaceFolder: vscode.WorkspaceFolder): Promise<string | null> {
    const exportPath = getChatExportPath(workspaceFolder);
    try {
        const rawContent = await fs.promises.readFile(exportPath, 'utf8');
        // Parse the JSON export and convert to clean conversation text
        const parsedContent = parseChatExportToText(rawContent);
        
        // Write parsed content next to raw file for debugging
        const parsedPath = exportPath.replace('.md', '.parsed.md');
        await fs.promises.writeFile(parsedPath, parsedContent, 'utf8');
        
        return parsedContent;
    } catch (error) {
        return null;
    }
}

// Analyze a chat file with optional user feedback
async function analyzeChatFile(
    workspaceFolder: vscode.WorkspaceFolder,
    chatContent: string,
    userFeedback: string,
    commandPrefix: string,
    stream?: vscode.ChatResponseStream
): Promise<{ applied: number; suggestions: number } | null> {
    const suggestionProvider = createSuggestionProvider(workspaceFolder, currentAnalyzer);

    // Build rich context for the analyzer
    const feedbackContext = [
        `## User Feedback/Instruction`,
        commandPrefix + userFeedback,
        `\n## Chat Content Being Analyzed\n${chatContent}`
    ].filter(s => s).join('\n\n');

    const chatResponse: ChatResponse = {
        id: `feedback-${Date.now()}`,
        content: feedbackContext,
        accuracy: 0.9  // User is explicitly telling us what to learn
    };

    const suggestions = await suggestionProvider.generateSuggestions(chatResponse);
    
    if (suggestions.length === 0) {
        if (stream) {
            stream.markdown('ℹ️ No suggestions generated. Try being more specific about what should be added to AGENTS.md.');
        }
        return { applied: 0, suggestions: 0 };
    }

    if (stream) {
        stream.markdown(`\n✅ Generated **${suggestions.length}** suggestion(s) for AGENTS.md:\n\n`);
        suggestions.forEach((s, i) => {
            stream.markdown(`${i + 1}. **${s.description || 'Suggestion'}**\n   ${s.text}\n\n`);
        });
    }

    // Show selection UI
    const selectedSuggestionIds = await showSuggestionSelection(suggestions);
    
    if (selectedSuggestionIds === null || selectedSuggestionIds.length === 0) {
        if (stream) {
            stream.markdown('\n⏭️ No suggestions applied.');
        }
        return { applied: 0, suggestions: suggestions.length };
    }

    const selectedSuggestions = suggestions.filter(s => selectedSuggestionIds.includes(s.id));
    await suggestionProvider.updateAgentsMd(selectedSuggestions);
    
    if (stream) {
        stream.markdown(`\n🎉 Applied **${selectedSuggestions.length}** suggestion(s) to AGENTS.md!`);
    } else {
        showUpdateSuccess(selectedSuggestions.length);
    }
    
    return { applied: selectedSuggestions.length, suggestions: suggestions.length };
}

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

        // Trigger chat export and wait for user to save the file
        stream.markdown(`📤 **Exporting chat...**\n\n`);
        
        const exportPath = getChatExportPath(workspaceFolder);
        const exportUri = vscode.Uri.file(exportPath);
        
        // Execute the chat export command with the target file path
        try {
            await vscode.commands.executeCommand('workbench.action.chat.export', exportUri);
        } catch (error: any) {
            stream.markdown(`⚠️ Could not trigger export automatically. Error: ${error.message}\n\n`);
        }
        
        // Wait a moment for the file to be written
        await new Promise(resolve => setTimeout(resolve, 500));

        // Read chat content from exported file
        const chatContent = await readChatExportFile(workspaceFolder);
        
        if (!chatContent) {
            stream.markdown(`❌ **No chat export file found.**\n\n`);
            stream.markdown(`The export may have been cancelled or saved elsewhere.\n`);
            stream.markdown(`Expected path: \`${exportPath}\`\n\n`);
            stream.markdown(`You can manually export and save to that location, then try again.`);
            return { metadata: { error: 'No chat export file' } };
        }

        stream.markdown(`📄 Found chat export file (${chatContent.length} characters)\n\n`);

        // Include any references in the feedback
        const fullFeedback = references 
            ? `${userFeedback}\n\n## Referenced Content\n${references}`
            : userFeedback;

        try {
            const result = await analyzeChatFile(
                workspaceFolder,
                chatContent,
                fullFeedback,
                commandPrefix,
                stream
            );
            
            return {
                metadata: {
                    feedback: userFeedback,
                    applied: result?.applied || 0,
                    suggestions: result?.suggestions || 0,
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
    // This reads from the exported chat file for analysis
    participant.onDidReceiveFeedback(async (feedback: vscode.ChatResultFeedback) => {
        const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
        if (!workspaceFolder) {
            return;
        }

        try {
            // Trigger chat export first
            const exportPath = getChatExportPath(workspaceFolder);
            const exportUri = vscode.Uri.file(exportPath);
            
            try {
                await vscode.commands.executeCommand('workbench.action.chat.export', exportUri);
            } catch (error: any) {
                console.error('Could not trigger export automatically:', error);
            }
            
            // Wait a moment for the file to be written
            await new Promise(resolve => setTimeout(resolve, 500));
            
            // Read chat content from exported file
            const chatContent = await readChatExportFile(workspaceFolder);
            
            if (!chatContent) {
                vscode.window.showWarningMessage(
                    `No chat export file found at ${exportPath}. The export may have been cancelled.`
                );
                return;
            }
            
            // Convert feedback kind to command prefix
            // Helpful = reinforce behavior, Unhelpful = stop behavior
            const commandPrefix = feedback.kind === vscode.ChatResultFeedbackKind.Helpful 
                ? 'POSITIVE PATTERN TO REINFORCE: ' 
                : 'NEGATIVE BEHAVIOR TO STOP: ';
            
            const feedbackType = feedback.kind === vscode.ChatResultFeedbackKind.Helpful ? 'positive' : 'negative';
            
            const result = await analyzeChatFile(
                workspaceFolder,
                chatContent,
                `This is ${feedbackType} feedback on the conversation.`,
                commandPrefix
            );
            
            if (result && result.applied > 0) {
                console.log(`Applied ${result.applied} ${feedbackType} feedback suggestions to AGENTS.md`);
            }
        } catch (error: any) {
            console.error('Error handling chat feedback:', error);
            vscode.window.showErrorMessage(
                buildTroubleshootMessage('Failed to analyze chat feedback. ', error)
            );
        }
    });

    // Command to analyze a chat - triggers export first, then analyzes
    const analyzeChatCommand = vscode.commands.registerCommand('vscode-ai-chat-analyzer.analyzeChat', async () => {
        const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
        if (!workspaceFolder) {
            vscode.window.showErrorMessage('No workspace folder found');
            return;
        }
        
        try {
            // Trigger chat export first
            const exportPath = getChatExportPath(workspaceFolder);
            const exportUri = vscode.Uri.file(exportPath);
            
            vscode.window.showInformationMessage('Exporting chat... Please save when prompted.');
            
            try {
                await vscode.commands.executeCommand('workbench.action.chat.export', exportUri);
            } catch (error: any) {
                vscode.window.showWarningMessage(`Could not trigger export: ${error.message}`);
            }
            
            // Wait a moment for the file to be written
            await new Promise(resolve => setTimeout(resolve, 500));
            
            // Read chat content from exported file
            const chatContent = await readChatExportFile(workspaceFolder);
            
            if (!chatContent) {
                vscode.window.showErrorMessage(
                    `No chat export file found at ${exportPath}. The export may have been cancelled or saved elsewhere.`
                );
                return;
            }

            // Ask for feedback type
            const feedbackType = await vscode.window.showQuickPick(
                [
                    { label: '✅ Learn', description: 'Reinforce positive patterns', value: 'learn' },
                    { label: '🛑 Stop', description: 'Stop negative behaviors', value: 'stop' },
                    { label: '📌 Remember', description: 'Add project-specific rules', value: 'remember' }
                ],
                { placeHolder: 'What type of feedback is this?' }
            );
            
            if (!feedbackType) {
                return;
            }

            // Ask for feedback description
            const feedback = await vscode.window.showInputBox({ 
                prompt: 'Describe what you want to learn/stop/remember from this chat',
                placeHolder: 'e.g., always create tests, stop suggesting JavaScript in Go files...'
            });
            
            if (!feedback) {
                return;
            }

            let commandPrefix = '';
            switch (feedbackType.value) {
                case 'learn':
                    commandPrefix = 'POSITIVE PATTERN TO REINFORCE: ';
                    break;
                case 'stop':
                    commandPrefix = 'NEGATIVE BEHAVIOR TO STOP: ';
                    break;
                case 'remember':
                    commandPrefix = 'PROJECT-SPECIFIC RULE TO REMEMBER: ';
                    break;
            }
            
            const result = await analyzeChatFile(workspaceFolder, chatContent, feedback, commandPrefix);
            
            if (result && result.applied === 0 && result.suggestions > 0) {
                vscode.window.showInformationMessage('No suggestions were applied.');
            }
        } catch (error: any) {
            console.error('Error analyzing chat:', error);
            vscode.window.showErrorMessage(
                buildTroubleshootMessage('Failed to analyze chat. ', error)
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

    context.subscriptions.push(participant, analyzeChatCommand, configWatcher);
}

export function deactivate() {}