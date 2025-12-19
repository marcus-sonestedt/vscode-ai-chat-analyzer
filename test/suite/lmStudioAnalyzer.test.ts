import { LMStudioSuggestionAnalyzer } from '../../src/analyzers/lmStudioAnalyzer';
import { expect } from 'chai';
import * as sinon from 'sinon';
import { ChatResponse } from '../../src/types';
import * as vscode from 'vscode';

/**
 * Tests for LMStudioSuggestionAnalyzer
 * These tests verify the AI can analyze chat responses and suggest additions to AGENTS.md
 * based on user feedback (upvotes/downvotes).
 */
describe('LMStudioSuggestionAnalyzer', () => {
    let analyzer: LMStudioSuggestionAnalyzer;
    let fetchStub: sinon.SinonStub;
    let getConfigurationStub: sinon.SinonStub;

    beforeEach(() => {
        analyzer = new LMStudioSuggestionAnalyzer();
        // Stub global fetch
        fetchStub = sinon.stub(global, 'fetch');
        
        // Stub vscode.workspace.getConfiguration
        getConfigurationStub = sinon.stub(vscode.workspace, 'getConfiguration');
        getConfigurationStub.returns({
            get: (key: string) => {
                if (key === 'lmStudioEndpoint') { return 'http://localhost:1234'; }
                if (key === 'lmStudioModel') { return undefined; }
                return undefined;
            }
        });
    });

    afterEach(() => {
        // Restore stubs after each test
        sinon.restore();
    });

    it('should be instantiable', () => {
        expect(analyzer).to.not.be.undefined;
    });

    it('should have analyzeSuggestions method', () => {
        expect(analyzer.analyzeSuggestions).to.be.a('function');
    });

    describe('analyzeSuggestions', () => {
        const mockAnalysisReport = {
            totalResponses: 10,
            accurateResponses: 7,
            accuracyRate: 0.7,
            lowAccuracyResponses: []
        };

        const mockAgentsData = {
            testAgent: {
                name: 'Test Agent',
                responses: ['Response 1', 'Response 2']
            }
        };

        const mockChatResponses: ChatResponse[] = [
            { id: '1', content: 'User asked about testing', accuracy: 0.9 },
            { id: '2', content: 'User asked about mocking', accuracy: 0.3 }
        ];

        it('should generate suggestions using LM Studio', async () => {
            const mockResponse = {
                choices: [
                    {
                        message: {
                            role: 'assistant',
                            content: 'Add guidance about test mocking\nInclude examples of stub usage\nDocument sinon best practices'
                        },
                        finish_reason: 'stop'
                    }
                ]
            };

            fetchStub.resolves({
                ok: true,
                status: 200,
                json: async () => mockResponse
            } as Response);

            const suggestions = await analyzer.analyzeSuggestions(
                mockAnalysisReport,
                mockAgentsData,
                mockChatResponses
            );

            expect(suggestions).to.be.an('array');
            expect(suggestions).to.have.lengthOf(3);
            expect(suggestions[0].text).to.equal('Add guidance about test mocking');
            expect(suggestions[1].text).to.equal('Include examples of stub usage');
            expect(suggestions[2].text).to.equal('Document sinon best practices');

            // Verify fetch was called with correct endpoint
            expect(fetchStub.calledOnce).to.be.true;
            const [url, options] = fetchStub.firstCall.args;
            expect(url).to.include('/v1/chat/completions');
            expect(options.method).to.equal('POST');
        });

        it('should handle connection refused error', async () => {
            const connectionError = new Error('Connection refused');
            (connectionError as any).cause = { code: 'ECONNREFUSED' };
            fetchStub.rejects(connectionError);

            try {
                await analyzer.analyzeSuggestions(
                    mockAnalysisReport,
                    mockAgentsData,
                    mockChatResponses
                );
                expect.fail('Should have thrown an error');
            } catch (error: any) {
                expect(error.message).to.include('Cannot connect to LM Studio');
                expect(error.message).to.include('ensure LM Studio is running');
            }
        });

        it('should handle HTTP 404 error', async () => {
            fetchStub.resolves({
                ok: false,
                status: 404,
                text: async () => 'Not found'
            } as Response);

            try {
                await analyzer.analyzeSuggestions(
                    mockAnalysisReport,
                    mockAgentsData,
                    mockChatResponses
                );
                expect.fail('Should have thrown an error');
            } catch (error: any) {
                expect(error.message).to.include('HTTP 404');
                expect(error.message).to.include('Make sure LM Studio is running');
                expect(error.message).to.include('has a model loaded');
            }
        });

        it('should handle HTTP 500 error', async () => {
            fetchStub.resolves({
                ok: false,
                status: 500,
                text: async () => 'Internal server error'
            } as Response);

            try {
                await analyzer.analyzeSuggestions(
                    mockAnalysisReport,
                    mockAgentsData,
                    mockChatResponses
                );
                expect.fail('Should have thrown an error');
            } catch (error: any) {
                expect(error.message).to.include('HTTP 500');
                expect(error.message).to.include('server error');
                expect(error.message).to.include('Try restarting LM Studio');
            }
        });

        it('should handle invalid JSON response', async () => {
            fetchStub.resolves({
                ok: true,
                status: 200,
                json: async () => {
                    throw new Error('Invalid JSON');
                }
            } as unknown as Response);

            try {
                await analyzer.analyzeSuggestions(
                    mockAnalysisReport,
                    mockAgentsData,
                    mockChatResponses
                );
                expect.fail('Should have thrown an error');
            } catch (error: any) {
                expect(error.message).to.include('Failed to parse');
                expect(error.message).to.include('JSON');
            }
        });

        it('should filter out numbered and bulleted suggestions', async () => {
            const mockResponse = {
                choices: [
                    {
                        message: {
                            role: 'assistant',
                            content: '1. Add guidance about test mocking\n2. Include examples\n- Bullet point\n* Another bullet\nClean suggestion without prefix'
                        },
                        finish_reason: 'stop'
                    }
                ]
            };

            fetchStub.resolves({
                ok: true,
                status: 200,
                json: async () => mockResponse
            } as Response);

            const suggestions = await analyzer.analyzeSuggestions(
                mockAnalysisReport,
                mockAgentsData,
                mockChatResponses
            );

            // Should only contain the clean suggestion
            expect(suggestions).to.have.lengthOf(1);
            expect(suggestions[0].text).to.equal('Clean suggestion without prefix');
        });

        it('should handle empty choices in response', async () => {
            const mockResponse = {
                choices: []
            };

            fetchStub.resolves({
                ok: true,
                status: 200,
                json: async () => mockResponse
            } as Response);

            try {
                await analyzer.analyzeSuggestions(
                    mockAnalysisReport,
                    mockAgentsData,
                    mockChatResponses
                );
                expect.fail('Should have thrown an error');
            } catch (error: any) {
                expect(error.message).to.include('empty response');
            }
        });

        it('should handle API error in response', async () => {
            const mockResponse = {
                choices: [],
                error: {
                    message: 'Model not loaded',
                    type: 'invalid_request_error'
                }
            };

            fetchStub.resolves({
                ok: true,
                status: 200,
                json: async () => mockResponse
            } as Response);

            try {
                await analyzer.analyzeSuggestions(
                    mockAnalysisReport,
                    mockAgentsData,
                    mockChatResponses
                );
                expect.fail('Should have thrown an error');
            } catch (error: any) {
                expect(error.message).to.include('API error');
                expect(error.message).to.include('Model not loaded');
            }
        });

        it('should handle low accuracy responses when suggesting improvements', async () => {
            const lowAccuracyReport = {
                totalResponses: 5,
                accurateResponses: 2,
                accuracyRate: 0.4,
                lowAccuracyResponses: [
                    { text: 'Incorrect advice about testing', accuracy: 0.2 }
                ]
            };

            const mockResponse = {
                choices: [
                    {
                        message: {
                            role: 'assistant',
                            content: 'Clarify testing guidelines\nAdd common pitfalls section'
                        },
                        finish_reason: 'stop'
                    }
                ]
            };

            fetchStub.resolves({
                ok: true,
                status: 200,
                json: async () => mockResponse
            } as Response);

            const suggestions = await analyzer.analyzeSuggestions(
                lowAccuracyReport,
                mockAgentsData,
                mockChatResponses
            );

            expect(suggestions).to.be.an('array');
            expect(suggestions).to.have.lengthOf(2);
            expect(suggestions[0].text).to.equal('Clarify testing guidelines');
            expect(suggestions[1].text).to.equal('Add common pitfalls section');
        });

        it('should pass correct request body to LM Studio', async () => {
            const mockResponse = {
                choices: [
                    {
                        message: {
                            role: 'assistant',
                            content: 'Test suggestion'
                        },
                        finish_reason: 'stop'
                    }
                ]
            };

            fetchStub.resolves({
                ok: true,
                status: 200,
                json: async () => mockResponse
            } as Response);

            await analyzer.analyzeSuggestions(
                mockAnalysisReport,
                mockAgentsData,
                mockChatResponses
            );

            const [, options] = fetchStub.firstCall.args;
            const requestBody = JSON.parse(options.body);

            expect(requestBody).to.have.property('messages');
            expect(requestBody.messages).to.be.an('array');
            expect(requestBody.messages).to.have.lengthOf(2);
            expect(requestBody.messages[0].role).to.equal('system');
            expect(requestBody.messages[1].role).to.equal('user');
            expect(requestBody).to.have.property('temperature', 0.7);
            expect(requestBody).to.have.property('max_tokens', 4096);
        });
    });
});
