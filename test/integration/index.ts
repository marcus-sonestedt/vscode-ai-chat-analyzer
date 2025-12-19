import * as path from 'path';
import Mocha = require('mocha');
import { glob } from 'glob';

export async function run(): Promise<void> {
    // Read grep pattern from environment variable
    const grepPattern = process.env.MOCHA_GREP;
    
    console.log('[Test Runner] Grep pattern:', grepPattern);
    
    // Create the mocha test
    const mocha = new Mocha({
        ui: 'bdd',
        color: true,
        timeout: 60000, // Longer timeout for integration tests
        grep: grepPattern // Apply grep filter if provided
    });

    const testsRoot = path.resolve(__dirname);

    return new Promise((resolve, reject) => {
        glob('**/**.integration.test.js', { cwd: testsRoot }).then((files) => {
            console.log('[Test Runner] Found test files:', files);
            // Add files to the test suite
            files.forEach(f => mocha.addFile(path.resolve(testsRoot, f)));

            try {
                // Run the mocha test
                mocha.run((failures: number) => {
                    if (failures > 0) {
                        reject(new Error(`${failures} tests failed.`));
                    } else {
                        resolve();
                    }
                });
            } catch (err) {
                console.error(err);
                reject(err);
            }
        }).catch(err => {
            return reject(err);
        });
    });
}
