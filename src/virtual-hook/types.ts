/**
 * Shared types for the Blockly Virtual Hook.
 *
 * The hook is a virtual (non-trading) simulation component: it owns one
 * authoritative state, generates simulated events and keeps their history.
 */

export type THookState = 'IDLE' | 'RUNNING' | 'PAUSED' | 'STOPPED' | 'ERROR';

export const HOOK_STATES = Object.freeze({
    IDLE: 'IDLE',
    RUNNING: 'RUNNING',
    PAUSED: 'PAUSED',
    STOPPED: 'STOPPED',
    ERROR: 'ERROR',
}) as Readonly<Record<THookState, THookState>>;

export type TSimulationOutcome = 'success' | 'failure';

export type TSimulationEventSource = 'auto' | 'manual';

export interface TSimulationEvent {
    /** Stable identifier: `<simulation id>-evt-<zero padded sequence>`. */
    id: string;
    sequence: number;
    outcome: TSimulationOutcome;
    timestamp: number;
    source: TSimulationEventSource;
    label?: string;
}

export interface TSimulationConfig {
    /** Delay between generated events, in milliseconds. */
    interval_ms: number;
    /** Percentage (0-100) of simulated events that succeed. */
    success_rate: number;
    /** 0 means "run until manually stopped". */
    max_events: number;
    /** Percentage (0-100) chance of a recoverable runtime error per event. */
    error_rate: number;
    /** Recover automatically from a recoverable error instead of staying in ERROR. */
    auto_recover: boolean;
    /** Maximum number of events kept in history. */
    history_limit: number;
}

export interface TRuntimeError {
    id: string;
    message: string;
    timestamp: number;
    recoverable: boolean;
    resolved: boolean;
}

export interface TSimulationStatistics {
    state: THookState;
    simulation_id: string | null;
    total_events: number;
    successful: number;
    unsuccessful: number;
    runs: number;
    errors: number;
    last_event_at: number | null;
}

export interface THookSnapshot extends TSimulationStatistics {
    config: TSimulationConfig;
    history: TSimulationEvent[];
    runtime_errors: TRuntimeError[];
}

export const DEFAULT_SIMULATION_CONFIG: TSimulationConfig = {
    interval_ms: 1000,
    success_rate: 70,
    max_events: 0,
    error_rate: 0,
    auto_recover: true,
    history_limit: 200,
};

export const CONFIG_LIMITS = Object.freeze({
    interval_ms: { min: 100, max: 60000 },
    success_rate: { min: 0, max: 100 },
    error_rate: { min: 0, max: 100 },
    max_events: { min: 0, max: 1000000 },
    history_limit: { min: 10, max: 5000 },
});

/** How long a recoverable error keeps the hook in ERROR before auto recovery. */
export const AUTO_RECOVERY_DELAY_MS = 800;
