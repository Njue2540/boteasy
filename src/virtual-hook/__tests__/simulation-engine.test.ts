import { VirtualHookStateManager } from '../state-manager';
import { TEngineTimers, VirtualSimulationEngine } from '../simulation-engine';
import { AUTO_RECOVERY_DELAY_MS, HOOK_STATES } from '../types';

type TIntervalHandle = { handler: () => void; ms: number };
type TTimeoutHandle = { handler: () => void; ms: number };

const createHarness = () => {
    let now = 1_700_000_000_000;
    const random_values: number[] = [];
    const intervals: TIntervalHandle[] = [];
    const timeouts: TTimeoutHandle[] = [];

    const timers: TEngineTimers = {
        setInterval: jest.fn((handler: () => void, ms: number) => {
            const handle = { handler, ms };
            intervals.push(handle);
            return handle as unknown as ReturnType<typeof setInterval>;
        }),
        clearInterval: jest.fn((handle: ReturnType<typeof setInterval>) => {
            const index = intervals.indexOf(handle as unknown as TIntervalHandle);
            if (index >= 0) intervals.splice(index, 1);
        }),
        setTimeout: jest.fn((handler: () => void, ms: number) => {
            const handle = { handler, ms };
            timeouts.push(handle);
            return handle as unknown as ReturnType<typeof setTimeout>;
        }),
        clearTimeout: jest.fn((handle: ReturnType<typeof setTimeout>) => {
            const index = timeouts.indexOf(handle as unknown as TTimeoutHandle);
            if (index >= 0) timeouts.splice(index, 1);
        }),
        now: () => now,
        random: () => (random_values.length ? (random_values.shift() as number) : 0.1),
    };

    const engine = new VirtualSimulationEngine(new VirtualHookStateManager(), timers);

    return {
        engine,
        timers,
        intervals,
        timeouts,
        queueRandom: (...values: number[]) => random_values.push(...values),
        tick: () => [...intervals].forEach(interval => interval.handler()),
        runTimeouts: () => [...timeouts].forEach(timeout => timeout.handler()),
        advance: (ms: number) => {
            now += ms;
        },
    };
};

describe('VirtualSimulationEngine', () => {
    it('initializes to IDLE with the supplied configuration', () => {
        const { engine } = createHarness();
        const snapshot = engine.initialize({ interval_ms: 250, success_rate: 40 });
        expect(snapshot.state).toBe(HOOK_STATES.IDLE);
        expect(snapshot.config.interval_ms).toBe(250);
        expect(snapshot.config.success_rate).toBe(40);
    });

    it('generates continuous events with consistent identifiers and timestamps', () => {
        const harness = createHarness();
        const { engine } = harness;

        const started = engine.start({ interval_ms: 500, success_rate: 100 });
        expect(started.state).toBe(HOOK_STATES.RUNNING);
        expect(harness.intervals).toHaveLength(1);
        expect(harness.intervals[0].ms).toBe(500);

        harness.tick();
        harness.advance(500);
        harness.tick();
        harness.advance(500);
        harness.tick();

        const snapshot = engine.getSnapshot();
        expect(snapshot.total_events).toBe(3);
        expect(snapshot.successful).toBe(3);
        expect(snapshot.history.map(event => event.id)).toEqual([
            `${snapshot.simulation_id}-evt-0001`,
            `${snapshot.simulation_id}-evt-0002`,
            `${snapshot.simulation_id}-evt-0003`,
        ]);
        expect(snapshot.history[2].timestamp).toBe(1_700_000_000_000 + 1000);
        expect(snapshot.state).toBe(HOOK_STATES.RUNNING);
    });

    it('never starts a second simulation while one is running', () => {
        const harness = createHarness();
        const { engine } = harness;

        engine.start({ interval_ms: 1000 });
        const simulation_id = engine.getSnapshot().simulation_id;
        engine.start({ interval_ms: 1000 });

        expect(engine.getSnapshot().runs).toBe(1);
        expect(engine.getSnapshot().simulation_id).toBe(simulation_id);
        expect(harness.intervals).toHaveLength(1);
    });

    it('records unsuccessful outcomes', () => {
        const harness = createHarness();
        harness.queueRandom(0.95, 0.99);

        harness.engine.start({ success_rate: 50 });
        harness.tick();
        harness.tick();

        const statistics = harness.engine.getStatistics();
        expect(statistics.unsuccessful).toBe(2);
        expect(statistics.successful).toBe(0);
    });

    it('pauses and resumes the same run without losing history', () => {
        const harness = createHarness();
        const { engine } = harness;

        engine.start({ success_rate: 100 });
        harness.tick();

        const paused = engine.pause();
        expect(paused.state).toBe(HOOK_STATES.PAUSED);
        expect(harness.intervals).toHaveLength(0);

        const resumed = engine.resume();
        expect(resumed.state).toBe(HOOK_STATES.RUNNING);
        expect(harness.intervals).toHaveLength(1);

        harness.tick();
        const snapshot = engine.getSnapshot();
        expect(snapshot.total_events).toBe(2);
        expect(snapshot.history[1].sequence).toBe(2);
        expect(snapshot.runs).toBe(1);
    });

    it('stops and keeps everything recorded so far', () => {
        const harness = createHarness();
        const { engine } = harness;

        engine.start();
        harness.tick();
        const stopped = engine.stop();

        expect(stopped.state).toBe(HOOK_STATES.STOPPED);
        expect(stopped.total_events).toBe(1);
        expect(harness.intervals).toHaveLength(0);
    });

    it('supports unlimited attempts until manually stopped', () => {
        const harness = createHarness();
        const { engine } = harness;

        engine.start();
        harness.tick();
        engine.stop();
        engine.start();
        harness.tick();
        engine.stop();
        engine.start();

        const snapshot = engine.getSnapshot();
        expect(snapshot.runs).toBe(3);
        expect(snapshot.total_events).toBe(2);
        expect(snapshot.state).toBe(HOOK_STATES.RUNNING);
    });

    it('stops itself when the configured maximum of events is reached', () => {
        const harness = createHarness();
        const { engine } = harness;

        engine.start({ max_events: 2, success_rate: 100 });
        harness.tick();
        harness.tick();
        harness.tick();

        const snapshot = engine.getSnapshot();
        expect(snapshot.total_events).toBe(2);
        expect(snapshot.state).toBe(HOOK_STATES.STOPPED);
        expect(harness.intervals).toHaveLength(0);
    });

    it('recovers automatically from a recoverable runtime error', () => {
        const harness = createHarness();
        const { engine } = harness;
        harness.queueRandom(0.99);

        engine.start({ error_rate: 100 });
        harness.tick();

        expect(engine.readState()).toBe(HOOK_STATES.ERROR);
        expect(engine.getSnapshot().runtime_errors).toHaveLength(1);
        expect(harness.timeouts).toHaveLength(1);
        expect(harness.timeouts[0].ms).toBe(AUTO_RECOVERY_DELAY_MS);

        harness.runTimeouts();

        const recovered = engine.getSnapshot();
        expect(recovered.state).toBe(HOOK_STATES.RUNNING);
        expect(recovered.runtime_errors[0].resolved).toBe(true);
        expect(harness.intervals).toHaveLength(1);
    });

    it('stays in ERROR when automatic recovery is disabled, then resumes manually', () => {
        const harness = createHarness();
        const { engine } = harness;
        harness.queueRandom(0.99);

        engine.start({ error_rate: 100, auto_recover: false });
        harness.tick();
        expect(engine.readState()).toBe(HOOK_STATES.ERROR);
        expect(harness.timeouts).toHaveLength(0);

        engine.resume();
        expect(engine.readState()).toBe(HOOK_STATES.RUNNING);
    });

    it('records manual outcomes with labels and stable ids', () => {
        const { engine } = createHarness();
        engine.start();

        const recorded = engine.recordOutcome('failure', 'manual check');

        expect(recorded.outcome).toBe('failure');
        expect(recorded.label).toBe('manual check');
        expect(recorded.source).toBe('manual');
        expect(recorded.id).toMatch(/-evt-0001$/);
        expect(engine.getStatistics().unsuccessful).toBe(1);
    });

    it('resets to IDLE and clears history and counters', () => {
        const harness = createHarness();
        const { engine } = harness;

        engine.start();
        harness.tick();
        engine.reset();

        const snapshot = engine.getSnapshot();
        expect(snapshot.state).toBe(HOOK_STATES.IDLE);
        expect(snapshot.history).toHaveLength(0);
        expect(snapshot.total_events).toBe(0);
        expect(harness.intervals).toHaveLength(0);
    });

    it('notifies subscribers on every state change', () => {
        const { engine } = createHarness();
        const listener = jest.fn();
        const unsubscribe = engine.subscribe(listener);

        engine.start();
        engine.pause();
        unsubscribe();
        engine.stop();

        expect(listener).toHaveBeenCalledTimes(3);
    });
});
