export {};

// The block modules pull the shared blockly context-menu helpers, which reach the
// bot stores; only the block/generator definitions matter here.
jest.mock('@/external/bot-skeleton/scratch/utils', () => ({ modifyContextMenu: jest.fn() }));

const HOOK_BLOCK_TYPES = [
    'virtual_hook',
    'virtual_hook_condition',
    'virtual_hook_outcome',
    'virtual_hook_fixed_count',
    'virtual_hook_hybrid',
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
        valueToCode: jest.fn(() => 'Bot.getLastDigit() === 5'),
    };

    (window as unknown as Record<string, unknown>).Blockly = {
        Blocks: {},
        Colours: {
            VirtualHook: { colour: '#dbe4ff', colourSecondary: '#eef2ff', colourTertiary: '#4f46e5' },
        },
        Categories: { VirtualHook: 'analysis_logic' },
        JavaScript: { javascriptGenerator: generator },
    };

    return generator;
};

const fakeBlock = (values: Record<string, string>) => ({
    getFieldValue: (name: string) => values[name] ?? null,
});

describe('Virtual Hook blocks', () => {
    let generator: TFakeGenerator;

    beforeEach(() => {
        jest.resetModules();
        generator = createFakeBlockly();
        // eslint-disable-next-line global-require
        require('@/external/bot-skeleton/scratch/blocks/VirtualHook');
    });

    it('registers every hook block in the Analysis Logic category', () => {
        const blocks = (window as unknown as { Blockly: { Blocks: Record<string, { definition: Function }> } }).Blockly
            .Blocks;

        HOOK_BLOCK_TYPES.forEach(type => {
            expect(blocks[type]).toBeDefined();
            expect(typeof generator.forBlock[type]).toBe('function');

            const definition = blocks[type].definition();
            expect(definition.category).toBe('analysis_logic');
            expect(definition.previousStatement).toBeNull();
            expect(definition.nextStatement).toBeNull();
        });
    });

    it('generates the simple hook configuration', () => {
        const code = generator.forBlock.virtual_hook(
            fakeBlock({ ENABLED: 'TRUE', START_MODE: 'virtual', ENTER_AFTER_LOSSES: '2', RETURN_AFTER_WINS: '1' })
        );

        expect(code).toContain("kind: 'simple'");
        expect(code).toContain('enabled: true');
        expect(code).toContain("start_mode: 'virtual'");
        expect(code).toContain('enter_after_actual_losses: 2');
        expect(code).toContain('return_after_consecutive_wins: 1');
    });

    it('generates the condition hook with its connected Boolean', () => {
        const code = generator.forBlock.virtual_hook_condition(
            fakeBlock({ ENABLED: 'TRUE', START_MODE: 'real', ENTER_AFTER_LOSSES: '1' })
        );

        expect(generator.valueToCode).toHaveBeenCalledWith(expect.anything(), 'CONDITION', 99);
        expect(code).toContain("kind: 'condition'");
        expect(code).toContain('condition: !!(Bot.getLastDigit() === 5)');
    });

    it('generates the outcome hook rule, target, window and pattern', () => {
        const code = generator.forBlock.virtual_hook_outcome(
            fakeBlock({
                ENABLED: 'TRUE',
                START_MODE: 'real',
                ENTER_AFTER_LOSSES: '1',
                RETURN_RULE: 'pattern',
                TARGET: '2',
                WINDOW: '3',
                PATTERN: 'llw',
            })
        );

        expect(code).toContain("return_rule: 'pattern'");
        expect(code).toContain('target: 2');
        expect(code).toContain('window: 3');
        expect(code).toContain("pattern: 'LLW'");
    });

    it('generates the fixed count and hybrid hooks', () => {
        const fixed = generator.forBlock.virtual_hook_fixed_count(
            fakeBlock({ ENABLED: 'FALSE', START_MODE: 'real', ENTER_AFTER_LOSSES: '1', VIRTUAL_TRADES: '3' })
        );
        const hybrid = generator.forBlock.virtual_hook_hybrid(
            fakeBlock({
                ENABLED: 'TRUE',
                START_MODE: 'virtual',
                ENTER_AFTER_LOSSES: '1',
                VIRTUAL_TRADES: '4',
                COMBINE: 'OR',
            })
        );

        expect(fixed).toContain("kind: 'fixed_count'");
        expect(fixed).toContain('enabled: false');
        expect(fixed).toContain('virtual_trades_before_real: 3');
        expect(hybrid).toContain("kind: 'hybrid'");
        expect(hybrid).toContain("combine: 'OR'");
        expect(hybrid).toContain('virtual_trade_count: 4');
    });
});
