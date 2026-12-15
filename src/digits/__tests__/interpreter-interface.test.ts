import { createDigitsInterface } from '../interpreter-interface';
import { resetDigitsState } from '../digits-engine';

const digitsWith = (counts: Record<number, number>) => {
    const digits: number[] = [];
    Object.entries(counts).forEach(([digit, count]) => {
        for (let i = 0; i < count; i += 1) digits.push(Number(digit));
    });
    return digits;
};

describe('Digits interpreter interface', () => {
    beforeEach(() => {
        resetDigitsState();
    });

    it('returns a primitive journal message and shares the entry state', () => {
        const digits = digitsWith({ 0: 90, 1: 95, 2: 110, 3: 105, 4: 100, 5: 100, 6: 100, 7: 100, 8: 100, 9: 100 });
        const api = createDigitsInterface();

        const message = api.analyze({ barrier: 'over1', threshold: 10.3, window: 1000, digits });

        expect(typeof message).toBe('string');
        expect(message).toContain('Over 1');
        expect(api.ready()).toBe(true);
        expect(api.entry()).toBe(1);
    });

    it('resets the shared state', () => {
        const api = createDigitsInterface();
        api.analyze({ barrier: 'over2', threshold: 10.3, window: 1000, digits: digitsWith({ 2: 50, 0: 1, 1: 1 }) });

        expect(api.ready()).toBe(false);

        api.reset();

        expect(api.ready()).toBe(false);
        expect(api.state()).toBe('');
    });
});
