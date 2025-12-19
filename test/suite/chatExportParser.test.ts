import { expect } from 'chai';
import { parseChatExport, formatConversationAsText, parseChatExportToText } from '../../src/chatExportParser';

describe('ChatExportParser', () => {
    describe('parseChatExport', () => {
        it('should parse a basic chat export with user message and agent response', () => {
            const exportData = {
                responderUsername: 'GitHub Copilot',
                requests: [
                    {
                        message: {
                            text: 'Hello, how are you?'
                        },
                        response: [
                            {
                                value: 'I am doing great, thank you!'
                            }
                        ]
                    }
                ]
            };

            const result = parseChatExport(JSON.stringify(exportData));

            expect(result.responderName).to.equal('GitHub Copilot');
            expect(result.turns).to.have.length(2);
            expect(result.turns[0]).to.deep.equal({ role: 'user', content: 'Hello, how are you?' });
            expect(result.turns[1]).to.deep.equal({ role: 'agent', content: 'I am doing great, thank you!' });
        });

        it('should filter out thinking blocks', () => {
            const exportData = {
                responderUsername: 'GitHub Copilot',
                requests: [
                    {
                        message: { text: 'Create a file' },
                        response: [
                            { kind: 'thinking', value: 'Let me think about this...' },
                            { kind: 'thinking', value: '', metadata: { vscodeReasoningDone: true } },
                            { value: 'I created the file for you.' }
                        ]
                    }
                ]
            };

            const result = parseChatExport(JSON.stringify(exportData));

            expect(result.turns).to.have.length(2);
            expect(result.turns[1].content).to.equal('I created the file for you.');
        });

        it('should filter out MCP server notifications', () => {
            const exportData = {
                responderUsername: 'GitHub Copilot',
                requests: [
                    {
                        message: { text: 'Do something' },
                        response: [
                            { kind: 'mcpServersStarting', didStartServerIds: [] },
                            { value: 'Done!' }
                        ]
                    }
                ]
            };

            const result = parseChatExport(JSON.stringify(exportData));

            expect(result.turns).to.have.length(2);
            expect(result.turns[1].content).to.equal('Done!');
        });

        it('should extract tool invocation past tense messages', () => {
            const exportData = {
                responderUsername: 'GitHub Copilot',
                requests: [
                    {
                        message: { text: 'Create a file' },
                        response: [
                            {
                                kind: 'toolInvocationSerialized',
                                pastTenseMessage: {
                                    value: 'Created myfile.js'
                                }
                            }
                        ]
                    }
                ]
            };

            const result = parseChatExport(JSON.stringify(exportData));

            expect(result.turns).to.have.length(2);
            expect(result.turns[1].content).to.equal('Created myfile.js');
        });

        it('should handle inline references', () => {
            const exportData = {
                responderUsername: 'GitHub Copilot',
                requests: [
                    {
                        message: { text: 'Show me the file' },
                        response: [
                            { value: 'Here is the file: ' },
                            { kind: 'inlineReference', name: 'myfile.js' }
                        ]
                    }
                ]
            };

            const result = parseChatExport(JSON.stringify(exportData));

            expect(result.turns[1].content).to.include('Here is the file:');
            expect(result.turns[1].content).to.include('[myfile.js]');
        });

        it('should filter out textEditGroup blocks', () => {
            const exportData = {
                responderUsername: 'GitHub Copilot',
                requests: [
                    {
                        message: { text: 'Edit the file' },
                        response: [
                            { kind: 'textEditGroup', edits: [] },
                            { value: 'File edited successfully.' }
                        ]
                    }
                ]
            };

            const result = parseChatExport(JSON.stringify(exportData));

            expect(result.turns).to.have.length(2);
            expect(result.turns[1].content).to.equal('File edited successfully.');
        });

        it('should handle multiple requests (conversation turns)', () => {
            const exportData = {
                responderUsername: 'GitHub Copilot',
                requests: [
                    {
                        message: { text: 'First question' },
                        response: [{ value: 'First answer' }]
                    },
                    {
                        message: { text: 'Second question' },
                        response: [{ value: 'Second answer' }]
                    }
                ]
            };

            const result = parseChatExport(JSON.stringify(exportData));

            expect(result.turns).to.have.length(4);
            expect(result.turns[0]).to.deep.equal({ role: 'user', content: 'First question' });
            expect(result.turns[1]).to.deep.equal({ role: 'agent', content: 'First answer' });
            expect(result.turns[2]).to.deep.equal({ role: 'user', content: 'Second question' });
            expect(result.turns[3]).to.deep.equal({ role: 'agent', content: 'Second answer' });
        });

        it('should handle invalid JSON gracefully', () => {
            const result = parseChatExport('not valid json');

            expect(result.responderName).to.equal('Unknown');
            expect(result.turns).to.have.length(1);
            expect(result.turns[0].role).to.equal('agent');
            expect(result.turns[0].content).to.equal('not valid json');
        });

        it('should handle empty requests array', () => {
            const exportData = {
                responderUsername: 'GitHub Copilot',
                requests: []
            };

            const result = parseChatExport(JSON.stringify(exportData));

            expect(result.responderName).to.equal('GitHub Copilot');
            expect(result.turns).to.have.length(0);
        });

        it('should use default responder name when not provided', () => {
            const exportData = {
                requests: [
                    {
                        message: { text: 'Hello' },
                        response: [{ value: 'Hi!' }]
                    }
                ]
            };

            const result = parseChatExport(JSON.stringify(exportData));

            expect(result.responderName).to.equal('GitHub Copilot');
        });

        it('should clean empty markdown links from tool messages', () => {
            const exportData = {
                responderUsername: 'GitHub Copilot',
                requests: [
                    {
                        message: { text: 'Create a file' },
                        response: [
                            {
                                kind: 'toolInvocationSerialized',
                                pastTenseMessage: {
                                    value: 'Created [](file:///path/to/file.js)'
                                }
                            }
                        ]
                    }
                ]
            };

            const result = parseChatExport(JSON.stringify(exportData));

            expect(result.turns[1].content).to.equal('Created');
        });

        it('should extract terminal command info', () => {
            const exportData = {
                responderUsername: 'GitHub Copilot',
                requests: [
                    {
                        message: { text: 'Run the script' },
                        response: [
                            {
                                kind: 'toolInvocationSerialized',
                                toolSpecificData: {
                                    kind: 'terminal',
                                    commandLine: {
                                        original: 'node script.js'
                                    }
                                }
                            }
                        ]
                    }
                ]
            };

            const result = parseChatExport(JSON.stringify(exportData));

            expect(result.turns[1].content).to.include('node script.js');
        });
    });

    describe('formatConversationAsText', () => {
        it('should format conversation as readable text', () => {
            const conversation = {
                responderName: 'GitHub Copilot',
                turns: [
                    { role: 'user' as const, content: 'Hello' },
                    { role: 'agent' as const, content: 'Hi there!' }
                ]
            };

            const result = formatConversationAsText(conversation);

            expect(result).to.include('# Chat with GitHub Copilot');
            expect(result).to.include('## User');
            expect(result).to.include('Hello');
            expect(result).to.include('## GitHub Copilot');
            expect(result).to.include('Hi there!');
        });
    });

    describe('parseChatExportToText', () => {
        it('should parse and format in one step', () => {
            const exportData = {
                responderUsername: 'Test Agent',
                requests: [
                    {
                        message: { text: 'What is 2+2?' },
                        response: [{ value: 'The answer is 4.' }]
                    }
                ]
            };

            const result = parseChatExportToText(JSON.stringify(exportData));

            expect(result).to.include('# Chat with Test Agent');
            expect(result).to.include('What is 2+2?');
            expect(result).to.include('The answer is 4.');
        });
    });
});
