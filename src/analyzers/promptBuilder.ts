import { ChatResponse } from '../types';

export class PromptBuilder {
    private static readonly MAX_TOKENS = 4096;
    
    /**
     * Builds a prompt with static few-shot examples for LLM-based suggestion generation
     */
    public static buildPrompt(
        analysisReport: { totalResponses: number; accurateResponses: number; accuracyRate: number; lowAccuracyResponses?: any[] },
        agentsData: any,
        chatResponses: ChatResponse[]
    ): { systemPrompt: string; userPrompt: string } {
        
        const systemPrompt = `You are an expert AI system analyzer that helps improve AI agent guidance documentation (AGENTS.md). 
Your task is to analyze chat response accuracy data and generate specific, actionable suggestions for improving the AGENTS.md file.

Generate suggestions that:
1. Identify which agent sections need improvement based on low-accuracy responses
2. Provide specific guidance on what should be added or clarified
3. Reference actual response content when suggesting improvements
4. Are concrete and actionable (not vague recommendations)

Examples of good suggestions:

Example 1:
Low-accuracy response about error handling (accuracy: 0.3) - The agent failed to provide proper try-catch guidance
Suggestion: "Add a section to the Error Handling Agent explaining try-catch best practices with TypeScript, including examples of proper error type narrowing and async error handling patterns."

Example 2:
Low-accuracy response about parsing nested JSON (accuracy: 0.2) - The agent provided incorrect parsing logic
Suggestion: "Update the Parser Agent section with examples of handling deeply nested objects, including recursive parsing patterns and type-safe approaches using TypeScript generics."

Example 3:
Multiple low-accuracy responses about API integration (accuracy: 0.4, 0.3) - The agent didn't explain rate limiting
Suggestion: "Enhance the API Integration Agent section with guidance on implementing rate limiting, exponential backoff, and proper error handling for HTTP 429 responses."

Now analyze the provided data and generate similar specific, actionable suggestions.`;

        const agentSections = Object.keys(agentsData).map(key => {
            const agent = agentsData[key];
            return `### ${agent.name}\n${agent.responses.join('\n').substring(0, 200)}...`;
        }).join('\n\n');

        const lowAccuracyDetails = (analysisReport.lowAccuracyResponses || [])
            .map((r, i) => `Response ${i + 1}: "${r.text.substring(0, 150)}..." (accuracy: ${r.accuracy})`)
            .join('\n');

        const userPrompt = `Analysis Report:
- Total responses analyzed: ${analysisReport.totalResponses}
- Accurate responses (≥0.8): ${analysisReport.accurateResponses}
- Overall accuracy rate: ${(analysisReport.accuracyRate * 100).toFixed(1)}%
- Low-accuracy responses (<0.5): ${analysisReport.lowAccuracyResponses?.length || 0}

Current AGENTS.md structure:
${agentSections}

Low-Accuracy Response Details:
${lowAccuracyDetails || 'None'}

Based on this analysis, generate 3-5 specific, actionable suggestions for improving the AGENTS.md file. Each suggestion should:
- Reference specific agent sections that need updates
- Explain what content should be added or clarified
- Be based on the actual low-accuracy responses
- Be concrete and implementable

Return only the suggestions, one per line, without numbering or bullet points.`;

        // Estimate token count and validate
        const estimatedTokens = this.estimateTokenCount(systemPrompt + userPrompt);
        if (estimatedTokens > this.MAX_TOKENS) {
            throw new Error(
                `Prompt exceeds token limit: estimated ${estimatedTokens} tokens (max: ${this.MAX_TOKENS}). ` +
                `Consider reducing AGENTS.md file size or number of responses.`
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
