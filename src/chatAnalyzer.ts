export class ChatAnalyzer {
    private responses: string[];
    private expectedResponses: string[];

    constructor(responses: string[], expectedResponses: string[]) {
        this.responses = responses;
        this.expectedResponses = expectedResponses;
    }

    analyzeResponses(): { accuracy: number; report: string } {
        let correctCount = 0;

        this.responses.forEach((response, index) => {
            if (response === this.expectedResponses[index]) {
                correctCount++;
            }
        });

        const accuracy = (correctCount / this.responses.length) * 100;
        const report = this.generateReport(correctCount, this.responses.length);

        return { accuracy, report };
    }

    private generateReport(correctCount: number, totalCount: number): string {
        return `Analysis Report:\nCorrect Responses: ${correctCount}\nTotal Responses: ${totalCount}\nAccuracy: ${((correctCount / totalCount) * 100).toFixed(2)}%`;
    }
}