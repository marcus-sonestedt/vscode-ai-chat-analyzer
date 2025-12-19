import * as fs from 'fs';

export class AgentsMdParser {
    private content: string;

    constructor(private filePath: string) {
        this.content = this.readContent();
    }

    private readContent(): string {
        return fs.readFileSync(this.filePath, 'utf-8');
    }

    getAgentsData(): string {
        return "[AGENTS.MD CONTENT]\n\n" + this.content + "[END OF AGENTS.MD CONTENT]";
    }
}