import * as path from 'path';
import * as os from 'os';
import { runTests } from '@vscode/test-electron';

async function main() {
    try {
        // The folder containing the Extension Manifest package.json
        const extensionDevelopmentPath = path.resolve(__dirname, '../../');

        // The path to the integration test runner script
        const extensionTestsPath = path.resolve(__dirname, './index');

        console.log('Running integration tests...');
        console.log('Extension path:', extensionDevelopmentPath);
        console.log('Test path:', extensionTestsPath);

        // Try to use user's extensions directory to get Copilot
        const userExtensionsDir = path.join(os.homedir(), '.vscode', 'extensions');
        console.log('User extensions directory:', userExtensionsDir);

        // Download VS Code, unzip it and run the integration test
        await runTests({
            extensionDevelopmentPath,
            extensionTestsPath,
            launchArgs: [
                // Use user's extensions directory to get access to installed extensions like Copilot
                `--extensions-dir=${userExtensionsDir}`
            ]
        });

        console.log('Integration tests completed successfully');
    } catch (err) {
        console.error('Failed to run integration tests:', err);
        process.exit(1);
    }
}

main();
