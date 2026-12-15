import {
    analyzeDigits,
    getDigitsAnalysis,
    getDigitsEntry,
    isDigitsEntryReady,
    resetDigitsState,
    setDigitsAnalysis,
} from './digits-engine';
import {
    applyDigitsResult,
    getDigitsMoney,
    getDigitsPrediction,
    getDigitsStake,
    getDigitsTotalProfit,
    isDigitsStopped,
    resetDigitsMoney,
    setDigitsMoneySettings,
} from './money-management';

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

    // Money management: the settings blocks feed these setters, the trade
    // options read current_stake()/current_prediction(), and the restart rules
    // call result() once per settled contract.
    stake: (value: unknown): number => setDigitsMoneySettings({ stake: Number(value) }).current_stake,
    reset_stake: (value: unknown): number => setDigitsMoneySettings({ reset_stake: Number(value) }).current_stake,
    prediction_before_loss: (value: unknown): number =>
        setDigitsMoneySettings({ prediction_before_loss: Number(value) }).current_prediction,
    prediction_after_loss: (value: unknown): number =>
        setDigitsMoneySettings({ prediction_after_loss: Number(value) }).current_prediction,
    take_profit: (value: unknown): number => setDigitsMoneySettings({ take_profit: Number(value) }).settings.take_profit,
    martingale: (value: unknown): number => setDigitsMoneySettings({ martingale: Number(value) }).settings.martingale,
    current_stake: (): number => getDigitsStake(),
    current_prediction: (): number => getDigitsPrediction(),
    result: (profit: unknown, is_virtual?: unknown): string => applyDigitsResult(profit, is_virtual),
    total_profit: (): number => getDigitsTotalProfit(),
    stopped: (): boolean => isDigitsStopped(),
    settings: (): string => JSON.stringify(getDigitsMoney().settings),
    reset_money: (): boolean => resetDigitsMoney(),
});
