// The block modules pull the shared blockly context-menu helpers, which reach the
// bot stores; only the block/generator definitions matter here.
jest.mock('@/external/bot-skeleton/scratch/utils', () => ({ modifyContextMenu: jest.fn() }));

const DIGITS_BLOCK_TYPES = ['digits_last_digits', 'digits_condition', 'digits_entry'];

type TFakeGenerator = {
    forBlock: Record<string, (...args: unknown[]) => unknown>;
    valueToCode: (...args: unknown[]) => string;
    ORDER_ATOMIC: number;
};

const createFakeBlockly = () => {
    const generator: TFakeGenerator = { forBlock: {}, valueToCode: () => '', ORDER_ATOMIC: 0 };

    (window as unknown as Record<string, unknown>).Blockly = {
        Blocks: {},
        Colours: {
            Digits: { colour: '#ffe7c2', colourSecondary: '#fff3e0', colourTertiary: '#b45309' },
        },
        Categories: { Digits: 'digits' },
        OUTPUT_SHAPE_ROUND: 2,
        JavaScript: { javascriptGenerator: generator },
    };

    return generator;
};

const fakeBlock = (values: Record<string, string>) => ({
    getFieldValue: (name: string) => values[name] ?? null,
});

describe('Digits blocks', () => {
    let generator: TFakeGenerator;

    beforeEach(() => {
        jest.resetModules();
        generator = createFakeBlockly();
        // eslint-disable-next-line global-require
        require('@/external/bot-skeleton/scratch/blocks/Digits');
    });

    it('registers every Digits block in the Digits category', () => {
        const blocks = (window as unknown as { Blockly: { Blocks: Record<string, { definition: Function }> } }).Blockly
            .Blocks;

        DIGITS_BLOCK_TYPES.forEach(type => {
            expect(blocks[type]).toBeDefined();
            expect(typeof generator.forBlock[type]).toBe('function');
            expect(blocks[type].definition().category).toBe('digits');
        });
    });

    it('generates the last-digits journal message', () => {
        const code = generator.forBlock.digits_last_digits(fakeBlock({ DIGIT_COUNT: '5' })) as string;

        expect(code).toContain('Bot.getLastDigitList()');
        expect(code).toContain("Bot.notify({ className: 'journal__text'");
        expect(code).toContain('Math.min(5');
    });

    it('generates the Digits condition analysis for the chosen barrier', () => {
        const code = generator.forBlock.digits_condition(
            fakeBlock({ BARRIER: 'under8', THRESHOLD: '10.3', WINDOW: '1000' })
        ) as string;

        expect(code).toContain("barrier: 'under8'");
        expect(code).toContain('threshold: 10.3');
        expect(code).toContain('window: 1000');
        expect(code).toContain('Digits.analyze');
        expect(code).toContain('Digits.ready()');
        expect(code).toContain('_digits_message');
    });

    it('returns the shared entry readiness as a Boolean value', () => {
        expect(generator.forBlock.digits_entry(fakeBlock({}))).toEqual(['Digits.ready()', 0]);
    });

    it('generates every money setting as a variable before applying it', () => {
        const code = generator.forBlock.digits_set_stake(fakeBlock({ VALUE: '0.5' })) as string;

        expect(code).toContain('var digits_stake = 0.5;');
        expect(code).toContain('Digits.stake(digits_stake);');
    });

    it('classifies a settled result from the contract and alerts only at take profit', () => {
        const code = generator.forBlock.digits_after_trade(fakeBlock({})) as string;

        expect(code).toContain('var _digits_profit = Bot.readDetails(4);');
        expect(code).toContain('var _digits_is_virtual = Bot.isVirtual();');
        expect(code).toContain('Digits.result(_digits_profit, _digits_is_virtual)');
        expect(code).toContain('if (Digits.stopped())');
        expect(code).toContain('Bot.sweetAlert');
        expect(code).toContain('Bot.isTradeAgain(true)');
    });
});

export {};
