import { evaluateVirtualOutcome } from '../outcome';
import { normalizeHookConfig, VirtualHookTradingHook } from '../trading-hook';

describe('VirtualHookTradingHook', () => {
    let hook: VirtualHookTradingHook;

    beforeEach(() => {
        hook = new VirtualHookTradingHook();
    });

    it('stays in real mode while disabled', () => {
        hook.configure({ enabled: false, enter_after_actual_losses: 1 });

        hook.onActualResult(false);
        hook.onActualResult(false);

        expect(hook.shouldExecuteVirtually()).toBe(false);
        expect(hook.getMode()).toBe('real');
    });

    it('enters virtual mode after the configured real losses and returns on consecutive virtual wins', () => {
        hook.configure({
            kind: 'simple',
            enabled: true,
            start_mode: 'real',
            enter_after_actual_losses: 2,
            return_after_consecutive_wins: 2,
        });

        hook.onActualResult(false);
        expect(hook.getMode()).toBe('real');

        hook.onActualResult(false);
        expect(hook.getMode()).toBe('virtual');
        expect(hook.shouldExecuteVirtually()).toBe(true);

        hook.onVirtualResult(false);
        hook.onVirtualResult(true);
        expect(hook.getMode()).toBe('virtual');

        hook.onVirtualResult(true);
        expect(hook.getMode()).toBe('real');
    });

    it('starts in virtual mode when configured to do so', () => {
        hook.configure({ kind: 'simple', enabled: true, start_mode: 'virtual', return_after_consecutive_wins: 1 });

        expect(hook.shouldExecuteVirtually()).toBe(true);

        hook.onVirtualResult(true);
        expect(hook.shouldExecuteVirtually()).toBe(false);
    });

    it('returns to real trading when the condition hook turns true', () => {
        hook.configure({ kind: 'condition', enabled: true, start_mode: 'virtual', condition: false });

        hook.onVirtualResult(false);
        expect(hook.getMode()).toBe('virtual');

        hook.configure({ kind: 'condition', enabled: true, start_mode: 'virtual', condition: true });
        hook.onVirtualResult(false);
        expect(hook.getMode()).toBe('real');
    });

    it('evaluates outcome rules against the virtual results', () => {
        hook.configure({
            kind: 'outcome',
            enabled: true,
            start_mode: 'virtual',
            return_rule: 'pattern',
            pattern: 'LLW',
        });

        hook.onVirtualResult(false);
        hook.onVirtualResult(false);
        expect(hook.getMode()).toBe('virtual');

        hook.onVirtualResult(true);
        expect(hook.getMode()).toBe('real');
    });

    it('supports wins inside a rolling window', () => {
        hook.configure({
            kind: 'outcome',
            enabled: true,
            start_mode: 'virtual',
            return_rule: 'wins_in_window',
            target: 2,
            window: 3,
        });

        hook.onVirtualResult(true);
        hook.onVirtualResult(false);
        expect(hook.getMode()).toBe('virtual');

        hook.onVirtualResult(true);
        expect(hook.getMode()).toBe('real');
    });

    it('returns after a fixed number of virtual trades', () => {
        hook.configure({ kind: 'fixed_count', enabled: true, start_mode: 'virtual', virtual_trades_before_real: 3 });

        hook.onVirtualResult(false);
        hook.onVirtualResult(false);
        expect(hook.getMode()).toBe('virtual');

        hook.onVirtualResult(false);
        expect(hook.getMode()).toBe('real');
    });

    it('combines the virtual count and condition with AND or OR', () => {
        hook.configure({
            kind: 'hybrid',
            enabled: true,
            start_mode: 'virtual',
            virtual_trade_count: 2,
            combine: 'AND',
            condition: true,
        });

        hook.onVirtualResult(true);
        expect(hook.getMode()).toBe('virtual');

        hook.onVirtualResult(true);
        expect(hook.getMode()).toBe('real');

        hook.configure({
            kind: 'hybrid',
            enabled: true,
            start_mode: 'virtual',
            virtual_trade_count: 3,
            combine: 'OR',
            condition: true,
        });
        hook.onVirtualResult(true);
        expect(hook.getMode()).toBe('real');
    });

    it('keeps the running counters when only the condition value changes', () => {
        hook.configure({ kind: 'hybrid', enabled: true, start_mode: 'virtual', virtual_trade_count: 2 });
        hook.onVirtualResult(true);
        const before = hook.getSnapshot();

        hook.configure({ kind: 'hybrid', enabled: true, start_mode: 'virtual', virtual_trade_count: 2, condition: true });

        expect(hook.getSnapshot().virtual_trades).toBe(before.virtual_trades);
        expect(hook.getMode()).toBe('virtual');
    });

    it('resets the runtime when the execution settings change', () => {
        hook.configure({ kind: 'simple', enabled: true, start_mode: 'virtual', return_after_consecutive_wins: 5 });
        hook.onVirtualResult(true);

        hook.configure({ kind: 'simple', enabled: true, start_mode: 'real', return_after_consecutive_wins: 1 });

        expect(hook.getMode()).toBe('real');
        expect(hook.getSnapshot().virtual_trades).toBe(0);
    });

    it('normalizes out-of-range block values', () => {
        const config = normalizeHookConfig({
            enabled: 'true' as unknown as boolean,
            enter_after_actual_losses: -5,
            target: 0,
            pattern: 'llxw',
        });

        expect(config.enabled).toBe(true);
        expect(config.enter_after_actual_losses).toBe(0);
        expect(config.target).toBe(1);
        expect(config.pattern).toBe('LLW');
    });
});

describe('evaluateVirtualOutcome', () => {
    it('mirrors rise/fall contracts from the tick movement', () => {
        expect(evaluateVirtualOutcome('CALL', 100, 101)).toBe(true);
        expect(evaluateVirtualOutcome('CALL', 100, 99)).toBe(false);
        expect(evaluateVirtualOutcome('PUT', 100, 99)).toBe(true);
        expect(evaluateVirtualOutcome('PUT', 100, 100)).toBe(false);
    });

    it('uses the digit prediction for digit contracts', () => {
        expect(evaluateVirtualOutcome('DIGITMATCH', 100, 1234.5, { prediction: 5 })).toBe(true);
        expect(evaluateVirtualOutcome('DIGITMATCH', 100, 1234.5, { prediction: 4 })).toBe(false);
        expect(evaluateVirtualOutcome('DIGITOVER', 100, 1234.5, { prediction: 4 })).toBe(true);
        expect(evaluateVirtualOutcome('DIGITUNDER', 100, 1234.5, { prediction: 4 })).toBe(false);
        expect(evaluateVirtualOutcome('DIGITEVEN', 100, 1234.5)).toBe(false);
    });
});
