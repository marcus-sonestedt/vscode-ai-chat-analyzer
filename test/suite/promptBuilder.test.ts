import { PromptBuilder } from '../../src/analyzers/promptBuilder';
import { ChatResponse } from '../../src/types';
import { expect } from 'chai';

describe('PromptBuilder', () => {
    it('should build prompts for unhelpful feedback (downvote)', () => {
        const chatResponse: ChatResponse = { 
            id: '1', 
            content: 'Bad response about error handling', 
            accuracy: 0.3 
        };

        const agentsData = {
            'ErrorAgent': {
                name: 'Error Handling Agent',
                responses: ['Handle errors with try-catch']
            }
        };

        const { systemPrompt, userPrompt } = PromptBuilder.buildPrompt(
            chatResponse,
            agentsData
        );

        // Check that system prompt contains examples and NEGATIVE feedback context
        expect(systemPrompt).to.include('Example 1');
        expect(systemPrompt).to.include('Example 2');
        expect(systemPrompt).to.include('AGENTS.md');
        expect(systemPrompt).to.include('NEGATIVE');

        // Check that user prompt contains feedback info
        expect(userPrompt).to.include('UNHELPFUL');
        expect(userPrompt).to.include('0.3');
        expect(userPrompt).to.include('Error Handling Agent');
        expect(userPrompt).to.include('Bad response about error handling');
    });

    it('should build prompts for helpful feedback (upvote)', () => {
        const chatResponse: ChatResponse = { 
            id: '1', 
            content: 'Great explanation of async patterns', 
            accuracy: 0.9 
        };

        const agentsData = {};

        const { systemPrompt, userPrompt } = PromptBuilder.buildPrompt(
            chatResponse,
            agentsData
        );

        // Check that system prompt contains POSITIVE feedback context
        expect(systemPrompt).to.include('POSITIVE');
        expect(systemPrompt).to.include('reinforce');

        // Check that user prompt reflects helpful feedback
        expect(userPrompt).to.include('HELPFUL');
        expect(userPrompt).to.include('0.9');
        expect(userPrompt).to.include('successful');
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
                responses: ['x'.repeat(200)] // Each agent has 200 chars
            };
        }
        
        const chatResponse: ChatResponse = {
            id: '1',
            content: 'x'.repeat(5000),  // Very long content
            accuracy: 0.3
        };

        expect(() => {
            PromptBuilder.buildPrompt(chatResponse, agentsData);
        }).to.throw('Prompt exceeds token limit');
    });

    it('should handle empty agents data', () => {
        const chatResponse: ChatResponse = { 
            id: '1', 
            content: 'Some response', 
            accuracy: 0.9 
        };

        const agentsData = {};

        const { systemPrompt, userPrompt } = PromptBuilder.buildPrompt(
            chatResponse,
            agentsData
        );

        expect(systemPrompt).to.be.a('string');
        expect(userPrompt).to.include('No existing agent sections found');
    });

    it('should truncate long response content', () => {
        const longContent = 'x'.repeat(1000);
        const chatResponse: ChatResponse = { 
            id: '1', 
            content: longContent, 
            accuracy: 0.3 
        };

        const { userPrompt } = PromptBuilder.buildPrompt(chatResponse, {});

        // Content should be truncated to 500 chars + "..."
        expect(userPrompt).to.include('...');
        expect(userPrompt.length).to.be.lessThan(longContent.length + 500);
    });
});
