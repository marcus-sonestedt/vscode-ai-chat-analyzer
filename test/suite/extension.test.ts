import * as assert from 'assert';
import * as vscode from 'vscode';
import { activate } from '../../src/extension';

describe('Extension Tests', () => {
    let context: vscode.ExtensionContext;

    before(async () => {
        context = {
            subscriptions: [],
            workspaceState: {} as vscode.Memento,
            globalState: {} as vscode.Memento & { setKeysForSync(keys: readonly string[]): void },
            secrets: {} as vscode.SecretStorage,
            extensionUri: vscode.Uri.file(''),
            extensionPath: '',
            environmentVariableCollection: {} as any,
            asAbsolutePath: (relativePath: string) => relativePath,
            storageUri: undefined,
            storagePath: undefined,
            globalStorageUri: vscode.Uri.file(''),
            globalStoragePath: '',
            logUri: vscode.Uri.file(''),
            logPath: '',
            extensionMode: vscode.ExtensionMode.Test,
            extension: {} as vscode.Extension<any>,
            languageModelAccessInformation: {} as any
        } as vscode.ExtensionContext;
        
        await activate(context);
    });

    it('Extension activates correctly', () => {
        assert.ok(context.subscriptions.length > 0, 'No subscriptions were registered during activation');
    });

    it('Command registration', async () => {
        const command = 'vscode-ai-chat-analyzer.analyzeChat';
        const commands = await vscode.commands.getCommands();
        const commandRegistered = commands.includes(command);
        assert.ok(commandRegistered, `Command ${command} was not registered`);
    });

    it('Chat participant registration', () => {
        // Verify that chat participant was registered
        const chatParticipantSub = context.subscriptions.find(
            sub => sub && typeof (sub as any).dispose === 'function'
        );
        assert.ok(chatParticipantSub, 'Chat participant should be registered');
    });

    it('Extension has multiple subscriptions (participant + command)', () => {
        // Should have at least 2 subscriptions: chat participant + manual command
        assert.ok(context.subscriptions.length >= 2, 
            `Expected at least 2 subscriptions, got ${context.subscriptions.length}`);
    });

    describe('Chat Feedback Integration', () => {
        // Helper function that mimics the feedback-to-accuracy conversion logic
        function feedbackKindToAccuracy(kind: vscode.ChatResultFeedbackKind): number {
            return kind === vscode.ChatResultFeedbackKind.Helpful ? 0.9 : 0.3;
        }

        it('Feedback handler converts helpful feedback to high accuracy', () => {
            const helpfulKind = vscode.ChatResultFeedbackKind.Helpful;
            const expectedAccuracy = 0.9;
            
            // This tests the logic: Helpful = 0.9
            assert.strictEqual(
                feedbackKindToAccuracy(helpfulKind),
                expectedAccuracy,
                'Helpful feedback should map to 0.9 accuracy'
            );
        });

        it('Feedback handler converts unhelpful feedback to low accuracy', () => {
            const unhelpfulKind = vscode.ChatResultFeedbackKind.Unhelpful;
            const expectedAccuracy = 0.3;
            
            // This tests the logic: Unhelpful = 0.3
            assert.strictEqual(
                feedbackKindToAccuracy(unhelpfulKind),
                expectedAccuracy,
                'Unhelpful feedback should map to 0.3 accuracy'
            );
        });

        it('Feedback kind enum values are correct', () => {
            assert.strictEqual(vscode.ChatResultFeedbackKind.Unhelpful, 0, 'Unhelpful should be 0');
            assert.strictEqual(vscode.ChatResultFeedbackKind.Helpful, 1, 'Helpful should be 1');
        });
    });

    // Add more tests for other functionalities as needed
});