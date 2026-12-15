import { createVirtualHookInterface } from '../interpreter-interface';
import { getVirtualHookEngine } from '../index';

/**
 * Covers the synchronous bridge generated Blockly code talks to inside the
 * js-interpreter (the interpreter injects exactly these methods).
 */
describe('Virtual Hook interpreter interface', () => {
    beforeEach(() => {
        getVirtualHookEngine().initialize({ interval_ms: 1000, success_rate: 100, max_events: 0 });
    });

    afterEach(() => {
        getVirtualHookEngine().destroy();
    });

    it('drives the authoritative state through every transition', () => {
        const api = createVirtualHookInterface();

        expect(api.readState()).toBe('IDLE');
        expect(api.start()).toBe('RUNNING');
        expect(api.pause()).toBe('PAUSED');
        expect(api.resume()).toBe('RUNNING');
        expect(api.stop()).toBe('STOPPED');
        expect(api.reset()).toBe('IDLE');
    });

    it('applies the configuration passed by the initialize block', () => {
        const api = createVirtualHookInterface();

        api.initialize({ interval_ms: 250, success_rate: 40, max_events: 5 });

        const config = getVirtualHookEngine().manager.getConfig();
        expect(config.interval_ms).toBe(250);
        expect(config.success_rate).toBe(40);
        expect(config.max_events).toBe(5);
    });

    it('records an outcome and returns its consistent event id', () => {
        const api = createVirtualHookInterface();
        api.start();

        const id = api.recordOutcome('failure', 'manual check');

        expect(id).toMatch(/-evt-0001$/);
        expect(getVirtualHookEngine().getStatistics().unsuccessful).toBe(1);
    });

    it('formats the statistics line for the journal', () => {
        const api = createVirtualHookInterface();
        api.start();

        expect(api.statisticsText()).toContain('Virtual Hook [RUNNING]');
        expect(api.statisticsText()).toContain('events=0');
    });
});
