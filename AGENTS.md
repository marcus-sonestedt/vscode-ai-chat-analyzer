# AGENTS.md - AI Agent Guidance for VS Code AI Chat Analyzer

## Overview
This file provides guidance and context to AI coding agents working on the **vscode-ai-chat-analyzer** extension. The extension analyzes AI chat responses and suggests updates to AGENTS.md files based on accuracy metrics.

## Project Purpose
The VS Code AI Chat Analyzer is a Visual Studio Code extension designed to:
- Analyze AI chat responses for accuracy after completion
- Parse and understand AGENTS.md files in workspace folders
- Generate suggestions for improving AGENTS.md content
- Update AGENTS.md files based on analysis results
- Help maintain high-quality AI agent documentation

## Architecture

### Core Components

#### 1. ChatAnalyzer (`src/chatAnalyzer.ts`)
**Purpose**: Analyzes chat responses and calculates accuracy metrics

**Key Functionality**:
- Accepts an array of responses with accuracy scores (0-1 scale)
- Calculates total responses, accurate responses (≥0.8), and accuracy rate
- Identifies low-accuracy responses (<0.5) for special attention
- Returns comprehensive analysis report

**Usage Patterns**:
```typescript
const analyzer = new ChatAnalyzer();
const report = analyzer.analyzeResponses([
    { text: "response content", accuracy: 0.9 }
]);
```

#### 2. AgentsMdParser (`src/agentsMdParser.ts`)
**Purpose**: Parses AGENTS.md files to extract agent information

**Key Functionality**:
- Reads AGENTS.md file from filesystem
- Parses markdown structure (headers as agent names)
- Extracts agent responses/guidance from content
- Provides structured access to agents data

**Data Structure**:
```typescript
interface Agent {
    name: string;
    responses: string[];
}
```

#### 3. AgentsMdUpdater (`src/agentsMdUpdater.ts`)
**Purpose**: Updates AGENTS.md files with new suggestions

**Note**: This component is referenced but implementation details should be verified in the source file.

#### 4. SuggestionProvider (`src/suggestionProvider.ts`)
**Purpose**: Generates improvement suggestions based on analysis

**Note**: This component coordinates between ChatAnalyzer, AgentsMdParser, and AgentsMdUpdater to provide actionable suggestions.

#### 5. Extension Entry Point (`src/extension.ts`)
**Purpose**: Registers VS Code commands and initializes the extension

**Chat Feedback Integration**:
- Automatically captures chat responses using `vscode.chat.registerChatResultProvider`
- Listens to upvote/downvote feedback via `vscode.chat.registerChatFeedbackHandler`
- Converts feedback to accuracy scores (Upvote = 0.9, Downvote = 0.3)
- Triggers automatic analysis on feedback events
- Updates AGENTS.md based on user feedback

**Manual Command**: `vscode-ai-chat-analyzer.analyzeChat`
- Alternative manual input method for testing
- Prompts user for chat response text
- Allows selection of accuracy level
- Useful for testing without chat interaction

## Type Definitions

### ChatResponse
```typescript
interface ChatResponse {
    id: string;
    content: string;
    accuracy: number; // 0-1 scale
}
```

### AgentInfo
```typescript
interface AgentInfo {
    name: string;
    expectedResponses: string[];
    lastUpdated: Date;
}
```

### AnalysisReport
```typescript
interface AnalysisReport {
    agent: AgentInfo;
    responses: ChatResponse[];
    suggestions: string[];
}
```

## Development Guidelines

### When Working on This Extension

1. **Understanding Accuracy Thresholds**:
   - High accuracy: ≥0.8
   - Medium accuracy: 0.5-0.8
   - Low accuracy: <0.5

2. **AGENTS.md File Structure**:
   - Headers (`#`) denote agent names
   - Content under headers represents agent guidance
   - Parser extracts structure for programmatic access

3. **Error Handling**:
   - Always check for workspace folder existence
   - Handle missing AGENTS.md gracefully
   - Provide clear error messages to users

4. **Testing**:
   - Test suite located in `test/suite/`
   - Run tests with `npm test`
   - Coverage includes:
     - ChatAnalyzer accuracy calculations
     - Extension activation and registration
     - Chat participant registration
     - Feedback-to-accuracy conversion logic (upvote/downvote)
     - Command registration verification

### Common Tasks

#### Adding New Analysis Metrics
1. Update `ChatAnalyzer.analyzeResponses()` return type
2. Add new calculation logic
3. Update tests in `test/suite/chatAnalyzer.test.ts`
4. Consider UI presentation in extension.ts

#### Modifying AGENTS.md Format
1. Update `AgentsMdParser.parseAgents()` parsing logic
2. Update `Agent` interface if structure changes
3. Update `AgentsMdUpdater` to match new format
4. Add tests for new format parsing

#### Adding New Commands
1. Register in `package.json` under `contributes.commands`
2. Add to `activationEvents` if needed
3. Implement command handler in `extension.ts`
4. Add corresponding tests

## Dependencies

### Runtime Dependencies
- VS Code Extension API (^1.60.0)

### Development Dependencies
- TypeScript (^4.4.3)
- Mocha (^11.7.5) - Test framework
- Chai (^4.3.4) - Assertion library
- @vscode/test-electron (^2.1.0) - VS Code testing utilities

## Build & Test Commands

```bash
# Compile TypeScript
npm run compile

# Watch mode for development
npm run watch

# Run tests
npm test

# Package extension (requires @vscode/vsce)
vsce package
```

## Known Limitations & Future Improvements

### Current Limitations
1. Feedback-based accuracy scoring (binary: upvote vs downvote)
2. Basic AGENTS.md parsing (header-based only)
3. Limited feedback data (only captures final vote, not intermediate states)
4. No historical trend analysis across multiple sessions

### Suggested Improvements
1. **Granular Feedback**: Support more nuanced feedback beyond binary upvote/downvote
2. **Advanced Parsing**: Support more complex AGENTS.md formats (lists, code blocks, etc.)
3. **Context Capture**: Include chat context (prompt, conversation history) in analysis
4. **Historical Tracking**: Store analysis history and identify patterns over time
5. **Multi-file Support**: Handle multiple AGENTS.md files in monorepos
6. **UI Enhancements**: Add webview for rich analysis visualization and feedback history
7. **Smart Suggestions**: Use AI to generate specific improvement recommendations
8. **A/B Testing**: Compare different agent response strategies based on feedback

## File Structure Quick Reference

```
vscode-ai-chat-analyzer/
├── src/
│   ├── extension.ts           # Main entry point
│   ├── chatAnalyzer.ts        # Response analysis logic
│   ├── agentsMdParser.ts      # AGENTS.md file parser
│   ├── agentsMdUpdater.ts     # AGENTS.md file updater
│   ├── suggestionProvider.ts  # Suggestion generation
│   └── types/
│       └── index.ts           # TypeScript type definitions
├── test/
│   ├── runTest.ts            # Test runner setup
│   └── suite/
│       ├── index.ts          # Test suite configuration
│       ├── chatAnalyzer.test.ts    # ChatAnalyzer tests
│       └── extension.test.ts       # Extension tests
├── package.json              # Extension manifest
├── tsconfig.json            # TypeScript configuration
└── README.md                # User documentation
```

## Questions to Consider

When working on this extension, consider these questions:

1. **What accuracy threshold should trigger AGENTS.md updates?**
   - Current: Low accuracy is <0.5
   - Should this be configurable?

2. **How should the extension integrate with VS Code's native chat?**
   - Currently uses input box - should integrate with chat participant API?

3. **What metadata should AGENTS.md track?**
   - Timestamps, version history, accuracy trends?

4. **Should the extension support multiple AI models/providers?**
   - Different models may need different guidance

5. **How to handle conflicts when updating AGENTS.md?**
   - Manual review, auto-merge, or version control integration?

## Contact & Contribution

- Publisher: Keep-Social-Dev
- Repository: vscode-ai-chat-analyzer
- License: MIT

When contributing, ensure:
- Tests pass (`npm test`)
- Code compiles without errors (`npm run compile`)
- Documentation is updated
- AGENTS.md reflects any new patterns or components

