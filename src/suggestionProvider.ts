import { ChatAnalyzer } from './chatAnalyzer';
import { AgentsMdParser } from './agentsMdParser';
import { AgentsMdUpdater } from './agentsMdUpdater';
import { ChatResponse } from './types';

export class SuggestionProvider {
    private chatAnalyzer: ChatAnalyzer;
    private agentsMdParser: AgentsMdParser;
    private agentsMdUpdater: AgentsMdUpdater;

    constructor(chatAnalyzer: ChatAnalyzer, agentsMdParser: AgentsMdParser, agentsMdUpdater: AgentsMdUpdater) {
        this.chatAnalyzer = chatAnalyzer;
        this.agentsMdParser = agentsMdParser;
        this.agentsMdUpdater = agentsMdUpdater;
    }

    public async generateSuggestions(chatResponses: ChatResponse[]): Promise<string[]> {
        const analysisReport = this.chatAnalyzer.analyzeResponses();
        const agentsData = this.agentsMdParser.getAgentsData();
        const suggestions: string[] = [];

        // Convert analysisReport to suggestions
        // Note: This is a placeholder implementation that would need proper analysis logic
        suggestions.push(`Analysis accuracy: ${analysisReport.accuracy.toFixed(2)}%`);
        suggestions.push(`Report: ${analysisReport.report}`);

        return suggestions;
    }

    public async updateAgentsMd(suggestions: string[]): Promise<void> {
        await this.agentsMdUpdater.updateAgents(suggestions);
    }
}