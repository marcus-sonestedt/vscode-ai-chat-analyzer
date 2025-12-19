import { ChatResponse, FeedbackType, getFeedbackType } from './types';

/**
 * ChatAnalyzer - Simplified for single-response analysis
 * 
 * Provides utility methods for analyzing individual chat responses
 * based on binary feedback (helpful/unhelpful).
 */
export class ChatAnalyzer {
    constructor() {}

    /**
     * Determines the feedback type from a chat response
     */
    getFeedbackType(response: ChatResponse): FeedbackType {
        return getFeedbackType(response.accuracy);
    }

    /**
     * Checks if a response was marked as helpful
     */
    isHelpful(response: ChatResponse): boolean {
        return response.accuracy >= 0.5;
    }

    /**
     * Checks if a response was marked as unhelpful (needs improvement)
     */
    isUnhelpful(response: ChatResponse): boolean {
        return response.accuracy < 0.5;
    }
}