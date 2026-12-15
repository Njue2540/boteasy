import { virtualHook } from './index';
import type { TSimulationOutcome } from './types';

const toNumber = (value: unknown, fallback: number) => {
    const parsed = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};

const formatStatistics = () => {
    const statistics = virtualHook.getStatistics();
    return [
        `Virtual Hook [${statistics.state}]`,
        `events=${statistics.total_events}`,
        `success=${statistics.successful}`,
        `failed=${statistics.unsuccessful}`,
        `runs=${statistics.runs}`,
        `errors=${statistics.errors}`,
    ].join(' ');
};

/**
 * The synchronous API handed to generated Blockly code inside the
 * js-interpreter. Only primitives are exchanged so no pseudo-object
 * conversion is needed at the boundary.
 */
export const createVirtualHookInterface = () => ({
    initialize: (config: unknown): string => {
        const options = (config ?? {}) as Record<string, unknown>;
        virtualHook.initialize({
            interval_ms: toNumber(options.interval_ms, 1000),
            success_rate: toNumber(options.success_rate, 70),
            max_events: toNumber(options.max_events, 0),
        });
        return virtualHook.readState();
    },
    start: (): string => virtualHook.start().state,
    pause: (): string => virtualHook.pause().state,
    resume: (): string => virtualHook.resume().state,
    stop: (): string => virtualHook.stop().state,
    reset: (): string => virtualHook.reset().state,
    readState: (): string => virtualHook.readState(),
    recordOutcome: (outcome: unknown, label: unknown): string => {
        const normalized: TSimulationOutcome = outcome === 'failure' ? 'failure' : 'success';
        return virtualHook.recordOutcome(
            normalized,
            label === undefined || label === null ? undefined : String(label)
        ).id;
    },
    statisticsText: (): string => formatStatistics(),
});
