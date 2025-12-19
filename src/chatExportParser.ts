/**
 * Parser for VS Code Copilot chat export files (.copilot-chat-export.md)
 * Extracts a clean conversation structure between user and agent,
 * removing metadata, thinking blocks, and other noise.
 */

export interface ConversationTurn {
    role: 'user' | 'agent';
    content: string;
}

export interface ParsedConversation {
    responderName: string;
    turns: ConversationTurn[];
}

/**
 * Parse a VS Code Copilot chat export file into a clean conversation format.
 * @param rawContent The raw JSON content of the exported chat file
 * @returns Parsed conversation with user and agent turns
 */
export function parseChatExport(rawContent: string): ParsedConversation {
    try {
        const data = JSON.parse(rawContent);
        return extractConversation(data);
    } catch (error) {
        // If JSON parsing fails, return the raw content as a single agent turn
        return {
            responderName: 'Unknown',
            turns: [{ role: 'agent', content: rawContent }]
        };
    }
}

/**
 * Extract conversation turns from the parsed chat export data
 */
function extractConversation(data: any): ParsedConversation {
    const responderName = data.responderUsername || 'GitHub Copilot';
    const turns: ConversationTurn[] = [];

    const requests = data.requests || [];
    
    for (const request of requests) {
        // Extract user message
        const userMessage = extractUserMessage(request);
        if (userMessage) {
            turns.push({ role: 'user', content: userMessage });
        }

        // Extract agent response
        const agentResponse = extractAgentResponse(request);
        if (agentResponse) {
            turns.push({ role: 'agent', content: agentResponse });
        }
    }

    return { responderName, turns };
}

/**
 * Extract the user's message text from a request
 */
function extractUserMessage(request: any): string | null {
    if (!request.message) {
        return null;
    }

    // The main user text is in message.text
    const text = request.message.text;
    if (typeof text === 'string' && text.trim()) {
        return text.trim();
    }

    // Fallback: try to extract from parts
    if (Array.isArray(request.message.parts)) {
        const textParts = request.message.parts
            .filter((p: any) => p.kind === 'text' && p.text)
            .map((p: any) => p.text)
            .join(' ');
        if (textParts.trim()) {
            return textParts.trim();
        }
    }

    return null;
}

/**
 * Extract the agent's response content, filtering out thinking blocks,
 * tool invocation metadata, and other noise.
 */
function extractAgentResponse(request: any): string | null {
    const response = request.response;
    if (!Array.isArray(response)) {
        return null;
    }

    const responseParts: string[] = [];

    for (const part of response) {
        const extracted = extractResponsePart(part);
        if (extracted) {
            responseParts.push(extracted);
        }
    }

    const combined = responseParts.join('\n').trim();
    return combined || null;
}

/**
 * Extract text content from a single response part, filtering noise
 */
function extractResponsePart(part: any): string | null {
    // Skip thinking blocks entirely
    if (part.kind === 'thinking') {
        return null;
    }

    // Skip MCP server starting notifications
    if (part.kind === 'mcpServersStarting') {
        return null;
    }

    // Skip tool preparation messages
    if (part.kind === 'prepareToolInvocation') {
        return null;
    }

    // Skip text edit groups (file modifications details)
    if (part.kind === 'textEditGroup') {
        return null;
    }

    // Handle tool invocation summaries - extract the past tense message
    if (part.kind === 'toolInvocationSerialized') {
        return extractToolInvocationSummary(part);
    }

    // Handle inline references (file links)
    if (part.kind === 'inlineReference') {
        return part.name ? `[${part.name}]` : null;
    }

    // Handle regular text content (markdown responses)
    if (typeof part.value === 'string' && part.value.trim()) {
        // Skip empty or whitespace-only values
        const value = part.value.trim();
        if (value) {
            return value;
        }
    }

    return null;
}

/**
 * Extract a human-readable summary from a tool invocation
 */
function extractToolInvocationSummary(part: any): string | null {
    // Prefer past tense message (what was done)
    if (part.pastTenseMessage?.value) {
        return cleanToolMessage(part.pastTenseMessage.value);
    }

    // Fall back to invocation message (what is being done)
    if (part.invocationMessage?.value) {
        return cleanToolMessage(part.invocationMessage.value);
    }

    // If it's a terminal command, extract the command info
    if (part.toolSpecificData?.kind === 'terminal') {
        const cmd = part.toolSpecificData.commandLine?.original;
        if (cmd) {
            return `Ran command: \`${cmd}\``;
        }
    }

    return null;
}

/**
 * Clean up tool messages by removing empty links and formatting
 */
function cleanToolMessage(message: string): string {
    // Remove empty markdown links like [](file://...)
    let cleaned = message.replace(/\[\]\([^)]+\)/g, '');
    
    // Clean up double spaces
    cleaned = cleaned.replace(/\s+/g, ' ').trim();
    
    return cleaned || null as unknown as string;
}

/**
 * Format a parsed conversation as a simple readable text
 */
export function formatConversationAsText(conversation: ParsedConversation): string {
    const lines: string[] = [];
    
    lines.push(`# Chat with ${conversation.responderName}`);
    lines.push('');

    for (const turn of conversation.turns) {
        if (turn.role === 'user') {
            lines.push(`## User`);
            lines.push(turn.content);
            lines.push('');
        } else {
            lines.push(`## ${conversation.responderName}`);
            lines.push(turn.content);
            lines.push('');
        }
    }

    return lines.join('\n');
}

/**
 * Parse chat export and return formatted text suitable for analysis
 */
export function parseChatExportToText(rawContent: string): string {
    const conversation = parseChatExport(rawContent);
    return formatConversationAsText(conversation);
}
