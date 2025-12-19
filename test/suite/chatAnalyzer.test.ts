import { ChatAnalyzer } from '../../src/chatAnalyzer';
import { expect } from 'chai';

describe('ChatAnalyzer', () => {
    let chatAnalyzer: ChatAnalyzer;

    beforeEach(() => {
        chatAnalyzer = new ChatAnalyzer();
    });

    it('should analyze responses and return a report', () => {
        const responses = [
            { text: 'What is AI?', accuracy: 0.9 },
            { text: 'Explain quantum computing.', accuracy: 0.7 },
            { text: 'What is the capital of France?', accuracy: 1.0 }
        ];

        const report = chatAnalyzer.analyzeResponses(responses);
        
        expect(report).to.deep.equal({
            totalResponses: 3,
            accurateResponses: 2,
            accuracyRate: 0.83
        });
    });

    it('should handle empty responses', () => {
        const responses: any[] = [];
        const report = chatAnalyzer.analyzeResponses(responses);
        
        expect(report).to.deep.equal({
            totalResponses: 0,
            accurateResponses: 0,
            accuracyRate: 0
        });
    });

    it('should correctly identify low accuracy responses', () => {
        const responses = [
            { text: 'What is AI?', accuracy: 0.9 },
            { text: 'Explain quantum computing.', accuracy: 0.4 }
        ];

        const report = chatAnalyzer.analyzeResponses(responses);
        
        expect(report.lowAccuracyResponses).to.deep.equal([
            { text: 'Explain quantum computing.', accuracy: 0.4 }
        ]);
    });
});