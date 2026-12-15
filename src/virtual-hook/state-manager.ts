import {
    CONFIG_LIMITS,
    DEFAULT_SIMULATION_CONFIG,
    HOOK_STATES,
    THookSnapshot,
    THookState,
    TSimulationConfig,
    TSimulationEvent,
    TSimulationStatistics,
    TRuntimeError,
} from './types';

/**
 * Allowed state transitions. Anything else is rejected so the hook can only
 * ever hold one consistent, reachable state.
 */
const TRANSITIONS: Record<THookState, THookState[]> = {
    IDLE: [HOOK_STATES.RUNNING],
    RUNNING: [HOOK_STATES.PAUSED, HOOK_STATES.STOPPED, HOOK_STATES.ERROR],
    PAUSED: [HOOK_STATES.RUNNING, HOOK_STATES.STOPPED, HOOK_STATES.ERROR],
    STOPPED: [HOOK_STATES.RUNNING, HOOK_STATES.IDLE],
    ERROR: [HOOK_STATES.RUNNING, HOOK_STATES.STOPPED, HOOK_STATES.IDLE],
};

export class InvalidHookTransitionError extends Error {
    constructor(from: THookState, to: THookState) {
        super(`Invalid Virtual Hook transition: ${from} → ${to}`);
        this.name = 'InvalidHookTransitionError';
    }
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const toNumber = (value: unknown, fallback: number) => {
    const parsed = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};

/**
 * Centralised, single-source-of-truth state manager for the virtual hook.
 * Every mutation invalidates the cached snapshot and notifies subscribers
 * exactly once, which keeps React (useSyncExternalStore) in sync.
 */
export class VirtualHookStateManager {
    private state: THookState = HOOK_STATES.IDLE;
    private config: TSimulationConfig = { ...DEFAULT_SIMULATION_CONFIG };
    private listeners = new Set<() => void>();
    private history: TSimulationEvent[] = [];
    private runtime_errors: TRuntimeError[] = [];
    private counters = { successful: 0, unsuccessful: 0, runs: 0, errors: 0 };
    private last_event_at: number | null = null;
    private simulation_id: string | null = null;
    private sequence = 0;
    private snapshot_cache: THookSnapshot | null = null;

    getState(): THookState {
        return this.state;
    }

    getConfig(): TSimulationConfig {
        return this.config;
    }

    canTransition(to: THookState): boolean {
        return TRANSITIONS[this.state].includes(to);
    }

    transition(to: THookState): THookState {
        if (this.state === to) return this.state;
        if (!this.canTransition(to)) throw new InvalidHookTransitionError(this.state, to);
        this.state = to;
        this.invalidate();
        return this.state;
    }

    subscribe(listener: () => void): () => void {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }

    setConfig(partial: Partial<TSimulationConfig> = {}): TSimulationConfig {
        const next = { ...this.config };
        if (partial.interval_ms !== undefined) {
            next.interval_ms = clamp(
                Math.round(toNumber(partial.interval_ms, next.interval_ms)),
                CONFIG_LIMITS.interval_ms.min,
                CONFIG_LIMITS.interval_ms.max
            );
        }
        if (partial.success_rate !== undefined) {
            next.success_rate = clamp(
                toNumber(partial.success_rate, next.success_rate),
                CONFIG_LIMITS.success_rate.min,
                CONFIG_LIMITS.success_rate.max
            );
        }
        if (partial.error_rate !== undefined) {
            next.error_rate = clamp(
                toNumber(partial.error_rate, next.error_rate),
                CONFIG_LIMITS.error_rate.min,
                CONFIG_LIMITS.error_rate.max
            );
        }
        if (partial.max_events !== undefined) {
            next.max_events = clamp(
                Math.round(toNumber(partial.max_events, next.max_events)),
                CONFIG_LIMITS.max_events.min,
                CONFIG_LIMITS.max_events.max
            );
        }
        if (partial.history_limit !== undefined) {
            next.history_limit = clamp(
                Math.round(toNumber(partial.history_limit, next.history_limit)),
                CONFIG_LIMITS.history_limit.min,
                CONFIG_LIMITS.history_limit.max
            );
        }
        if (partial.auto_recover !== undefined) {
            next.auto_recover = Boolean(partial.auto_recover);
        }
        this.config = next;
        this.invalidate();
        return this.config;
    }

    /** Registers a new simulation run and returns its identifier. */
    startSimulation(id: string): string {
        this.simulation_id = id;
        this.sequence = 0;
        this.counters.runs += 1;
        this.invalidate();
        return id;
    }

    getSimulationId(): string | null {
        return this.simulation_id;
    }

    nextSequence(): number {
        this.sequence += 1;
        return this.sequence;
    }

    recordEvent(event: TSimulationEvent): TSimulationEvent {
        this.history.push(event);
        if (this.history.length > this.config.history_limit) {
            this.history = this.history.slice(this.history.length - this.config.history_limit);
        }
        if (event.outcome === 'success') {
            this.counters.successful += 1;
        } else {
            this.counters.unsuccessful += 1;
        }
        this.last_event_at = event.timestamp;
        this.invalidate();
        return event;
    }

    recordError(error: TRuntimeError): TRuntimeError {
        this.runtime_errors = [error, ...this.runtime_errors].slice(0, 50);
        this.counters.errors += 1;
        this.invalidate();
        return error;
    }

    resolveErrors(): void {
        if (!this.runtime_errors.some(error => !error.resolved)) return;
        this.runtime_errors = this.runtime_errors.map(error => ({ ...error, resolved: true }));
        this.invalidate();
    }

    getStatistics(): TSimulationStatistics {
        const { successful, unsuccessful, runs, errors } = this.counters;
        return {
            state: this.state,
            simulation_id: this.simulation_id,
            total_events: successful + unsuccessful,
            successful,
            unsuccessful,
            runs,
            errors,
            last_event_at: this.last_event_at,
        };
    }

    snapshot(): THookSnapshot {
        if (!this.snapshot_cache) {
            this.snapshot_cache = {
                ...this.getStatistics(),
                config: { ...this.config },
                history: [...this.history],
                runtime_errors: [...this.runtime_errors],
            };
        }
        return this.snapshot_cache;
    }

    reset(): void {
        this.state = HOOK_STATES.IDLE;
        this.history = [];
        this.runtime_errors = [];
        this.counters = { successful: 0, unsuccessful: 0, runs: 0, errors: 0 };
        this.last_event_at = null;
        this.simulation_id = null;
        this.sequence = 0;
        this.invalidate();
    }

    private invalidate(): void {
        this.snapshot_cache = null;
        this.listeners.forEach(listener => listener());
    }
}
