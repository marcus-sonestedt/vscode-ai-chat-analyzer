import * as vscode from 'vscode';
import { ChatAnalyzer } from './chatAnalyzer';
import { AgentsMdParser } from './agentsMdParser';
import { AgentsMdUpdater } from './agentsMdUpdater';
import { SuggestionProvider } from './suggestionProvider';

export function activate(context: vscode.ExtensionContext) {
    // Initialize with empty arrays for now - would be populated from actual chat data
    const chatAnalyzer = new ChatAnalyzer([], []);
    
    // Get the workspace folder to find AGENTS.md
    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
    if (!workspaceFolder) {
        vscode.window.showErrorMessage('No workspace folder found');
        return;
    }
    
    const agentsMdPath = vscode.Uri.joinPath(workspaceFolder.uri, 'AGENTS.md').fsPath;
    const agentsMdParser = new AgentsMdParser(agentsMdPath);
    const agentsMdUpdater = new AgentsMdUpdater(agentsMdPath);
    const suggestionProvider = new SuggestionProvider(chatAnalyzer, agentsMdParser, agentsMdUpdater);

    let disposable = vscode.commands.registerCommand('extension.analyzeChat', async () => {
        const chatResponsesInput = await vscode.window.showInputBox({ prompt: 'Enter AI chat responses for analysis' });
        if (chatResponsesInput) {
            const analysisReport = chatAnalyzer.analyzeResponses();
            const suggestions = await suggestionProvider.generateSuggestions([]);
            await agentsMdUpdater.updateAgents(suggestions);
            vscode.window.showInformationMessage('AGENTS.md has been updated based on the analysis.');
        }
    });

    context.subscriptions.push(disposable);
}

export function deactivate() {}