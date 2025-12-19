import * as Mocha from 'mocha';
import * as path from 'path';
import { runTests } from 'vscode-test';

async function main() {
    try {
        // The path to the extension test script
        const extensionDevelopmentPath = path.resolve(__dirname, '../..');
        const extensionTestsPath = path.resolve(__dirname, './suite/index');

        // Run the tests
        await runTests({ extensionDevelopmentPath, extensionTestsPath });
    } catch (err) {
        console.error('Failed to run tests');
        process.exit(1);
    }
}

main();