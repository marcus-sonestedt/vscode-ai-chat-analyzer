import { ChatAnalyzer } from '../../src/chatAnalyzer';
import { ChatResponse } from '../../src/types';
import { expect } from 'chai';

describe('ChatAnalyzer', () => {
    let chatAnalyzer: ChatAnalyzer;

    beforeEach(() => {
        chatAnalyzer = new ChatAnalyzer();
    });

    describe('isHelpful', () => {
        it('should return true for high accuracy responses (upvote)', () => {
            const response: ChatResponse = { id: '1', content: 'Great answer', accuracy: 0.9 };
            expect(chatAnalyzer.isHelpful(response)).to.be.true;
        });

        it('should return true for medium accuracy responses', () => {
            const response: ChatResponse = { id: '1', content: 'OK answer', accuracy: 0.5 };
            expect(chatAnalyzer.isHelpful(response)).to.be.true;
        });

        it('should return false for low accuracy responses (downvote)', () => {
            const response: ChatResponse = { id: '1', content: 'Bad answer', accuracy: 0.3 };
            expect(chatAnalyzer.isHelpful(response)).to.be.false;
        });
    });

    describe('isUnhelpful', () => {
        it('should return false for high accuracy responses', () => {
            const response: ChatResponse = { id: '1', content: 'Great answer', accuracy: 0.9 };
            expect(chatAnalyzer.isUnhelpful(response)).to.be.false;
        });

        it('should return true for low accuracy responses', () => {
            const response: ChatResponse = { id: '1', content: 'Bad answer', accuracy: 0.3 };
            expect(chatAnalyzer.isUnhelpful(response)).to.be.true;
        });
    });

    describe('getFeedbackType', () => {
        it('should return helpful for upvote accuracy (0.9)', () => {
            const response: ChatResponse = { id: '1', content: 'Answer', accuracy: 0.9 };
            expect(chatAnalyzer.getFeedbackType(response)).to.equal('helpful');
        });

        it('should return unhelpful for downvote accuracy (0.3)', () => {
            const response: ChatResponse = { id: '1', content: 'Answer', accuracy: 0.3 };
            expect(chatAnalyzer.getFeedbackType(response)).to.equal('unhelpful');
        });
    });
});