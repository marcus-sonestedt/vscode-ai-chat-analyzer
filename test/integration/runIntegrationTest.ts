import * as path from 'path';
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

        // Download VS Code, unzip it and run the integration test
        await runTests({
            extensionDevelopmentPath,
            extensionTestsPath,
            launchArgs: ['--disable-extensions'] // Run without other extensions for cleaner test environment
        });

        console.log('Integration tests completed successfully');
    } catch (err) {
        console.error('Failed to run integration tests:', err);
        process.exit(1);
    }
}

main();
