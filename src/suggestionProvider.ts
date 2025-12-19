import { ChatAnalyzer } from './chatAnalyzer';
import { AgentsMdParser } from './agentsMdParser';
import { AgentsMdUpdater } from './agentsMdUpdater';
import { ChatResponse, ISuggestionAnalyzer, Suggestion } from './types';

export class SuggestionProvider {
    private chatAnalyzer: ChatAnalyzer;
    private agentsMdParser: AgentsMdParser;
    private agentsMdUpdater: AgentsMdUpdater;
    private analyzer: ISuggestionAnalyzer;

    constructor(
        chatAnalyzer: ChatAnalyzer,
        agentsMdParser: AgentsMdParser,
        agentsMdUpdater: AgentsMdUpdater,
        analyzer: ISuggestionAnalyzer
    ) {
        this.chatAnalyzer = chatAnalyzer;
        this.agentsMdParser = agentsMdParser;
        this.agentsMdUpdater = agentsMdUpdater;
        this.analyzer = analyzer;
    }

    public async generateSuggestions(chatResponses: ChatResponse[]): Promise<Suggestion[]> {
        const responses = chatResponses.map(r => ({ text: r.content || '', accuracy: r.accuracy || 0 }));
        const analysisReport = this.chatAnalyzer.analyzeResponses(responses);
        const agentsData = this.agentsMdParser.getAgentsData();

        // Use the injected analyzer to generate intelligent suggestions
        return await this.analyzer.analyzeSuggestions(analysisReport, agentsData, chatResponses);
    }

    public async updateAgentsMd(suggestions: Suggestion[]): Promise<void> {
        // Convert Suggestion objects to strings for updating
        const suggestionTexts = suggestions.map(s => s.text);
        await this.agentsMdUpdater.updateAgents(suggestionTexts);
    }
}