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

    /**
     * Update agents with suggestion strings
     * @param suggestions Array of suggestion strings to add to AGENTS.md
     */
    public async updateAgents(suggestions: string[]): Promise<void> {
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