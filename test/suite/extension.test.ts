import * as assert from 'assert';
import * as vscode from 'vscode';
import { activate } from '../../src/extension';

suite('Extension Tests', () => {
    test('Extension activates correctly', async () => {
        const context = { subscriptions: [] };
        await activate(context);
        assert.ok(context.subscriptions.length > 0, 'No subscriptions were registered during activation');
    });

    test('Command registration', async () => {
        const context = { subscriptions: [] };
        await activate(context);
        const command = 'vscode-ai-chat-analyzer.someCommand'; // Replace with actual command ID
        const commandRegistered = context.subscriptions.some(sub => sub.command === command);
        assert.ok(commandRegistered, `Command ${command} was not registered`);
    });

    // Add more tests for other functionalities as needed
});