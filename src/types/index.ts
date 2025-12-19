export interface ChatResponse {
    id: string;
    content: string;
    accuracy: number; // A value between 0 and 1 representing the accuracy of the response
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
        analysisReport: { totalResponses: number; accurateResponses: number; accuracyRate: number; lowAccuracyResponses?: any[] },
        agentsData: any,
        chatResponses: ChatResponse[]
    ): Promise<Suggestion[]>;
}