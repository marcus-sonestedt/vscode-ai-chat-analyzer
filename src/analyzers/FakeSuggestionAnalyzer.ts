import { ChatResponse, ISuggestionAnalyzer, Suggestion } from '../types';

export class FakeSuggestionAnalyzer implements ISuggestionAnalyzer {
    async analyzeSuggestions(
        analysisReport: { totalResponses: number; accurateResponses: number; accuracyRate: number; lowAccuracyResponses?: any[] },
        agentsData: any,
        chatResponses: ChatResponse[]
    ): Promise<Suggestion[]> {
        // FAKE IMPLEMENTATION - Returns hardcoded suggestion for testing
        console.log('[Fake] Using fake analyzer implementation');
        console.log('[Fake] Analysis report:', analysisReport);
        console.log('[Fake] Chat responses count:', chatResponses.length);
        
        // Return a simple hardcoded suggestion
        const suggestions: Suggestion[] = [
            {
                id: 'fake-suggestion-1',
                text: 'This is a faked AGENTS.md update',
                description: 'A test suggestion from the fake analyzer',
                reasoning: 'This is a test implementation for development purposes'
            },
            {
                id: 'fake-suggestion-2',
                text: 'Consider improving response clarity',
                description: 'Based on feedback patterns',
                reasoning: 'Multiple low-accuracy responses suggest clarity issues'
            }
        ];

        return suggestions;
    }
}
