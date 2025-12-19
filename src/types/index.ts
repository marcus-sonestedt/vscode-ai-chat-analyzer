export interface ChatResponse {
    id: string;
    content: string;
    accuracy: number; // 0.9 for helpful (upvote), 0.3 for unhelpful (downvote)
}

/**
 * Feedback type derived from accuracy for clearer semantics
 */
export type FeedbackType = 'helpful' | 'unhelpful';

export function getFeedbackType(accuracy: number): FeedbackType {
    return accuracy >= 0.5 ? 'helpful' : 'unhelpful';
}

export interface AgentInfo {
    name: string;
    expectedResponses: string[];
    lastUpdated: Date;
}

export interface AnalysisReport {
    agent: AgentInfo;
    responses: ChatResponse[];
    suggestions: string[];
}

export interface Suggestion {
    id: string;
    text: string;
    description?: string;
    reasoning?: string;
}

export interface ISuggestionAnalyzer {
    analyzeSuggestions(
        chatResponse: ChatResponse,
        agentsData: string
    ): Promise<Suggestion[]>;
}