import { ChatResponse, ISuggestionAnalyzer, Suggestion, getFeedbackType } from '../types';

export class FakeSuggestionAnalyzer implements ISuggestionAnalyzer {
    async analyzeSuggestions(
        chatResponse: ChatResponse,
        agentsData: any
    ): Promise<Suggestion[]> {
        // FAKE IMPLEMENTATION - Returns hardcoded suggestion for testing
        const feedbackType = getFeedbackType(chatResponse.accuracy);
        console.log('[Fake] Using fake analyzer implementation');
        console.log('[Fake] Chat response:', chatResponse.content?.substring(0, 100));
        console.log('[Fake] Feedback type:', feedbackType);
        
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
