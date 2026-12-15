import { VirtualHookStateManager } from './state-manager';
import {
    AUTO_RECOVERY_DELAY_MS,
    HOOK_STATES,
    THookSnapshot,
    THookState,
    TSimulationConfig,
    TSimulationEvent,
    TSimulationOutcome,
    TSimulationStatistics,
} from './types';

export type TEngineTimers = {
    setInterval: (handler: () => void, timeout: number) => ReturnType<typeof setInterval>;
    clearInterval: (handle: ReturnType<typeof setInterval>) => void;
    setTimeout: (handler: () => void, timeout: number) => ReturnType<typeof setTimeout>;
    clearTimeout: (handle: ReturnType<typeof setTimeout>) => void;
    now: () => number;
    random: () => number;
};

const defaultTimers = (): TEngineTimers => ({
    setInterval: (handler, timeout) => setInterval(handler, timeout),
    clearInterval: handle => clearInterval(handle),
    setTimeout: (handler, timeout) => setTimeout(handler, timeout),
    clearTimeout: handle => clearTimeout(handle),
    now: () => Date.now(),
    random: () => Math.random(),
});

const ACTIVE_STATES: THookState[] = [HOOK_STATES.RUNNING, HOOK_STATES.PAUSED, HOOK_STATES.ERROR];

/**
 * Independent virtual simulation engine.
 *
 * It never touches the trading API: it generates simulated events on a timer,
 * records their outcomes and exposes the same authoritative state as the
 * Blockly blocks. Starting an already running simulation is a no-op, so a
 * simulation can never run twice.
 */
export class VirtualSimulationEngine {
    readonly manager: VirtualHookStateManager;

    private timers: TEngineTimers;
    private tick_handle: ReturnType<typeof setInterval> | null = null;
    private recovery_handle: ReturnType<typeof setTimeout> | null = null;

    constructor(manager: VirtualHookStateManager = new VirtualHookStateManager(), timers: Partial<TEngineTimers> = {}) {
        this.manager = manager;
        this.timers = { ...defaultTimers(), ...timers };
    }

    /** Applies configuration and returns the hook to IDLE with an empty history. */
    initialize(config: Partial<TSimulationConfig> = {}): THookSnapshot {
        this.clearTimers();
        this.manager.reset();
        if (Object.keys(config).length) this.manager.setConfig(config);
        return this.manager.snapshot();
    }

    start(config: Partial<TSimulationConfig> = {}): THookSnapshot {
        if (Object.keys(config).length) this.manager.setConfig(config);
        // Prevent duplicate simulation execution.
        if (this.manager.getState() === HOOK_STATES.RUNNING) return this.manager.snapshot();

        this.clearTimers();
        if (this.manager.getState() === HOOK_STATES.ERROR) this.manager.resolveErrors();
        this.manager.transition(HOOK_STATES.RUNNING);
        this.manager.startSimulation(this.createSimulationId());
        this.beginTicking();
        return this.manager.snapshot();
    }

    pause(): THookSnapshot {
        if (this.manager.getState() !== HOOK_STATES.RUNNING) return this.manager.snapshot();
        this.clearTick();
        this.manager.transition(HOOK_STATES.PAUSED);
        return this.manager.snapshot();
    }

    resume(): THookSnapshot {
        const state = this.manager.getState();
        if (state !== HOOK_STATES.PAUSED && state !== HOOK_STATES.ERROR) return this.manager.snapshot();
        this.clearTimers();
        if (state === HOOK_STATES.ERROR) this.manager.resolveErrors();
        this.manager.transition(HOOK_STATES.RUNNING);
        if (!this.manager.getSimulationId()) this.manager.startSimulation(this.createSimulationId());
        this.beginTicking();
        return this.manager.snapshot();
    }

    stop(): THookSnapshot {
        this.clearTimers();
        if (ACTIVE_STATES.includes(this.manager.getState())) {
            this.manager.transition(HOOK_STATES.STOPPED);
        }
        return this.manager.snapshot();
    }

    reset(): THookSnapshot {
        this.clearTimers();
        this.manager.reset();
        return this.manager.snapshot();
    }

    readState(): THookState {
        return this.manager.getState();
    }

    /** Records an outcome produced by the workspace itself (Record Simulation Outcome block). */
    recordOutcome(outcome: TSimulationOutcome = 'success', label?: string): TSimulationEvent {
        const event = this.buildEvent(outcome, 'manual', label);
        this.manager.recordEvent(event);
        return event;
    }

    getStatistics(): TSimulationStatistics {
        return this.manager.getStatistics();
    }

    getSnapshot(): THookSnapshot {
        return this.manager.snapshot();
    }

    subscribe(listener: () => void): () => void {
        return this.manager.subscribe(listener);
    }

    destroy(): void {
        this.clearTimers();
    }

    private beginTicking(): void {
        this.clearTick();
        this.tick_handle = this.timers.setInterval(() => this.tick(), this.manager.getConfig().interval_ms);
    }

    private tick(): void {
        const { max_events, error_rate, success_rate } = this.manager.getConfig();
        const { total_events } = this.manager.getStatistics();

        if (max_events > 0 && total_events >= max_events) {
            this.stop();
            return;
        }

        if (error_rate > 0 && this.timers.random() * 100 < error_rate) {
            this.fail();
            return;
        }

        const outcome: TSimulationOutcome = this.timers.random() * 100 < success_rate ? 'success' : 'failure';
        this.manager.recordEvent(this.buildEvent(outcome, 'auto'));
    }

    private fail(): void {
        this.clearTick();
        const timestamp = this.timers.now();
        this.manager.recordError({
            id: `vh-error-${timestamp}-${this.manager.getStatistics().errors + 1}`,
            message: 'Virtual simulation event failed and the hook was paused.',
            timestamp,
            recoverable: true,
            resolved: false,
        });
        this.manager.transition(HOOK_STATES.ERROR);

        if (this.manager.getConfig().auto_recover) {
            this.recovery_handle = this.timers.setTimeout(() => this.recover(), AUTO_RECOVERY_DELAY_MS);
        }
    }

    private recover(): void {
        this.recovery_handle = null;
        if (this.manager.getState() !== HOOK_STATES.ERROR) return;
        this.manager.resolveErrors();
        this.manager.transition(HOOK_STATES.RUNNING);
        this.beginTicking();
    }

    private buildEvent(
        outcome: TSimulationOutcome,
        source: TSimulationEvent['source'],
        label?: string
    ): TSimulationEvent {
        const sequence = this.manager.nextSequence();
        const simulation_id = this.manager.getSimulationId() ?? 'vh-idle';
        return {
            id: `${simulation_id}-evt-${String(sequence).padStart(4, '0')}`,
            sequence,
            outcome,
            timestamp: this.timers.now(),
            source,
            ...(label ? { label } : {}),
        };
    }

    private createSimulationId(): string {
        const run = this.manager.getStatistics().runs + 1;
        return `vh-${run}-${this.timers.now().toString(36)}`;
    }

    private clearTick(): void {
        if (this.tick_handle !== null) {
            this.timers.clearInterval(this.tick_handle);
            this.tick_handle = null;
        }
    }

    private clearTimers(): void {
        this.clearTick();
        if (this.recovery_handle !== null) {
            this.timers.clearTimeout(this.recovery_handle);
            this.recovery_handle = null;
        }
    }
}
