import * as fs from 'fs';
import * as path from 'path';
import { AgentsMdParser } from './agentsMdParser';
import { SuggestionProvider } from './suggestionProvider';

export class AgentsMdUpdater {
    private agentsMdPath: string;
    private parser: AgentsMdParser;
    private suggestionProvider: SuggestionProvider;

    constructor(agentsMdPath: string) {
        this.agentsMdPath = agentsMdPath;
        this.parser = new AgentsMdParser(agentsMdPath);
        // Note: suggestionProvider will be set later to avoid circular dependency
        this.suggestionProvider = null as any;
    }

    public async updateAgents(analysisResults: any): Promise<void> {
        const agentsData = this.parser.parseAgents();
        const suggestions = await this.suggestionProvider.generateSuggestions(analysisResults);

        if (suggestions.length > 0) {
            this.applySuggestions(suggestions);
        }
    }

    private applySuggestions(suggestions: string[]): void {
        let agentsMdContent = fs.readFileSync(this.agentsMdPath, 'utf-8');

        suggestions.forEach(suggestion => {
            agentsMdContent += `\n${suggestion}`;
        });

        fs.writeFileSync(this.agentsMdPath, agentsMdContent, 'utf-8');
    }
}