import * as fs from 'fs';

interface Agent {
    name: string;
    responses: string[];
}

interface AgentsData {
    [key: string]: Agent;
}

export class AgentsMdParser {
    private agentsData: AgentsData;

    constructor(private filePath: string) {
        this.agentsData = this.parseAgents();
    }

    parseAgents(): AgentsData {
        const content = fs.readFileSync(this.filePath, 'utf-8');
        const lines = content.split('\n');
        const agents: AgentsData = {};

        let currentAgent: Agent | null = null;

        for (const line of lines) {
            if (line.startsWith('#')) {
                if (currentAgent) {
                    agents[currentAgent.name] = currentAgent;
                }
                currentAgent = { name: line.substring(1).trim(), responses: [] };
            } else if (currentAgent) {
                currentAgent.responses.push(line.trim());
            }
        }

        if (currentAgent) {
            agents[currentAgent.name] = currentAgent;
        }

        return agents;
    }

    getAgentsData(): AgentsData {
        return this.agentsData;
    }
}