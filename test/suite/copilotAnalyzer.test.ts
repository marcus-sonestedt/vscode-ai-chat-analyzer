import { CopilotSuggestionAnalyzer } from '../../src/analyzers/copilotAnalyzer';
import { expect } from 'chai';

/**
 * Note: These tests require sinon mocking library.
 * Run 'npm install' to install dependencies before running full tests.
 */
describe('CopilotSuggestionAnalyzer', () => {
    let analyzer: CopilotSuggestionAnalyzer;

    beforeEach(() => {
        analyzer = new CopilotSuggestionAnalyzer();
    });

    it('should be instantiable', () => {
        expect(analyzer).to.not.be.undefined;
    });

    it('should have analyzeSuggestions method', () => {
        expect(analyzer.analyzeSuggestions).to.be.a('function');
    });

    // TODO: Add mocked tests after running 'npm install' to install sinon
    it.skip('should generate suggestions using Copilot model (requires sinon)', () => {});
    it.skip('should throw error when no Copilot models available (requires sinon)', () => {});
});
