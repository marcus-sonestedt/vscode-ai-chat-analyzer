import { LMStudioSuggestionAnalyzer } from '../../src/analyzers/lmStudioAnalyzer';
import { ChatResponse } from '../../src/types';
import { expect } from 'chai';
import * as vscode from 'vscode';

/**
 * Integration tests for LMStudioSuggestionAnalyzer
 * Requires: LM Studio running locally with a model loaded
 * 
 * Run with: npm run test:integration
 */

describe('LMStudioSuggestionAnalyzer Integration', () => {
    let analyzer: LMStudioSuggestionAnalyzer;

    const testAgentsData = {
        'BestPractices': {
            name: 'Best Practices Agent',
            responses: ['Always use const and let instead of var', 'Follow modern JavaScript standards']
        }
    };

    // Single unhelpful response (downvote)
    const testUnhelpfulResponse: ChatResponse = { 
        id: '1', 
        content: 'The code should use var instead of let for better compatibility', 
        accuracy: 0.3 
    };

    // Security issue response (downvote)
    const testSecurityResponse: ChatResponse = { 
        id: '2', 
        content: 'Use eval() for dynamic code execution', 
        accuracy: 0.3 
    };

    before(function() {
        const config = vscode.workspace.getConfiguration('aiChatAnalyzer');
        const endpoint = config.get<string>('lmStudioEndpoint') || 'http://localhost:1234';
        
        console.log(`Testing with LM Studio endpoint: ${endpoint}`);
        analyzer = new LMStudioSuggestionAnalyzer();
    });

    it('should generate suggestions using real LM Studio API', async function() {
        this.timeout(60000); // 60 seconds for local model inference

        try {
            const suggestions = await analyzer.analyzeSuggestions(
                testUnhelpfulResponse,
                testAgentsData
            );

            console.log('LM Studio suggestions:', suggestions);

            expect(suggestions).to.be.an('array');
            expect(suggestions.length).to.be.greaterThan(0);
            
            // Check that suggestions are meaningful objects with text
            suggestions.forEach(suggestion => {
                expect(suggestion).to.have.property('id');
                expect(suggestion).to.have.property('text');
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

    it('should work with security-related feedback', async function() {
        this.timeout(60000);

        const securityAgents = {
            'Security': {
                name: 'Security Agent',
                responses: ['Never use eval()', 'Always handle errors properly']
            }
        };

        try {
            const suggestions = await analyzer.analyzeSuggestions(
                testSecurityResponse,
                securityAgents
            );

            console.log('Security scenario suggestions:', suggestions);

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
