import { VirtualSimulationEngine } from './simulation-engine';
import type { THookSnapshot, THookState, TSimulationConfig, TSimulationEvent, TSimulationOutcome } from './types';

let engine: VirtualSimulationEngine | null = null;

export const getVirtualHookEngine = (): VirtualSimulationEngine => {
    if (!engine) engine = new VirtualSimulationEngine();
    return engine;
};

/**
 * Public Virtual Hook facade. The same object backs the dashboard panel and the
 * `VirtualHook` global that generated Blockly code calls.
 */
export const virtualHook = {
    initialize: (config: Partial<TSimulationConfig> = {}): THookSnapshot => getVirtualHookEngine().initialize(config),
    start: (config: Partial<TSimulationConfig> = {}): THookSnapshot => getVirtualHookEngine().start(config),
    pause: (): THookSnapshot => getVirtualHookEngine().pause(),
    resume: (): THookSnapshot => getVirtualHookEngine().resume(),
    stop: (): THookSnapshot => getVirtualHookEngine().stop(),
    reset: (): THookSnapshot => getVirtualHookEngine().reset(),
    readState: (): THookState => getVirtualHookEngine().readState(),
    recordOutcome: (outcome: TSimulationOutcome = 'success', label?: string): TSimulationEvent =>
        getVirtualHookEngine().recordOutcome(outcome, label),
    getStatistics: () => getVirtualHookEngine().getStatistics(),
    getSnapshot: (): THookSnapshot => getVirtualHookEngine().getSnapshot(),
    subscribe: (listener: () => void): (() => void) => getVirtualHookEngine().subscribe(listener),
};

/** Exposes the hook to generated code that runs outside the interpreter. */
if (typeof window !== 'undefined') {
    (window as unknown as Record<string, unknown>).VirtualHook = virtualHook;
}

export type { THookSnapshot, THookState, TSimulationConfig, TSimulationEvent, TSimulationOutcome };
