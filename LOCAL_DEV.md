# Local Development Configuration

This file is ignored by git (see `.gitignore`).

## LM Studio Setup

To run integration tests with LM Studio:

1. **Open LM Studio**
2. **Load a model** (any chat model will work)
3. **Enable the Local Server**:
   - Go to the "Developer" tab (in the left sidebar)
   - Click "Start Server"
   - Note the port number (usually 1234, but can be different)
   - The server should show as "Running on http://localhost:[PORT]"

4. **Configure the extension**:
   - The endpoint is configured in `.vscode/settings.json` (not committed to repo)
   - Default is `http://localhost:1234`
   - Update `aiChatAnalyzer.lmStudioEndpoint` if your port is different

## Current Configuration

See `.vscode/settings.json` for your local configuration.

Current endpoint: http://localhost:41343

**Note**: Port 41343 appears to be LM Studio's UI port, not the API server port.
You need to enable the "Local Server" in LM Studio's "Developer" tab to get the API endpoint
(which typically runs on port 1234).

## Running Integration Tests

```bash
# Run all integration tests
npm run test:integration

# Run only LM Studio tests
npm run test:integration -- --grep "LMStudioSuggestionAnalyzer"
```

## Verifying LM Studio Server

Test if the server is accessible:

```bash
curl http://localhost:1234/v1/models
```

If working, you should see a JSON response with available models.
