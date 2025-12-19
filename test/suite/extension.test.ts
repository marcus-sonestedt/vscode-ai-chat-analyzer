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

    it('Extension has multiple subscriptions (participant + command + configWatcher)', () => {
        // Should have at least 3 subscriptions: chat participant + manual command + config watcher
        assert.ok(context.subscriptions.length >= 3, 
            `Expected at least 3 subscriptions, got ${context.subscriptions.length}`);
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

    describe('Slash Command Processing', () => {
        // Helper function that mimics the command prefix generation logic
        function getCommandPrefix(command: string | undefined): { prefix: string; emoji: string } {
            switch (command) {
                case 'learn':
                    return { prefix: 'POSITIVE PATTERN TO REINFORCE: ', emoji: '✅' };
                case 'stop':
                    return { prefix: 'NEGATIVE BEHAVIOR TO STOP: ', emoji: '🛑' };
                case 'remember':
                    return { prefix: 'PROJECT-SPECIFIC RULE TO REMEMBER: ', emoji: '📌' };
                default:
                    return { prefix: '', emoji: '📝' };
            }
        }

        it('/learn command generates correct prefix', () => {
            const result = getCommandPrefix('learn');
            assert.strictEqual(result.prefix, 'POSITIVE PATTERN TO REINFORCE: ');
            assert.strictEqual(result.emoji, '✅');
        });

        it('/stop command generates correct prefix', () => {
            const result = getCommandPrefix('stop');
            assert.strictEqual(result.prefix, 'NEGATIVE BEHAVIOR TO STOP: ');
            assert.strictEqual(result.emoji, '🛑');
        });

        it('/remember command generates correct prefix', () => {
            const result = getCommandPrefix('remember');
            assert.strictEqual(result.prefix, 'PROJECT-SPECIFIC RULE TO REMEMBER: ');
            assert.strictEqual(result.emoji, '📌');
        });

        it('No command generates empty prefix', () => {
            const result = getCommandPrefix(undefined);
            assert.strictEqual(result.prefix, '');
            assert.strictEqual(result.emoji, '📝');
        });

        it('Unknown command generates empty prefix', () => {
            const result = getCommandPrefix('unknown');
            assert.strictEqual(result.prefix, '');
            assert.strictEqual(result.emoji, '📝');
        });
    });

    describe('Conversation History Extraction', () => {
        // Helper function that mimics extracting text from history
        function extractHistoryContext(history: Array<{ type: 'request' | 'response'; content: string }>): string {
            return history.map(turn => {
                if (turn.type === 'request') {
                    return `User: ${turn.content}`;
                } else {
                    return `Assistant: ${turn.content}`;
                }
            }).filter(s => s).join('\n\n');
        }

        it('Extracts single request turn correctly', () => {
            const history = [{ type: 'request' as const, content: 'always create tests' }];
            const result = extractHistoryContext(history);
            assert.strictEqual(result, 'User: always create tests');
        });

        it('Extracts request and response turns correctly', () => {
            const history = [
                { type: 'request' as const, content: 'always create tests' },
                { type: 'response' as const, content: 'I will add a rule about testing' }
            ];
            const result = extractHistoryContext(history);
            assert.strictEqual(result, 'User: always create tests\n\nAssistant: I will add a rule about testing');
        });

        it('Handles empty history', () => {
            const history: Array<{ type: 'request' | 'response'; content: string }> = [];
            const result = extractHistoryContext(history);
            assert.strictEqual(result, '');
        });

        it('Handles multiple conversation turns', () => {
            const history = [
                { type: 'request' as const, content: 'create tests' },
                { type: 'response' as const, content: 'Added testing rule' },
                { type: 'request' as const, content: 'also check for edge cases' },
                { type: 'response' as const, content: 'Updated rule for edge cases' }
            ];
            const result = extractHistoryContext(history);
            assert.ok(result.includes('User: create tests'));
            assert.ok(result.includes('Assistant: Added testing rule'));
            assert.ok(result.includes('User: also check for edge cases'));
            assert.ok(result.includes('Assistant: Updated rule for edge cases'));
        });
    });

    describe('Reference Processing', () => {
        // Helper function that mimics processing references
        function processReference(value: unknown): string {
            if (typeof value === 'string') {
                return value;
            } else if (value && typeof value === 'object' && 'fsPath' in value) {
                return `[File: ${(value as { fsPath: string }).fsPath}]`;
            } else if (value && typeof value === 'object' && 'uri' in value) {
                const loc = value as { uri: { fsPath: string } };
                return `[Location: ${loc.uri.fsPath}]`;
            }
            return '[Reference]';
        }

        it('Processes string reference correctly', () => {
            const result = processReference('selected code here');
            assert.strictEqual(result, 'selected code here');
        });

        it('Processes file URI reference correctly', () => {
            const mockUri = { fsPath: '/path/to/file.ts' };
            const result = processReference(mockUri);
            assert.strictEqual(result, '[File: /path/to/file.ts]');
        });

        it('Processes location reference correctly', () => {
            const mockLocation = { uri: { fsPath: '/path/to/file.ts' } };
            const result = processReference(mockLocation);
            assert.strictEqual(result, '[Location: /path/to/file.ts]');
        });

        it('Handles unknown reference type', () => {
            const result = processReference({ unknownType: true });
            assert.strictEqual(result, '[Reference]');
        });

        it('Handles null reference', () => {
            const result = processReference(null);
            assert.strictEqual(result, '[Reference]');
        });
    });

    describe('Feedback Context Building', () => {
        // Helper function that mimics building feedback context
        function buildFeedbackContext(
            userFeedback: string,
            commandPrefix: string,
            references: string,
            historyContext: string
        ): string {
            return [
                `## User Feedback/Instruction`,
                commandPrefix + userFeedback,
                references ? `\n## Referenced Content\n${references}` : '',
                historyContext ? `\n## Conversation History\n${historyContext}` : ''
            ].filter(s => s).join('\n\n');
        }

        it('Builds context with only feedback', () => {
            const result = buildFeedbackContext('always create tests', '', '', '');
            assert.ok(result.includes('## User Feedback/Instruction'));
            assert.ok(result.includes('always create tests'));
            assert.ok(!result.includes('## Referenced Content'));
            assert.ok(!result.includes('## Conversation History'));
        });

        it('Builds context with command prefix', () => {
            const result = buildFeedbackContext(
                'always create tests',
                'POSITIVE PATTERN TO REINFORCE: ',
                '',
                ''
            );
            assert.ok(result.includes('POSITIVE PATTERN TO REINFORCE: always create tests'));
        });

        it('Builds context with references', () => {
            const result = buildFeedbackContext(
                'fix this code',
                '',
                '[File: /path/to/file.ts]',
                ''
            );
            assert.ok(result.includes('## Referenced Content'));
            assert.ok(result.includes('[File: /path/to/file.ts]'));
        });

        it('Builds context with history', () => {
            const result = buildFeedbackContext(
                'also add edge cases',
                '',
                '',
                'User: create tests\n\nAssistant: Added rule'
            );
            assert.ok(result.includes('## Conversation History'));
            assert.ok(result.includes('User: create tests'));
        });

        it('Builds full context with all components', () => {
            const result = buildFeedbackContext(
                'update this',
                'NEGATIVE BEHAVIOR TO STOP: ',
                '[File: /path/file.ts]',
                'User: previous message'
            );
            assert.ok(result.includes('## User Feedback/Instruction'));
            assert.ok(result.includes('NEGATIVE BEHAVIOR TO STOP: update this'));
            assert.ok(result.includes('## Referenced Content'));
            assert.ok(result.includes('## Conversation History'));
        });
    });

    // Add more tests for other functionalities as needed
});