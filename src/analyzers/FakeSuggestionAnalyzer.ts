import { ChatResponse, ISuggestionAnalyzer } from '../types';

export class FakeSuggestionAnalyzer implements ISuggestionAnalyzer {
    async analyzeSuggestions(
        analysisReport: { totalResponses: number; accurateResponses: number; accuracyRate: number; lowAccuracyResponses?: any[] },
        agentsData: any,
        chatResponses: ChatResponse[]
    ): Promise<string[]> {
        // FAKE IMPLEMENTATION - Returns hardcoded suggestion for testing
        console.log('[Fake] Using fake analyzer implementation');
        console.log('[Fake] Analysis report:', analysisReport);
        console.log('[Fake] Chat responses count:', chatResponses.length);
        
        // Return a simple hardcoded suggestion
        return [
            'This is a faked AGENTS.md update'
        ];
    }
}
