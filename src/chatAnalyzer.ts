interface Response {
    text: string;
    accuracy: number;
}

export class ChatAnalyzer {
    constructor() {}

    analyzeResponses(responses: Response[]): { 
        totalResponses: number; 
        accurateResponses: number; 
        accuracyRate: number;
        lowAccuracyResponses?: Response[];
    } {
        const totalResponses = responses.length;
        
        if (totalResponses === 0) {
            return {
                totalResponses: 0,
                accurateResponses: 0,
                accuracyRate: 0
            };
        }

        const accurateResponses = responses.filter(r => r.accuracy >= 0.8).length;
        const accuracyRate = Math.round((accurateResponses / totalResponses) * 100) / 100;
        const lowAccuracyResponses = responses.filter(r => r.accuracy < 0.5);

        const result: any = {
            totalResponses,
            accurateResponses,
            accuracyRate
        };

        if (lowAccuracyResponses.length > 0) {
            result.lowAccuracyResponses = lowAccuracyResponses;
        }

        return result;
    }
}