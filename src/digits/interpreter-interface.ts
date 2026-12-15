import {
    analyzeDigits,
    getDigitsAnalysis,
    getDigitsEntry,
    isDigitsEntryReady,
    resetDigitsState,
    setDigitsAnalysis,
} from './digits-engine';

/**
 * The synchronous API handed to generated Blockly code inside the
 * js-interpreter. Only primitives/plain objects are exchanged so no pseudo
 * conversion is needed beyond the interpreter bridge.
 */
export const createDigitsInterface = () => ({
    analyze: (options: unknown): string => {
        const analysis = analyzeDigits((options ?? {}) as Record<string, unknown>);
        setDigitsAnalysis(analysis);
        // Native functions return values straight into the interpreter, so only
        // primitives cross the boundary: the journal message plus ready()/entry().
        return analysis.message;
    },
    ready: (): boolean => isDigitsEntryReady(),
    entry: (): number => getDigitsEntry(),
    state: (): string => getDigitsAnalysis()?.message ?? '',
    reset: (): boolean => {
        resetDigitsState();
        return true;
    },
});
