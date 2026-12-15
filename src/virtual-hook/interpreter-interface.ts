import { virtualHook } from './index';
import type { TVirtualHookConfig } from './trading-hook';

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

/**
 * The synchronous API handed to generated Blockly code inside the
 * js-interpreter. Only primitives are exchanged so no pseudo-object
 * conversion is needed at the boundary.
 */
export const createVirtualHookInterface = () => ({
    configure: (config: unknown): string => {
        virtualHook.configure(toConfig(config));
        return virtualHook.getMode();
    },
    state: (): string => virtualHook.getMode(),
    reset: (): string => {
        virtualHook.reset();
        return virtualHook.getMode();
    },
});
