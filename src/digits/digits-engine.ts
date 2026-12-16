/**
 * Digits strategy engine.
 *
 * Analyses the last N tick digits and decides whether a digit over/under
 * contract qualifies. A contract qualifies when every digit on the losing side
 * of the barrier has a frequency below the configured threshold; the entry
 * digit is the most frequent digit inside that losing side (the highest digit
 * wins a tie, so "Over 1" enters on 1 rather than 0).
 */

export type TDigitsBarrier = 'over1' | 'over2' | 'under7' | 'under8';

export type TDigitsBarrierConfig = {
    label: string;
    direction: 'over' | 'under';
    /** Digits that make the contract lose. */
    losing: number[];
};

export const DIGITS_BARRIERS: Record<TDigitsBarrier, TDigitsBarrierConfig> = {
    over1: { label: 'Over 1', direction: 'over', losing: [0, 1] },
    over2: { label: 'Over 2', direction: 'over', losing: [0, 1, 2] },
    under7: { label: 'Under 7', direction: 'under', losing: [7, 8, 9] },
    under8: { label: 'Under 8', direction: 'under', losing: [8, 9] },
};

export const DIGITS_BARRIER_TYPES = Object.keys(DIGITS_BARRIERS) as TDigitsBarrier[];

export const DEFAULT_DIGITS_THRESHOLD = 10.3;
export const DEFAULT_DIGITS_WINDOW = 1000;

export type TDigitsAnalysis = {
    barrier: TDigitsBarrier;
    ready: boolean;
    entry: number;
    threshold: number;
    total: number;
    percentages: number[];
    message: string;
};

export type TDigitsAnalysisInput = {
    barrier?: unknown;
    threshold?: unknown;
    window?: unknown;
    digits?: unknown;
};

const clampThreshold = (value: unknown) => {
    const threshold = Number(value);
    if (!Number.isFinite(threshold) || threshold <= 0) return DEFAULT_DIGITS_THRESHOLD;
    return Math.min(threshold, 100);
};

const clampWindow = (value: unknown) => {
    const window = Number(value);
    if (!Number.isFinite(window) || window <= 0) return DEFAULT_DIGITS_WINDOW;
    return Math.min(Math.floor(window), DEFAULT_DIGITS_WINDOW);
};

const normalizeBarrier = (value: unknown): TDigitsBarrier =>
    DIGITS_BARRIER_TYPES.includes(value as TDigitsBarrier) ? (value as TDigitsBarrier) : 'over1';

const normalizeDigits = (value: unknown): number[] => {
    if (!Array.isArray(value)) return [];
    return value
        .map(digit => Number(digit))
        .filter(digit => Number.isInteger(digit) && digit >= 0 && digit <= 9);
};

export const analyzeDigits = (input: TDigitsAnalysisInput = {}): TDigitsAnalysis => {
    const barrier = normalizeBarrier(input.barrier);
    const config = DIGITS_BARRIERS[barrier];
    const threshold = clampThreshold(input.threshold);
    const window = clampWindow(input.window);
    const digits = normalizeDigits(input.digits).slice(-window);

    const counts = Array.from({ length: 10 }, () => 0);
    digits.forEach(digit => {
        counts[digit] += 1;
    });

    const total = digits.length;
    const percentages = counts.map(count => (total ? (count / total) * 100 : 0));

    let entry = config.losing[0];
    let ready = total > 0;

    config.losing.forEach(digit => {
        // The entry is the losing-side digit with the highest frequency; on equal
        // frequencies the higher digit wins ("the highest digit with the highest
        // percentage" of the losing side).
        if (
            percentages[digit] > percentages[entry] ||
            (percentages[digit] === percentages[entry] && digit > entry)
        ) {
            entry = digit;
        }
        if (percentages[digit] >= threshold) ready = false;
    });

    const detail = config.losing.map(digit => `${digit}: ${percentages[digit].toFixed(1)}%`).join(', ');
    const verdict = ready ? `entry on ${entry}` : 'waiting';
    const message = `Digits ${config.label} · ${total} ticks · ${detail} → ${verdict}`;

    return { barrier, ready, entry, threshold, total, percentages, message };
};

let current_analysis: TDigitsAnalysis | null = null;

export const setDigitsAnalysis = (analysis: TDigitsAnalysis): TDigitsAnalysis => {
    current_analysis = analysis;
    return analysis;
};

export const getDigitsAnalysis = (): TDigitsAnalysis | null => current_analysis;

export const isDigitsEntryReady = (): boolean => !!current_analysis?.ready;

export const getDigitsEntry = (): number => current_analysis?.entry ?? 0;

export const resetDigitsState = (): void => {
    current_analysis = null;
};
