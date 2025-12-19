# vscode-ai-chat-analyzer

## Overview
The `vscode-ai-chat-analyzer` is a Visual Studio Code extension designed to analyze AI chat responses after completion and suggest updates to the `AGENTS.md` file based on the accuracy of the responses. This tool aims to enhance the quality of AI interactions by providing actionable insights for improving agent responses.

## Features
- **Interactive Chat Participant**: Use `@agentsfeedback` in VS Code chat to provide natural language feedback
- **Slash Commands**: Quick actions with `/learn`, `/stop`, `/remember`, and `/show` commands
- **Conversation History**: Automatically includes previous turns from the conversation for context
- **Reference Support**: Include `#selection`, `#file`, and `#editor` references in your feedback
- **Intelligent Analysis**: Uses LLM-powered analyzers to generate actionable suggestions for improving AGENTS.md
- **Multiple Analyzer Options**:
  - **GitHub Copilot** (default): Uses VS Code's integrated Copilot models (gpt-4o-mini by default)
  - **LM Studio**: Uses local models for privacy-focused analysis
- **Feedback Integration**: Automatically captures upvote/downvote feedback from chat responses
- **Configurable**: Switch analyzers and models on-the-fly without reloading
- **Few-Shot Prompting**: Uses static examples to guide LLM suggestions
- **Token Limit Protection**: Validates prompts don't exceed model context windows

## Installation
1. Clone the repository:
   ```
   git clone https://github.com/Keep-Social-Dev/GP-Feed-Service-Post.git
   ```
2. Navigate to the project directory:
   ```
   cd vscode-ai-chat-analyzer
   ```
3. Install the dependencies:
   ```
   npm install
   ```

## Usage

### Interactive Chat Participant

The primary way to use this extension is through the `@agentsfeedback` chat participant in VS Code's chat panel:

```
@agentsfeedback always create unit tests when adding new functions
@agentsfeedback stop hallucinating JavaScript syntax in Go files
@agentsfeedback remember to use dependency injection in this project
```

### Slash Commands

| Command | Usage | Purpose |
|---------|-------|--------|
| `/learn` | `@agentsfeedback /learn always create tests` | Reinforce positive patterns |
| `/stop` | `@agentsfeedback /stop suggesting JS in Go` | Correct bad behaviors |
| `/remember` | `@agentsfeedback /remember use pytest not unittest` | Add project-specific rules |
| `/show` | `@agentsfeedback /show` | View current AGENTS.md content |

### Context and References

You can include additional context using VS Code's reference syntax:
- `#selection` - Include currently selected code
- `#file:path/to/file.ts` - Reference a specific file
- `#editor` - Include the current editor content

Example:
```
@agentsfeedback /stop #selection This pattern causes memory leaks, always use cleanup functions
```

### Conversation History

The chat participant automatically includes previous turns from the same `@agentsfeedback` conversation, allowing for follow-up refinements:

```
@agentsfeedback always validate input parameters
@agentsfeedback also add specific validation for email formats
```

### Installation

1. Open Visual Studio Code
2. Go to Extensions view (`Ctrl+Shift+X`)
3. Search for `vscode-ai-chat-analyzer` and install it
4. The extension activates automatically and registers the `@agentsfeedback` chat participant

## Development

### Building and Testing Locally

Before the extension is published to the VS Code Marketplace, you can build and test it locally:

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Compile the TypeScript code:**
   ```bash
   npm run compile
   ```

3. **Run the extension in development mode:**
   - Open this project in VS Code
   - Press `F5` (or Run > Start Debugging)
   - This will open a new "Extension Development Host" window with your extension loaded
   - In the new window, you can test your extension commands via the Command Palette (`Ctrl+Shift+P`)

4. **Run tests:**
   ```bash
   # Unit tests (with mocks)
   npm test
   
   # Integration tests (requires Copilot/LM Studio)
   npm run test:integration
   ```

5. **Watch mode for development:**
   ```bash
   npm run watch
   ```
   This will automatically recompile your code when you make changes.

## Configuration

Configure the analyzer in VS Code settings:

```json
{
  "aiChatAnalyzer.analyzer": "copilot",  // or "lmstudio"
  "aiChatAnalyzer.copilotModel": "gpt-5-mini",  // Model family for Copilot
  "aiChatAnalyzer.lmStudioEndpoint": "http://localhost:1234",
  "aiChatAnalyzer.lmStudioModel": ""  // Optional: specific model name, otherwise currently loaded. Suggestion is ibm/granite-4-h-tiny
}
```

### Analyzer Options

**GitHub Copilot** (Recommended):
- Uses VS Code's integrated Language Model API
- Requires GitHub Copilot subscription
- Default model: `gpt-4o-mini`
- Fresh inference on each request (no caching)

**LM Studio** (Privacy-focused):
- Uses local models running in LM Studio
- No external API calls or data sharing
- Requires LM Studio running with server mode enabled (found in the "Developer" tab in LM Studio's sidebar)
- No caching (fresh inference each time)
- Configure endpoint and model in settings

### Installing as VSIX (Optional)

To install the extension locally without publishing to the marketplace:

1. **Install vsce (VS Code Extension Manager):**
   ```bash
   npm install -g @vscode/vsce
   ```

2. **Package the extension:**
   ```bash
   vsce package
   ```
   This creates a `.vsix` file in your project directory.

3. **Install the VSIX file:**
   - In VS Code, go to Extensions view (`Ctrl+Shift+X`)
   - Click the `...` menu at the top
   - Select "Install from VSIX..."
   - Choose the generated `.vsix` file

### Contributing
To contribute to the development of this extension:
- Clone the repository and set up your development environment as described above.
- Make your changes and ensure to run the tests located in the `test` directory.
- Submit a pull request with a clear description of your changes.

## License
This project is licensed under the MIT License. See the LICENSE file for details.

## Acknowledgments
- Thanks to the contributors and the open-source community for their support and resources.