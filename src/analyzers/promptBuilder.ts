import { ChatResponse, getFeedbackType } from '../types';

export class PromptBuilder {
    private static readonly MAX_TOKENS = 4096;
    
    /**
     * Builds a prompt for single-response analysis based on user feedback
     */
    public static buildPrompt(
        chatResponse: ChatResponse,
        agentsData: any
    ): { systemPrompt: string; userPrompt: string } {
        
        const feedbackType = getFeedbackType(chatResponse.accuracy);
        const isHelpful = feedbackType === 'helpful';
        
        const systemPrompt = `You are an expert AI system analyzer that helps improve AI agent guidance documentation (AGENTS.md). 
Your task is to analyze a single chat response that received ${isHelpful ? 'POSITIVE' : 'NEGATIVE'} feedback and generate specific, actionable suggestions for improving the AGENTS.md file.

${isHelpful ? `For POSITIVE feedback (helpful responses):
- Identify what the AI did well that should be reinforced
- Suggest adding guidance that captures successful patterns
- Document effective approaches for future reference` : `For NEGATIVE feedback (unhelpful responses):
- Identify what went wrong or was missing
- Suggest guidance to prevent similar issues
- Recommend clarifications or additional context needed`}

Generate suggestions that:
1. Are specific and actionable (not vague recommendations)
2. Reference the actual response content
3. Can be directly appended to AGENTS.md
4. Help improve future AI responses

Examples of good suggestions:

Example 1 (Negative feedback - accuracy: 0.3):
Response failed to provide proper error handling guidance.
Suggestion: "Add guidance about try-catch best practices with TypeScript, including examples of proper error type narrowing and async error handling patterns."

Example 2 (Positive feedback - accuracy: 0.9):
Response correctly explained API rate limiting.
Suggestion: "Document the successful pattern: when explaining rate limiting, include specific HTTP status codes (429), retry-after headers, and exponential backoff examples."

Now analyze the provided response and generate specific, actionable suggestions.`;

        const agentSections = Object.keys(agentsData).map(key => {
            const agent = agentsData[key];
            const responses = agent.responses || [];
            return `### ${agent.name}\n${responses.join('\n').substring(0, 200)}${responses.join('\n').length > 200 ? '...' : ''}`;
        }).join('\n\n');

        const content = chatResponse.content || '';
        const truncatedContent = content.length > 500 
            ? content.substring(0, 500) + '...' 
            : content;

        const userPrompt = `User Feedback: ${isHelpful ? 'HELPFUL (upvote)' : 'UNHELPFUL (downvote)'}
Accuracy Score: ${chatResponse.accuracy}

Chat Response:
"${truncatedContent}"

Current AGENTS.md structure:
${agentSections || 'No existing agent sections found.'}

Based on this ${isHelpful ? 'successful' : 'unsuccessful'} response, generate 2-4 specific suggestions for ${isHelpful ? 'reinforcing what worked well' : 'improving future responses'} in the AGENTS.md file.

Each suggestion should:
- Be a complete, self-contained piece of guidance
- Reference the specific issue or success from the response
- Be ready to append directly to AGENTS.md

Return only the suggestions, one per line, without numbering or bullet points.`;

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
