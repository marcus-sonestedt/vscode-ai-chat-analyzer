import { PromptBuilder } from '../../src/analyzers/promptBuilder';
import { ChatResponse } from '../../src/types';
import { expect } from 'chai';

describe('PromptBuilder', () => {
    it('should build prompts with system and user components', () => {
        const analysisReport = {
            totalResponses: 2,
            accurateResponses: 1,
            accuracyRate: 0.5,
            lowAccuracyResponses: [{ text: 'Bad response', accuracy: 0.3 }]
        };

        const agentsData = {
            'ErrorAgent': {
                name: 'Error Handling Agent',
                responses: ['Handle errors with try-catch']
            }
        };

        const chatResponses: ChatResponse[] = [
            { id: '1', content: 'Bad response', accuracy: 0.3 }
        ];

        const { systemPrompt, userPrompt } = PromptBuilder.buildPrompt(
            analysisReport,
            agentsData,
            chatResponses
        );

        // Check that system prompt contains few-shot examples
        expect(systemPrompt).to.include('Example 1:');
        expect(systemPrompt).to.include('Example 2:');
        expect(systemPrompt).to.include('Example 3:');
        expect(systemPrompt).to.include('AGENTS.md');

        // Check that user prompt contains analysis data
        expect(userPrompt).to.include('Total responses analyzed: 2');
        expect(userPrompt).to.include('Accurate responses');
        expect(userPrompt).to.include('Overall accuracy rate: 50.0%');
        expect(userPrompt).to.include('Error Handling Agent');
    });

    it('should estimate token count correctly', () => {
        const text = 'This is a test string with approximately 40 characters';
        const estimatedTokens = PromptBuilder.estimateTokenCount(text);
        
        // Roughly text.length / 4 (40 chars / 4 = 10 tokens)
        expect(estimatedTokens).to.be.closeTo(14, 2);
    });

    it('should throw error when prompt exceeds token limit', () => {
        // Create many agents with responses to exceed the limit
        const agentsData: any = {};
        for (let i = 0; i < 100; i++) {
            agentsData[`Agent${i}`] = {
                name: `Test Agent ${i}`,
                responses: ['x'.repeat(200)] // Each agent has 200 chars (truncated text)
            };
        }
        
        const lowAccuracyResponses = [];
        for (let i = 0; i < 100; i++) {
            lowAccuracyResponses.push({ text: 'x'.repeat(150), accuracy: 0.1 });
        }
        
        const analysisReport = {
            totalResponses: 100,
            accurateResponses: 0,
            accuracyRate: 0,
            lowAccuracyResponses
        };

        const chatResponses: ChatResponse[] = lowAccuracyResponses.map((r, i) => ({
            id: `${i}`,
            content: r.text,
            accuracy: r.accuracy
        }));

        expect(() => {
            PromptBuilder.buildPrompt(analysisReport, agentsData, chatResponses);
        }).to.throw('Prompt exceeds token limit');
    });

    it('should handle empty low-accuracy responses', () => {
        const analysisReport = {
            totalResponses: 1,
            accurateResponses: 1,
            accuracyRate: 1.0,
            lowAccuracyResponses: []
        };

        const agentsData = {};
        const chatResponses: ChatResponse[] = [];

        const { systemPrompt, userPrompt } = PromptBuilder.buildPrompt(
            analysisReport,
            agentsData,
            chatResponses
        );

        expect(systemPrompt).to.be.a('string');
        expect(userPrompt).to.include('Low-accuracy responses (<0.5): 0');
        expect(userPrompt).to.include('None');
    });
});
