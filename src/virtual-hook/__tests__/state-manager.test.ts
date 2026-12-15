import { VirtualHookStateManager, InvalidHookTransitionError } from '../state-manager';
import { HOOK_STATES, DEFAULT_SIMULATION_CONFIG, TSimulationEvent } from '../types';

const event = (sequence: number, outcome: TSimulationEvent['outcome'] = 'success'): TSimulationEvent => ({
    id: `vh-test-evt-${sequence}`,
    sequence,
    outcome,
    timestamp: 1_700_000_000_000 + sequence,
    source: 'auto',
});

describe('VirtualHookStateManager', () => {
    it('starts IDLE with the default configuration', () => {
        const manager = new VirtualHookStateManager();
        expect(manager.getState()).toBe(HOOK_STATES.IDLE);
        expect(manager.getConfig()).toEqual(DEFAULT_SIMULATION_CONFIG);
    });

    it('allows the documented transitions', () => {
        const manager = new VirtualHookStateManager();
        manager.transition(HOOK_STATES.RUNNING);
        manager.transition(HOOK_STATES.PAUSED);
        manager.transition(HOOK_STATES.RUNNING);
        manager.transition(HOOK_STATES.ERROR);
        manager.transition(HOOK_STATES.STOPPED);
        manager.transition(HOOK_STATES.RUNNING);
        manager.transition(HOOK_STATES.STOPPED);
        manager.transition(HOOK_STATES.IDLE);
        expect(manager.getState()).toBe(HOOK_STATES.IDLE);
    });

    it('rejects unreachable transitions with a useful error', () => {
        const manager = new VirtualHookStateManager();
        expect(() => manager.transition(HOOK_STATES.PAUSED)).toThrow(InvalidHookTransitionError);
        expect(() => manager.transition(HOOK_STATES.PAUSED)).toThrow('Invalid Virtual Hook transition: IDLE → PAUSED');
        expect(manager.getState()).toBe(HOOK_STATES.IDLE);
    });

    it('is a no-op when transitioning to the current state', () => {
        const manager = new VirtualHookStateManager();
        expect(manager.transition(HOOK_STATES.IDLE)).toBe(HOOK_STATES.IDLE);
    });

    it('clamps and normalises configuration values', () => {
        const manager = new VirtualHookStateManager();
        const config = manager.setConfig({ interval_ms: 5, success_rate: 250, max_events: -10, error_rate: -1 });
        expect(config.interval_ms).toBe(100);
        expect(config.success_rate).toBe(100);
        expect(config.max_events).toBe(0);
        expect(config.error_rate).toBe(0);
    });

    it('records events, counters and timestamps', () => {
        const manager = new VirtualHookStateManager();
        manager.recordEvent(event(1, 'success'));
        manager.recordEvent(event(2, 'failure'));

        const statistics = manager.getStatistics();
        expect(statistics.total_events).toBe(2);
        expect(statistics.successful).toBe(1);
        expect(statistics.unsuccessful).toBe(1);
        expect(statistics.last_event_at).toBe(1_700_000_000_002);
    });

    it('trims history to the configured limit but keeps totals', () => {
        const manager = new VirtualHookStateManager();
        manager.setConfig({ history_limit: 10 });
        for (let index = 1; index <= 25; index += 1) manager.recordEvent(event(index));

        const snapshot = manager.snapshot();
        expect(snapshot.history).toHaveLength(10);
        expect(snapshot.history[0].sequence).toBe(16);
        expect(snapshot.total_events).toBe(25);
    });

    it('keeps one cached snapshot until something changes', () => {
        const manager = new VirtualHookStateManager();
        const first = manager.snapshot();
        expect(manager.snapshot()).toBe(first);
        manager.transition(HOOK_STATES.RUNNING);
        expect(manager.snapshot()).not.toBe(first);
    });

    it('notifies subscribers and stops after unsubscribe', () => {
        const manager = new VirtualHookStateManager();
        const listener = jest.fn();
        const unsubscribe = manager.subscribe(listener);

        manager.transition(HOOK_STATES.RUNNING);
        expect(listener).toHaveBeenCalledTimes(1);

        unsubscribe();
        manager.transition(HOOK_STATES.STOPPED);
        expect(listener).toHaveBeenCalledTimes(1);
    });

    it('tracks and resolves runtime errors', () => {
        const manager = new VirtualHookStateManager();
        manager.recordError({ id: 'err-1', message: 'boom', timestamp: 1, recoverable: true, resolved: false });
        expect(manager.getStatistics().errors).toBe(1);
        expect(manager.snapshot().runtime_errors[0].resolved).toBe(false);

        manager.resolveErrors();
        expect(manager.snapshot().runtime_errors[0].resolved).toBe(true);
    });

    it('resets everything back to IDLE but keeps configuration', () => {
        const manager = new VirtualHookStateManager();
        manager.setConfig({ success_rate: 25 });
        manager.transition(HOOK_STATES.RUNNING);
        manager.startSimulation('vh-1');
        manager.recordEvent(event(1));
        manager.recordError({ id: 'err-1', message: 'boom', timestamp: 1, recoverable: true, resolved: false });

        manager.reset();

        const snapshot = manager.snapshot();
        expect(snapshot.state).toBe(HOOK_STATES.IDLE);
        expect(snapshot.history).toHaveLength(0);
        expect(snapshot.total_events).toBe(0);
        expect(snapshot.errors).toBe(0);
        expect(snapshot.simulation_id).toBeNull();
        expect(snapshot.config.success_rate).toBe(25);
    });
});
