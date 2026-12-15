import { observer as globalObserver } from '../external/bot-skeleton/utils/observer';
import { virtualHook } from './index';
import type { TVirtualHookConfig, TVirtualHookSnapshot } from './trading-hook';

const toBoolean = (value: unknown) => value === true || value === 'true';

const toConfig = (value: unknown): Partial<TVirtualHookConfig> => {
    const options = (value ?? {}) as Record<string, unknown>;
    return {
        kind: options.kind as TVirtualHookConfig['kind'],
        enabled: toBoolean(options.enabled),
        start_mode: options.start_mode as TVirtualHookConfig['start_mode'],
        enter_after_actual_losses: options.enter_after_actual_losses as number,
        return_after_consecutive_wins: options.return_after_consecutive_wins as number,
        return_rule: options.return_rule as TVirtualHookConfig['return_rule'],
        target: options.target as number,
        window: options.window as number,
        pattern: options.pattern as string,
        virtual_trades_before_real: options.virtual_trades_before_real as number,
        virtual_trade_count: options.virtual_trade_count as number,
        combine: options.combine as TVirtualHookConfig['combine'],
        condition: toBoolean(options.condition),
    };
};

/** One journal line per meaningful hook state change, not one per tick. */
const journalMessage = (snapshot: TVirtualHookSnapshot) => {
    const { config, mode, virtual_trades, virtual_wins, virtual_losses } = snapshot;
    const state = config.enabled ? `${mode === 'virtual' ? 'Virtual' : 'Real'} mode` : 'Disabled';
    return `Virtual Hook → ${state} · ${config.kind} · ${virtual_trades} virtual (${virtual_wins}W/${virtual_losses}L)`;
};

let last_journal_state = '';

const journalHookState = (snapshot: TVirtualHookSnapshot) => {
    const state = JSON.stringify({
        enabled: snapshot.config.enabled,
        kind: snapshot.config.kind,
        mode: snapshot.mode,
        virtual_trades: snapshot.virtual_trades,
    });

    if (state === last_journal_state) return;
    last_journal_state = state;

    globalObserver.emit('ui.log.notify', {
        message: journalMessage(snapshot),
        className: snapshot.mode === 'virtual' ? 'journal__text--warn' : 'journal__text',
    });
};

/**
 * The synchronous API handed to generated Blockly code inside the
 * js-interpreter. Only primitives are exchanged so no pseudo-object
 * conversion is needed at the boundary.
 */
export const createVirtualHookInterface = () => ({
    configure: (config: unknown): string => {
        const snapshot = virtualHook.configure(toConfig(config));
        journalHookState(snapshot);
        return snapshot.mode;
    },
    state: (): string => virtualHook.getMode(),
    /** True when the last settled contract was mirrored instead of bought. */
    last_virtual: (): boolean => virtualHook.lastWasVirtual(),
    reset: (): string => {
        const snapshot = virtualHook.reset();
        journalHookState(snapshot);
        return snapshot.mode;
    },
});
