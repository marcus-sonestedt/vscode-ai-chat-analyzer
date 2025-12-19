import { AgentsMdParser } from './agentsMdParser';
import { AgentsMdUpdater } from './agentsMdUpdater';
import { ChatResponse, ISuggestionAnalyzer, Suggestion } from './types';

export class SuggestionProvider {
    private agentsMdParser: AgentsMdParser;
    private agentsMdUpdater: AgentsMdUpdater;
    private analyzer: ISuggestionAnalyzer;

    constructor(
        agentsMdParser: AgentsMdParser,
        agentsMdUpdater: AgentsMdUpdater,
        analyzer: ISuggestionAnalyzer
    ) {
        this.agentsMdParser = agentsMdParser;
        this.agentsMdUpdater = agentsMdUpdater;
        this.analyzer = analyzer;
    }

    /**
     * Generate suggestions for a single chat response
     */
    public async generateSuggestions(chatResponse: ChatResponse): Promise<Suggestion[]> {
        const agentsData = this.agentsMdParser.getAgentsData();

        // Use the injected analyzer to generate intelligent suggestions
        return await this.analyzer.analyzeSuggestions(chatResponse, agentsData);
    }

    public async updateAgentsMd(suggestions: Suggestion[]): Promise<void> {
        // Convert Suggestion objects to strings for updating
        const suggestionTexts = suggestions.map(s => s.text);
        await this.agentsMdUpdater.updateAgents(suggestionTexts);
    }
}