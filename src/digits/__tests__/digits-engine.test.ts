import {
    analyzeDigits,
    getDigitsAnalysis,
    getDigitsEntry,
    isDigitsEntryReady,
    resetDigitsState,
    setDigitsAnalysis,
} from '../digits-engine';

const digitsWith = (counts: Record<number, number>) => {
    const digits: number[] = [];
    Object.entries(counts).forEach(([digit, count]) => {
        for (let i = 0; i < count; i += 1) digits.push(Number(digit));
    });
    return digits;
};

describe('Digits engine', () => {
    beforeEach(() => {
        resetDigitsState();
    });

    it('marks Over 1 ready when both losing digits stay below the threshold', () => {
        // 1000 ticks: 0 → 90 (9.0%), 1 → 95 (9.5%), remaining digits split the rest.
        const digits = digitsWith({ 0: 90, 1: 95, 2: 110, 3: 105, 4: 100, 5: 100, 6: 100, 7: 100, 8: 100, 9: 100 });

        const analysis = analyzeDigits({ barrier: 'over1', threshold: 10.3, window: 1000, digits });

        expect(analysis.ready).toBe(true);
        expect(analysis.entry).toBe(1);
        expect(analysis.total).toBe(1000);
        expect(analysis.message).toContain('Over 1');
        expect(analysis.message).toContain('entry on 1');
    });

    it('blocks Over 2 when any losing digit reaches the threshold', () => {
        const digits = digitsWith({ 0: 90, 1: 95, 2: 110, 3: 100, 4: 100, 5: 100, 6: 100, 7: 100, 8: 100, 9: 105 });

        const analysis = analyzeDigits({ barrier: 'over2', threshold: 10.3, window: 1000, digits });

        expect(analysis.ready).toBe(false);
        expect(analysis.entry).toBe(2);
        expect(analysis.message).toContain('waiting');
    });

    it('picks the highest losing digit for Under 7', () => {
        const digits = digitsWith({ 0: 100, 1: 100, 2: 100, 3: 100, 4: 100, 5: 100, 6: 100, 7: 90, 8: 100, 9: 110 });

        const analysis = analyzeDigits({ barrier: 'under7', threshold: 10.3, window: 1000, digits });

        expect(analysis.ready).toBe(false);
        expect(analysis.entry).toBe(9);
    });

    it('shares the latest analysis with the entry helpers', () => {
        const digits = digitsWith({ 0: 80, 1: 80, 2: 100, 3: 100, 4: 100, 5: 100, 6: 100, 7: 150, 8: 100, 9: 90 });
        const analysis = analyzeDigits({ barrier: 'under8', threshold: 10.3, window: 1000, digits });

        // Mirror what the interpreter interface does after analysing.
        setDigitsAnalysis(analysis);

        expect(getDigitsAnalysis()).toEqual(analysis);
        expect(isDigitsEntryReady()).toBe(true);
        expect(getDigitsEntry()).toBe(8);
    });
});
