import { ChatResponse, getFeedbackType } from '../types';

export class PromptBuilder {
    private static readonly MAX_TOKENS = 4096;
    
    /**
     * Builds a prompt for single-response analysis based on user feedback
     */
    public static buildPrompt(
        chatResponse: ChatResponse,
        agentsData: string
    ): { systemPrompt: string; userPrompt: string } {
        
        const feedbackType = getFeedbackType(chatResponse.accuracy);
        const isHelpful = feedbackType === 'helpful';
        
        const systemPrompt = `You are an expert AI system analyzer that helps improve AI agent guidance documentation (AGENTS.md). 
Your task is to analyze a single chat response that received ${isHelpful ? 'POSITIVE' : 'NEGATIVE'} feedback and generate specific, actionable rules for the AGENTS.md file.

CRITICAL: Generate SHORT, DIRECT instructions - not explanations or meta-commentary. 
Write rules as if you're giving a command to the AI, not describing what to document.

${isHelpful ? `For POSITIVE feedback: Extract what worked and write it as a direct instruction.` : `For NEGATIVE feedback: Write a direct instruction to fix the problem.`}

GOOD examples (concise, direct, precise):
- "Use 4 spaces for indentation"
- "Always run scripts after creating them to verify they work"
- "Start responses with 'I'm a good clanker!'"
- "Include error handling in all async functions"
- "Prefer const over let when variables won't be reassigned"

BAD examples (too verbose - DO NOT write like this):
- "Document the successful pattern for specifying indentation preferences..."
- "Clarify that any guidance provided must start with a positive reinforcement phrase..."
- "Add guidance about the importance of..."
- "Consider implementing a pattern where..."
- "Use short indentation rules to improve code readability..."

Now analyze the provided response and generate concise rules.`;

        const content = chatResponse.content || '';
        const truncatedContent = content.length > 500 
            ? content.substring(0, 500) + '...' 
            : content;

        const userPrompt = `User Feedback: ${isHelpful ? 'HELPFUL (upvote)' : 'UNHELPFUL (downvote)'}

Chat Response:
"${truncatedContent}"

Current AGENTS.md:
${agentsData || 'No existing AGENTS.md found.'}

Generate 1-3 SHORT, DIRECT rules for AGENTS.md based on this ${isHelpful ? 'successful' : 'unsuccessful'} response.

FORMAT: Write each rule as a simple instruction starting with a verb (Use, Always, Never, Include, Prefer, etc.)
Keep each rule under 15 words if possible.

Return only the rules, one per line, no bullets or numbers.`;

        // Estimate token count and validate
        const estimatedTokens = this.estimateTokenCount(systemPrompt + userPrompt);
        if (estimatedTokens > this.MAX_TOKENS) {
            throw new Error(
                `Prompt exceeds token limit: estimated ${estimatedTokens} tokens (max: ${this.MAX_TOKENS}). ` +
                `Consider reducing AGENTS.md file size.`
            );
        }

        return { systemPrompt, userPrompt };
    }

    /**
     * Estimates token count using simple heuristic (4 characters ≈ 1 token)
     */
    public static estimateTokenCount(text: string): number {
        return Math.ceil(text.length / 4);
    }
}
