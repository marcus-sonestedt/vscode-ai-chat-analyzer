import { CopilotSuggestionAnalyzer } from '../../src/analyzers/copilotAnalyzer';
import { expect } from 'chai';
import * as sinon from 'sinon';
import { ChatResponse } from '../../src/types';
import * as vscode from 'vscode';

/**
 * Tests for CopilotSuggestionAnalyzer
 * These tests verify the AI can analyze a single chat response and suggest additions to AGENTS.md
 * based on user feedback (upvotes/downvotes) using GitHub Copilot models.
 */
describe('CopilotSuggestionAnalyzer', () => {
    let analyzer: CopilotSuggestionAnalyzer;
    let getConfigurationStub: sinon.SinonStub;
    let selectChatModelsStub: sinon.SinonStub;

    beforeEach(() => {
        analyzer = new CopilotSuggestionAnalyzer();
        
        // Stub vscode.workspace.getConfiguration
        getConfigurationStub = sinon.stub(vscode.workspace, 'getConfiguration');
        getConfigurationStub.returns({
            get: (key: string) => {
                if (key === 'copilotModel') { return 'gpt-4o-mini'; }
                return undefined;
            }
        });

        // Stub vscode.lm.selectChatModels
        selectChatModelsStub = sinon.stub(vscode.lm, 'selectChatModels');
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
        const mockAgentsData = {
            testAgent: {
                name: 'Test Agent',
                responses: ['Response 1', 'Response 2']
            }
        };

        // Single chat response (unhelpful - downvote)
        const mockUnhelpfulResponse: ChatResponse = { 
            id: '1', 
            content: 'User asked about mocking but got incorrect advice', 
            accuracy: 0.3 
        };

        // Single chat response (helpful - upvote)
        const mockHelpfulResponse: ChatResponse = { 
            id: '2', 
            content: 'Great explanation of testing patterns', 
            accuracy: 0.9 
        };

        function createMockLanguageModel(responseText: string) {
            return {
                sendRequest: sinon.stub().resolves({
                    text: (async function* () {
                        yield responseText;
                    })()
                })
            };
        }

        it('should generate suggestions for unhelpful feedback', async () => {
            const mockModel = createMockLanguageModel(
                'Add guidance about test mocking\nInclude examples of stub usage\nDocument sinon best practices'
            );

            selectChatModelsStub.resolves([mockModel]);

            const suggestions = await analyzer.analyzeSuggestions(
                mockUnhelpfulResponse,
                mockAgentsData
            );

            expect(suggestions).to.be.an('array');
            expect(suggestions).to.have.lengthOf(3);
            expect(suggestions[0].text).to.equal('Add guidance about test mocking');
            expect(suggestions[1].text).to.equal('Include examples of stub usage');
            expect(suggestions[2].text).to.equal('Document sinon best practices');

            // Verify selectChatModels was called twice (once for all models, once with filter)
            expect(selectChatModelsStub.calledTwice).to.be.true;
            // Second call has the vendor/family filter
            const callArgs = selectChatModelsStub.secondCall.args[0];
            expect(callArgs.vendor).to.equal('copilot');
            expect(callArgs.family).to.equal('gpt-4o-mini');
        });

        it('should generate suggestions for helpful feedback', async () => {
            const mockModel = createMockLanguageModel(
                'Document the successful testing pattern\nReinforce clear explanation style'
            );

            selectChatModelsStub.resolves([mockModel]);

            const suggestions = await analyzer.analyzeSuggestions(
                mockHelpfulResponse,
                mockAgentsData
            );

            expect(suggestions).to.be.an('array');
            expect(suggestions).to.have.lengthOf(2);
            expect(suggestions[0].text).to.equal('Document the successful testing pattern');
        });

        it('should throw error when no Copilot models available', async () => {
            selectChatModelsStub.resolves([]);

            try {
                await analyzer.analyzeSuggestions(
                    mockUnhelpfulResponse,
                    mockAgentsData
                );
                expect.fail('Should have thrown an error');
            } catch (error: any) {
                expect(error.message).to.include('No GitHub Copilot models available');
                expect(error.message).to.include('gpt-4o-mini');
                expect(error.message).to.include('ensure GitHub Copilot is enabled');
            }
        });

        it('should filter out numbered and bulleted suggestions', async () => {
            const mockModel = createMockLanguageModel(
                '1. Add guidance about test mocking\n2. Include examples\n- Bullet point\n* Another bullet\nClean suggestion without prefix'
            );

            selectChatModelsStub.resolves([mockModel]);

            const suggestions = await analyzer.analyzeSuggestions(
                mockUnhelpfulResponse,
                mockAgentsData
            );

            // Should only contain the clean suggestion
            expect(suggestions).to.have.lengthOf(1);
            expect(suggestions[0].text).to.equal('Clean suggestion without prefix');
        });

        it('should handle model error gracefully', async () => {
            const mockModel = {
                sendRequest: sinon.stub().rejects(new Error('model is not available'))
            };

            selectChatModelsStub.resolves([mockModel]);

            try {
                await analyzer.analyzeSuggestions(
                    mockUnhelpfulResponse,
                    mockAgentsData
                );
                expect.fail('Should have thrown an error');
            } catch (error: any) {
                expect(error.message).to.include('Failed to get response from Copilot model');
                expect(error.message).to.include('gpt-4o-mini');
                expect(error.message).to.include('Try switching to a different model');
            }
        });

        it('should handle generic API errors', async () => {
            const mockModel = {
                sendRequest: sinon.stub().rejects(new Error('Network timeout'))
            };

            selectChatModelsStub.resolves([mockModel]);

            try {
                await analyzer.analyzeSuggestions(
                    mockUnhelpfulResponse,
                    mockAgentsData
                );
                expect.fail('Should have thrown an error');
            } catch (error: any) {
                expect(error.message).to.include('Copilot API error');
                expect(error.message).to.include('Network timeout');
            }
        });

        it('should use correct model family from configuration', async () => {
            // Override config to return different model
            getConfigurationStub.returns({
                get: (key: string) => {
                    if (key === 'copilotModel') { return 'gpt-4o'; }
                    return undefined;
                }
            });

            const mockModel = createMockLanguageModel('Test suggestion');
            selectChatModelsStub.resolves([mockModel]);

            await analyzer.analyzeSuggestions(
                mockUnhelpfulResponse,
                mockAgentsData
            );

            // Second call has the vendor/family filter (first call gets all models)
            const callArgs = selectChatModelsStub.secondCall.args[0];
            expect(callArgs.family).to.equal('gpt-4o');
        });

        it('should default to gpt-4o-mini if no model configured', async () => {
            // Override config to return undefined
            getConfigurationStub.returns({
                get: () => undefined
            });

            const mockModel = createMockLanguageModel('Test suggestion');
            selectChatModelsStub.resolves([mockModel]);

            await analyzer.analyzeSuggestions(
                mockUnhelpfulResponse,
                mockAgentsData
            );

            // Second call has the vendor/family filter (first call gets all models)
            const callArgs = selectChatModelsStub.secondCall.args[0];
            expect(callArgs.family).to.equal('gpt-4o-mini');
        });

        it('should pass correct messages to Copilot model', async () => {
            const mockModel = createMockLanguageModel('Test suggestion');
            selectChatModelsStub.resolves([mockModel]);

            await analyzer.analyzeSuggestions(
                mockUnhelpfulResponse,
                mockAgentsData
            );

            expect(mockModel.sendRequest.calledOnce).to.be.true;
            const messages = mockModel.sendRequest.firstCall.args[0];
            
            // Should have 2 messages (system prompt and user prompt)
            expect(messages).to.be.an('array');
            expect(messages).to.have.lengthOf(2);
        });

        it('should handle streaming response correctly', async () => {
            const mockModel = {
                sendRequest: sinon.stub().resolves({
                    text: (async function* () {
                        yield 'First part ';
                        yield 'of the ';
                        yield 'suggestion\n';
                        yield 'Second suggestion';
                    })()
                })
            };

            selectChatModelsStub.resolves([mockModel]);

            const suggestions = await analyzer.analyzeSuggestions(
                mockUnhelpfulResponse,
                mockAgentsData
            );

            expect(suggestions).to.have.lengthOf(2);
            expect(suggestions[0].text).to.equal('First part of the suggestion');
            expect(suggestions[1].text).to.equal('Second suggestion');
        });

        it('should filter empty lines from response', async () => {
            const mockModel = createMockLanguageModel(
                'First suggestion\n\n\nSecond suggestion\n\n\nThird suggestion'
            );

            selectChatModelsStub.resolves([mockModel]);

            const suggestions = await analyzer.analyzeSuggestions(
                mockUnhelpfulResponse,
                mockAgentsData
            );

            expect(suggestions).to.have.lengthOf(3);
            expect(suggestions[0].text).to.equal('First suggestion');
            expect(suggestions[1].text).to.equal('Second suggestion');
            expect(suggestions[2].text).to.equal('Third suggestion');
        });
    });
});
