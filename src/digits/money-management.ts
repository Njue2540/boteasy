/**
 * Digits money management.
 *
 * Holds the stake / prediction schedule that the Digits trade blocks read:
 * a win returns to the reset stake and the "before loss" prediction, a loss
 * multiplies the stake by the martingale factor and switches to the
 * "after loss" prediction. Virtual (hook) trades are journaled but never move
 * the stake or the profit total, so the recovery trade keeps its martingale
 * stake.
 */

export type TDigitsMoneySettings = {
    stake: number;
    reset_stake: number;
    prediction_before_loss: number;
    prediction_after_loss: number;
    take_profit: number;
    martingale: number;
};

export const DEFAULT_DIGITS_MONEY: TDigitsMoneySettings = {
    stake: 0.5,
    reset_stake: 0.5,
    prediction_before_loss: 1,
    prediction_after_loss: 3,
    take_profit: 0.5,
    martingale: 2,
};

type TDigitsMoneyState = {
    settings: TDigitsMoneySettings;
    current_stake: number;
    current_prediction: number;
    total_profit: number;
    stopped: boolean;
};

const round2 = (value: number) => Math.round(value * 100) / 100;

const toNumber = (value: unknown, fallback: number) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};

const clampDigit = (value: unknown, fallback: number) => Math.min(9, Math.max(0, Math.round(toNumber(value, fallback))));

const createState = (): TDigitsMoneyState => ({
    settings: { ...DEFAULT_DIGITS_MONEY },
    current_stake: DEFAULT_DIGITS_MONEY.stake,
    current_prediction: DEFAULT_DIGITS_MONEY.prediction_before_loss,
    total_profit: 0,
    stopped: false,
});

let state = createState();

/** Applies one settings block; every value is bounded to a usable range. */
export const setDigitsMoneySettings = (patch: Partial<TDigitsMoneySettings>): TDigitsMoneyState => {
    const next = { ...state.settings, ...patch };

    next.stake = Math.max(0, toNumber(next.stake, state.settings.stake));
    next.reset_stake = Math.max(0, toNumber(next.reset_stake, state.settings.reset_stake));
    next.prediction_before_loss = clampDigit(next.prediction_before_loss, state.settings.prediction_before_loss);
    next.prediction_after_loss = clampDigit(next.prediction_after_loss, state.settings.prediction_after_loss);
    next.take_profit = Math.max(0, toNumber(next.take_profit, state.settings.take_profit));
    next.martingale = Math.max(1, toNumber(next.martingale, state.settings.martingale));

    // The base stake block also arms the stake used by the first trade.
    if (patch.stake !== undefined) state.current_stake = next.stake;

    // The "before loss" prediction block arms the first trade's digit too, so a
    // bot trades its own barrier (Under 7, Under 8, Over 2) from the very first
    // contract instead of the generic default digit.
    if (patch.prediction_before_loss !== undefined) state.current_prediction = next.prediction_before_loss;

    state.settings = next;
    return { ...state, settings: { ...state.settings } };
};

export const getDigitsMoney = (): TDigitsMoneyState => ({ ...state, settings: { ...state.settings } });

export const getDigitsStake = (): number => state.current_stake;

export const getDigitsPrediction = (): number => state.current_prediction;

export const getDigitsTotalProfit = (): number => round2(state.total_profit);

export const isDigitsStopped = (): boolean => state.stopped;

const signed = (value: number) => `${value > 0 ? '+' : ''}${round2(value).toFixed(2)}`;

/**
 * The prediction always follows the latest settled result: a win arms the
 * "before loss" digit, a loss arms the "after loss" digit straight away.
 */
const applyPrediction = (won: boolean) => {
    state.current_prediction = won ? state.settings.prediction_before_loss : state.settings.prediction_after_loss;
};

/**
 * Applies one trade result and returns the journal line.
 * `is_virtual` marks a mirrored hook trade: it only moves the prediction (so the
 * next trade reacts to that win or loss immediately), never the stake or profit.
 */
export const applyDigitsResult = (profit: unknown, is_virtual?: unknown): string => {
    const result = round2(toNumber(profit, 0));

    if (is_virtual === true || is_virtual === 'true') {
        applyPrediction(result > 0);
        // The mirrored result is not a real win/loss, so it is journalled as a
        // neutral hook pass: no result verdict, no money figure.
        return `Digits virtual pass · stake held at ${state.current_stake.toFixed(2)} · prediction → ${state.current_prediction}`;
    }

    if (result > 0) {
        state.total_profit = round2(state.total_profit + result);
        state.current_stake = state.settings.reset_stake;
        applyPrediction(true);
    } else if (result < 0) {
        state.total_profit = round2(state.total_profit + result);
        state.current_stake = round2(state.current_stake * state.settings.martingale);
        applyPrediction(false);
    }

    state.stopped = state.settings.take_profit > 0 && state.total_profit >= state.settings.take_profit;

    const verdict =
        result > 0
            ? `win ${signed(result)} · stake → reset ${state.current_stake.toFixed(2)} · prediction → ${state.current_prediction}`
            : result < 0
              ? `loss ${signed(result)} · stake → ${state.current_stake.toFixed(2)} · prediction → ${state.current_prediction}`
              : `flat · stake ${state.current_stake.toFixed(2)}`;

    return `Digits ${verdict} · total ${signed(state.total_profit)}`;
};

export const resetDigitsMoney = (): boolean => {
    state = createState();
    return true;
};
