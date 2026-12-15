import { virtualHookTrading } from './trading-hook';

export { virtualHookTrading } from './trading-hook';

/**
 * Public Virtual Hook facade. The same instance backs the trade engine gate
 * and the `VirtualHook` global that generated Blockly code calls.
 */
export const virtualHook = virtualHookTrading;

/** Exposes the hook to generated code that runs outside the interpreter. */
if (typeof window !== 'undefined') {
    (window as unknown as Record<string, unknown>).VirtualHook = virtualHook;
}

export type { THookKind, TExecutionMode, TReturnRule, TVirtualHookConfig, TVirtualHookSnapshot } from './trading-hook';
export { DEFAULT_HOOK_CONFIG, normalizeHookConfig, VirtualHookTradingHook } from './trading-hook';
export { evaluateVirtualOutcome } from './outcome';
