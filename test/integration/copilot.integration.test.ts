import { CopilotSuggestionAnalyzer } from '../../src/analyzers/copilotAnalyzer';
import { ChatResponse } from '../../src/types';
import { expect } from 'chai';
import * as vscode from 'vscode';

/**
 * Integration tests for CopilotSuggestionAnalyzer
 * Requires: GitHub Copilot extension enabled and signed in
 * 
 * Run with: npm run test:integration
 */

describe('CopilotSuggestionAnalyzer Integration', () => {
    let analyzer: CopilotSuggestionAnalyzer;

    const testAnalysisReport = {
        totalResponses: 2,
        accurateResponses: 1,
        accuracyRate: 0.5,
        lowAccuracyResponses: [
            { 
                text: 'The code should use var instead of let for better compatibility',
                accuracy: 0.2 
            }
        ]
    };

    const testAgentsData = {
        'BestPractices': {
            name: 'Best Practices Agent',
            responses: ['Always use const and let instead of var', 'Follow modern JavaScript standards']
        }
    };

    const testChatResponses: ChatResponse[] = [
        { id: '1', content: 'Good advice about modern JS', accuracy: 0.9 },
        { id: '2', content: 'The code should use var instead of let for better compatibility', accuracy: 0.2 }
    ];

    before(function() {
        // Check if Copilot is available
        const config = vscode.workspace.getConfiguration('aiChatAnalyzer');
        const copilotModel = config.get<string>('copilotModel') || 'gpt-4o-mini';
        
        console.log(`Testing with Copilot model: ${copilotModel}`);
        analyzer = new CopilotSuggestionAnalyzer();
    });

    it('should generate suggestions using real Copilot API', async function() {
        this.timeout(30000); // 30 seconds for real API call

        try {
            const suggestions = await analyzer.analyzeSuggestions(
                testAnalysisReport,
                testAgentsData,
                testChatResponses
            );

            console.log('Copilot suggestions:', suggestions);

            expect(suggestions).to.be.an('array');
            expect(suggestions.length).to.be.greaterThan(0);
            
            // Check that suggestions are meaningful objects with text
            suggestions.forEach(suggestion => {
                expect(suggestion).to.have.property('id');
                expect(suggestion).to.have.property('text');
                expect(suggestion.text).to.be.a('string');
                expect(suggestion.text.length).to.be.greaterThan(10);
            });

            // Suggestions should reference the agent or the issue
            const combinedText = suggestions.map(s => s.text).join(' ').toLowerCase();
            const hasRelevantContent = 
                combinedText.includes('agent') ||
                combinedText.includes('var') ||
                combinedText.includes('let') ||
                combinedText.includes('best practice');
            
            expect(hasRelevantContent).to.be.true;

        } catch (error: any) {
            if (error.message?.includes('No GitHub Copilot models available')) {
                console.warn('Skipping Copilot integration test: Copilot not available');
                this.skip();
            } else {
                throw error;
            }
        }
    });
});
