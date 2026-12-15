import fs from 'fs';
import path from 'path';

// The block modules pull the shared blockly context-menu helpers, which reach the
// bot stores; only the block/generator definitions matter here.
jest.mock('@/external/bot-skeleton/scratch/utils', () => ({ modifyContextMenu: jest.fn() }));

const HOOK_BLOCK_TYPES = [
    'virtual_hook_initialize',
    'virtual_hook_start',
    'virtual_hook_pause',
    'virtual_hook_resume',
    'virtual_hook_stop',
    'virtual_hook_reset',
    'virtual_hook_read_state',
    'virtual_hook_record_outcome',
    'virtual_hook_statistics',
];

type TFakeGenerator = {
    forBlock: Record<string, (...args: unknown[]) => unknown>;
    ORDER_ATOMIC: number;
    ORDER_NONE: number;
    valueToCode: jest.Mock;
};

const createFakeBlockly = () => {
    const generator: TFakeGenerator = {
        forBlock: {},
        ORDER_ATOMIC: 0,
        ORDER_NONE: 99,
        valueToCode: jest.fn(() => "'manual check'"),
    };

    (window as unknown as Record<string, unknown>).Blockly = {
        Blocks: {},
        Colours: {
            VirtualHook: { colour: '#dbe4ff', colourSecondary: '#eef2ff', colourTertiary: '#4f46e5' },
        },
        Categories: { VirtualHook: 'virtual_hook' },
        OUTPUT_SHAPE_ROUND: 2,
        JavaScript: { javascriptGenerator: generator },
    };

    return generator;
};

describe('Virtual Hook blocks', () => {
    let generator: TFakeGenerator;
    let helpers: { assertVirtualHookGenerators: () => void; VIRTUAL_HOOK_BLOCK_TYPES: string[] };

    beforeAll(() => {
        generator = createFakeBlockly();
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        helpers = require('@/external/bot-skeleton/scratch/blocks/VirtualHook/helpers');
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        require('@/external/bot-skeleton/scratch/blocks/VirtualHook');
    });

    const blocks = () => (window as unknown as { Blockly: { Blocks: Record<string, any> } }).Blockly.Blocks;

    it('registers every hook block with a valid definition', () => {
        expect(helpers.VIRTUAL_HOOK_BLOCK_TYPES).toEqual(HOOK_BLOCK_TYPES);

        HOOK_BLOCK_TYPES.forEach(type => {
            const definition = blocks()[type];
            expect(definition).toBeDefined();
            expect(typeof definition.init).toBe('function');
            expect(typeof definition.definition).toBe('function');

            const json = definition.definition();
            expect(json.tooltip).toBeTruthy();
            expect(json.colour).toBe('#dbe4ff');
            expect(json.category).toBe('virtual_hook');
        });
    });

    it('uses unique block types with the expected connection shapes', () => {
        expect(new Set(HOOK_BLOCK_TYPES).size).toBe(HOOK_BLOCK_TYPES.length);

        const statement_blocks = HOOK_BLOCK_TYPES.filter(type => type !== 'virtual_hook_read_state');
        statement_blocks.forEach(type => {
            const json = blocks()[type].definition();
            expect(json.previousStatement).toBeNull();
            expect(json.nextStatement).toBeNull();
            expect(json.output).toBeUndefined();
        });

        const read_state = blocks().virtual_hook_read_state.definition();
        expect(read_state.output).toBe('String');
        expect(read_state.previousStatement).toBeUndefined();
    });

    it('exposes fields and inputs the generators rely on', () => {
        const initialize = blocks().virtual_hook_initialize.definition();
        expect(initialize.args0.map((arg: { name: string }) => arg.name)).toEqual([
            'INTERVAL_MS',
            'SUCCESS_RATE',
            'MAX_EVENTS',
        ]);

        const record_outcome = blocks().virtual_hook_record_outcome.definition();
        expect(record_outcome.args0[0].name).toBe('OUTCOME');
        expect(record_outcome.args0[1].type).toBe('input_value');
        expect(record_outcome.args0[1].name).toBe('LABEL');
    });

    it('registers a JavaScript generator for every hook block', () => {
        HOOK_BLOCK_TYPES.forEach(type => {
            expect(typeof generator.forBlock[type]).toBe('function');
        });
        expect(() => helpers.assertVirtualHookGenerators()).not.toThrow();
    });

    it('generates the expected JavaScript', () => {
        const field_block = (values: Record<string, string>) => ({ getFieldValue: (name: string) => values[name] });

        expect(generator.forBlock.virtual_hook_start({})).toBe('VirtualHook.start();\n');
        expect(generator.forBlock.virtual_hook_pause({})).toBe('VirtualHook.pause();\n');
        expect(generator.forBlock.virtual_hook_resume({})).toBe('VirtualHook.resume();\n');
        expect(generator.forBlock.virtual_hook_stop({})).toBe('VirtualHook.stop();\n');
        expect(generator.forBlock.virtual_hook_reset({})).toBe('VirtualHook.reset();\n');
        expect(generator.forBlock.virtual_hook_statistics({})).toBe('console.log(VirtualHook.statisticsText());\n');

        expect(
            generator.forBlock.virtual_hook_initialize(
                field_block({ INTERVAL_MS: '250', SUCCESS_RATE: '65', MAX_EVENTS: '0' })
            )
        ).toBe('VirtualHook.initialize({ interval_ms: 250, success_rate: 65, max_events: 0 });\n');

        expect(generator.forBlock.virtual_hook_read_state({})).toEqual(['VirtualHook.readState()', 0]);

        expect(
            generator.forBlock.virtual_hook_record_outcome({
                getFieldValue: () => 'failure',
            })
        ).toBe("VirtualHook.recordOutcome('failure', 'manual check');\n");
    });

    it('reports missing generators with the offending block type', () => {
        const original = generator.forBlock.virtual_hook_stop;
        delete generator.forBlock.virtual_hook_stop;

        expect(() => helpers.assertVirtualHookGenerators()).toThrow(
            'Missing JavaScript generator for block type(s): virtual_hook_stop'
        );

        generator.forBlock.virtual_hook_stop = original;
    });

    it('keeps saved workspace XML loadable (all hook block types are registered)', () => {
        const xml = `<xml><block type="virtual_hook_initialize">
            <next><block type="virtual_hook_start"><next><block type="virtual_hook_statistics" /></next></block></next>
        </block></xml>`;

        const types = [...xml.matchAll(/type="([^"]+)"/g)].map(match => match[1]);
        expect(types.length).toBeGreaterThan(0);
        types.forEach(type => expect(blocks()[type]).toBeDefined());
    });

    it('lists only registered block types in the toolbox', () => {
        const toolbox = fs.readFileSync(
            path.join(process.cwd(), 'src/pages/bot-builder/toolbox/toolbox-items.tsx'),
            'utf8'
        );
        const referenced = [...new Set([...toolbox.matchAll(/type='(virtual_hook_[a-z_]+)'/g)].map(match => match[1]))];

        expect(referenced.sort()).toEqual([...HOOK_BLOCK_TYPES].sort());
        referenced.forEach(type => expect(blocks()[type]).toBeDefined());
    });
});
