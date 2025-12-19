import { CopilotSuggestionAnalyzer } from '../../src/analyzers/copilotAnalyzer';
import { LMStudioSuggestionAnalyzer } from '../../src/analyzers/lmStudioAnalyzer';
import { FakeSuggestionAnalyzer } from '../../src/analyzers/FakeSuggestionAnalyzer';
import { ChatResponse } from '../../src/types';
import { expect } from 'chai';
import * as vscode from 'vscode';

/**
 * Integration tests that use real LLM services
 * These tests require:
 * - GitHub Copilot extension enabled and signed in (for Copilot tests)
 * - LM Studio running locally with a model loaded (for LM Studio tests)
 * 
 * Run with: npm run test:integration
 */

describe('Analyzer Integration Tests', () => {
    const testAgentsData = {
        'BestPractices': {
            name: 'Best Practices Agent',
            responses: ['Always use const and let instead of var', 'Follow modern JavaScript standards']
        }
    };

    // Single unhelpful response (downvote) - tests improvement suggestions
    const testUnhelpfulResponse: ChatResponse = { 
        id: '1', 
        content: 'The code should use var instead of let for better compatibility', 
        accuracy: 0.3 
    };

    // Single helpful response (upvote) - tests reinforcement suggestions
    const testHelpfulResponse: ChatResponse = { 
        id: '2', 
        content: 'Good advice about modern JS using const and let', 
        accuracy: 0.9 
    };

    describe('CopilotSuggestionAnalyzer Integration', () => {
        let analyzer: CopilotSuggestionAnalyzer;

        before(function() {
            // Check if Copilot is available
            const config = vscode.workspace.getConfiguration('aiChatAnalyzer');
            const copilotModel = config.get<string>('copilotModel') || 'gpt-4o-mini';
            
            console.log(`Testing with Copilot model: ${copilotModel}`);
            analyzer = new CopilotSuggestionAnalyzer();
        });

        it('should generate suggestions for unhelpful feedback using real Copilot API', async function() {
            this.timeout(30000); // 30 seconds for real API call

            try {
                const suggestions = await analyzer.analyzeSuggestions(
                    testUnhelpfulResponse,
                    testAgentsData
                );

                console.log('Copilot suggestions:', suggestions);

                expect(suggestions).to.be.an('array');
                expect(suggestions.length).to.be.greaterThan(0);
                
                // Check that suggestions have meaningful text
                suggestions.forEach(suggestion => {
                    expect(suggestion.text).to.be.a('string');
                    expect(suggestion.text.length).to.be.greaterThan(10);
                });

            } catch (error: any) {
                if (error.message?.includes('No GitHub Copilot models available')) {
                    console.warn('Skipping Copilot integration test: Copilot not available');
                    this.skip();
                } else {
                    throw error;
                }
            }
        });

        it('should generate suggestions for helpful feedback', async function() {
            this.timeout(30000);

            try {
                const suggestions = await analyzer.analyzeSuggestions(
                    testHelpfulResponse,
                    testAgentsData
                );

                console.log('Copilot helpful suggestions:', suggestions);

                expect(suggestions).to.be.an('array');
                expect(suggestions.length).to.be.greaterThan(0);

            } catch (error: any) {
                if (error.message?.includes('No GitHub Copilot models available')) {
                    this.skip();
                } else {
                    throw error;
                }
            }
        });
    });

    describe('LMStudioSuggestionAnalyzer Integration', () => {
        let analyzer: LMStudioSuggestionAnalyzer;

        before(function() {
            const config = vscode.workspace.getConfiguration('aiChatAnalyzer');
            const endpoint = config.get<string>('lmStudioEndpoint') || 'http://localhost:1234';
            
            console.log(`Testing with LM Studio endpoint: ${endpoint}`);
            analyzer = new LMStudioSuggestionAnalyzer();
        });

        it('should generate suggestions for unhelpful feedback using real LM Studio API', async function() {
            this.timeout(60000); // 60 seconds for local model inference

            try {
                const suggestions = await analyzer.analyzeSuggestions(
                    testUnhelpfulResponse,
                    testAgentsData
                );

                console.log('LM Studio suggestions:', suggestions);

                expect(suggestions).to.be.an('array');
                expect(suggestions.length).to.be.greaterThan(0);
                
                // Check that suggestions have meaningful text
                suggestions.forEach(suggestion => {
                    expect(suggestion.text).to.be.a('string');
                    expect(suggestion.text.length).to.be.greaterThan(10);
                });

            } catch (error: any) {
                if (error.message?.includes('Cannot connect to LM Studio')) {
                    console.warn('Skipping LM Studio integration test: LM Studio not running');
                    this.skip();
                } else {
                    throw error;
                }
            }
        });

        it('should generate suggestions for helpful feedback', async function() {
            this.timeout(60000);

            try {
                const suggestions = await analyzer.analyzeSuggestions(
                    testHelpfulResponse,
                    testAgentsData
                );

                console.log('LM Studio helpful suggestions:', suggestions);

                expect(suggestions).to.be.an('array');
                expect(suggestions.length).to.be.greaterThan(0);

            } catch (error: any) {
                if (error.message?.includes('Cannot connect to LM Studio')) {
                    this.skip();
                } else {
                    throw error;
                }
            }
        });
    });

    describe('FakeSuggestionAnalyzer Integration', () => {
        let analyzer: FakeSuggestionAnalyzer;

        before(function() {
            console.log('Testing FakeSuggestionAnalyzer for machinery validation');
            analyzer = new FakeSuggestionAnalyzer();
        });

        it('should return hardcoded fake suggestion immediately', async function() {
            this.timeout(5000); // Should be very fast

            const suggestions = await analyzer.analyzeSuggestions(
                testUnhelpfulResponse,
                testAgentsData
            );

            console.log('Fake analyzer suggestions:', suggestions);

            expect(suggestions).to.be.an('array');
            expect(suggestions.length).to.equal(2);
            expect(suggestions[0].text).to.equal('This is a faked AGENTS.md update');
        });

        it('should work consistently with different inputs', async function() {
            this.timeout(5000);

            const customAgents = {
                'TestAgent': {
                    name: 'Test Agent',
                    responses: ['Test response']
                }
            };

            const customResponse: ChatResponse = { 
                id: '1', 
                content: 'Test content', 
                accuracy: 0.8 
            };

            const suggestions = await analyzer.analyzeSuggestions(
                customResponse,
                customAgents
            );

            // Should still return the same hardcoded response
            expect(suggestions).to.be.an('array');
            expect(suggestions.length).to.equal(2);
            expect(suggestions[0].text).to.equal('This is a faked AGENTS.md update');
        });

        it('should validate the entire analysis machinery works without network calls', async function() {
            this.timeout(5000);

            // This test ensures the fake analyzer can be used to test
            // the entire extension machinery (SuggestionProvider, AgentsMdUpdater, etc.)
            // without requiring external services

            const suggestions = await analyzer.analyzeSuggestions(
                testHelpfulResponse,
                testAgentsData
            );

            expect(suggestions).to.be.an('array');
            expect(suggestions).to.not.be.empty;
            
            // Verify it's a valid suggestion format that can be processed by AgentsMdUpdater
            suggestions.forEach(suggestion => {
                expect(suggestion).to.have.property('id');
                expect(suggestion).to.have.property('text');
                expect(suggestion.text).to.be.a('string');
                expect(suggestion.text.length).to.be.greaterThan(0);
            });
        });
    });
});
