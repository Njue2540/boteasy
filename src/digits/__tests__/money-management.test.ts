import {
    applyDigitsResult,
    DEFAULT_DIGITS_MONEY,
    getDigitsMoney,
    getDigitsPrediction,
    getDigitsStake,
    getDigitsTotalProfit,
    isDigitsStopped,
    resetDigitsMoney,
    setDigitsMoneySettings,
} from '../money-management';

describe('Digits money management', () => {
    beforeEach(() => {
        resetDigitsMoney();
    });

    it('starts from the default stake and the before-loss prediction', () => {
        expect(getDigitsStake()).toBe(DEFAULT_DIGITS_MONEY.stake);
        expect(getDigitsPrediction()).toBe(DEFAULT_DIGITS_MONEY.prediction_before_loss);
        expect(getDigitsTotalProfit()).toBe(0);
        expect(isDigitsStopped()).toBe(false);
    });

    it('arms the current stake from the base stake block', () => {
        setDigitsMoneySettings({ stake: 1.5 });
        expect(getDigitsStake()).toBe(1.5);
    });

    it('arms the first prediction from the before-loss prediction block', () => {
        setDigitsMoneySettings({ prediction_before_loss: 7 });
        expect(getDigitsPrediction()).toBe(7);

        setDigitsMoneySettings({ prediction_before_loss: 8 });
        expect(getDigitsPrediction()).toBe(8);
    });

    it('resets the stake and the prediction after a win', () => {
        setDigitsMoneySettings({ stake: 0.5, reset_stake: 0.5, martingale: 2, prediction_after_loss: 6 });
        applyDigitsResult(-0.5);
        expect(getDigitsStake()).toBe(1);

        const message = applyDigitsResult(1.2);
        expect(getDigitsStake()).toBe(0.5);
        expect(getDigitsPrediction()).toBe(DEFAULT_DIGITS_MONEY.prediction_before_loss);
        expect(getDigitsTotalProfit()).toBe(0.7);
        expect(message).toContain('win');
    });

    it('multiplies the stake by the martingale factor after a loss', () => {
        setDigitsMoneySettings({ stake: 0.5, martingale: 2, prediction_before_loss: 8, prediction_after_loss: 6 });

        applyDigitsResult(-0.5);
        expect(getDigitsStake()).toBe(1);
        expect(getDigitsPrediction()).toBe(6);

        applyDigitsResult(-1);
        expect(getDigitsStake()).toBe(2);
        expect(getDigitsTotalProfit()).toBe(-1.5);
    });

    it('keeps the martingale stake through the virtual recovery and resets it on the recovery win', () => {
        setDigitsMoneySettings({ stake: 0.5, reset_stake: 0.5, martingale: 2, take_profit: 5 });

        applyDigitsResult(-0.5);
        expect(getDigitsStake()).toBe(1);

        applyDigitsResult(-0.5, true);
        applyDigitsResult(0.94, true);
        expect(getDigitsStake()).toBe(1);

        applyDigitsResult(1.88);
        expect(getDigitsStake()).toBe(0.5);
        expect(getDigitsTotalProfit()).toBe(1.38);
    });

    it('arms the after-loss prediction on a loss and reverts it on the very next win', () => {
        setDigitsMoneySettings({ prediction_before_loss: 1, prediction_after_loss: 3, martingale: 2 });

        applyDigitsResult(-0.5);
        expect(getDigitsPrediction()).toBe(3);

        applyDigitsResult(0.94, true);
        expect(getDigitsPrediction()).toBe(1);
    });

    it('lets a mirrored result move the prediction without touching the stake', () => {
        setDigitsMoneySettings({ stake: 0.5, martingale: 2, prediction_before_loss: 7, prediction_after_loss: 6 });

        applyDigitsResult(-0.5);
        expect(getDigitsStake()).toBe(1);
        expect(getDigitsPrediction()).toBe(6);

        const message = applyDigitsResult(-0.5, true);
        expect(getDigitsStake()).toBe(1);
        expect(getDigitsPrediction()).toBe(6);
        expect(message).toContain('prediction → 6');

        applyDigitsResult(0.94, true);
        expect(getDigitsStake()).toBe(1);
        expect(getDigitsPrediction()).toBe(7);
        expect(getDigitsTotalProfit()).toBe(-0.5);
    });

    it('never moves the stake for a virtual hook trade', () => {
        setDigitsMoneySettings({ stake: 0.5, martingale: 2 });

        const message = applyDigitsResult(-0.5, true);
        expect(getDigitsStake()).toBe(0.5);
        expect(getDigitsTotalProfit()).toBe(0);
        expect(message).toContain('virtual');
    });

    it('stops once take profit is reached', () => {
        setDigitsMoneySettings({ stake: 0.5, take_profit: 0.5 });

        applyDigitsResult(0.3);
        expect(isDigitsStopped()).toBe(false);

        applyDigitsResult(0.4);
        expect(isDigitsStopped()).toBe(true);
    });

    it('clamps predictions to single digits', () => {
        setDigitsMoneySettings({ prediction_before_loss: 14, prediction_after_loss: -3 });
        const { settings } = getDigitsMoney();

        expect(settings.prediction_before_loss).toBe(9);
        expect(settings.prediction_after_loss).toBe(0);
    });
});
