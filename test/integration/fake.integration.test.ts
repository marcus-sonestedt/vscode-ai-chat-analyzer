import { FakeSuggestionAnalyzer } from '../../src/analyzers/FakeSuggestionAnalyzer';
import { ChatResponse } from '../../src/types';
import { expect } from 'chai';

/**
 * Integration tests for FakeSuggestionAnalyzer
 * These tests validate the analysis machinery without external dependencies
 * 
 * Run with: npm run test:integration
 */

describe('FakeSuggestionAnalyzer Integration', () => {
    let analyzer: FakeSuggestionAnalyzer;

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
        console.log('Testing FakeSuggestionAnalyzer for machinery validation');
        analyzer = new FakeSuggestionAnalyzer();
    });

    it('should return hardcoded fake suggestion immediately', async function() {
        this.timeout(5000); // Should be very fast

        const suggestions = await analyzer.analyzeSuggestions(
            testAnalysisReport,
            testAgentsData,
            testChatResponses
        );

        console.log('Fake analyzer suggestions:', suggestions);

        expect(suggestions).to.be.an('array');
        expect(suggestions.length).to.equal(2);
        expect(suggestions[0].text).to.equal('This is a faked AGENTS.md update');
    });

    it('should work consistently with different inputs', async function() {
        this.timeout(5000);

        const customReport = {
            totalResponses: 5,
            accurateResponses: 3,
            accuracyRate: 0.6,
            lowAccuracyResponses: []
        };

        const customAgents = {
            'TestAgent': {
                name: 'Test Agent',
                responses: ['Test response']
            }
        };

        const customResponses: ChatResponse[] = [
            { id: '1', content: 'Test content', accuracy: 0.8 }
        ];

        const suggestions = await analyzer.analyzeSuggestions(
            customReport,
            customAgents,
            customResponses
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
            testAnalysisReport,
            testAgentsData,
            testChatResponses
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
