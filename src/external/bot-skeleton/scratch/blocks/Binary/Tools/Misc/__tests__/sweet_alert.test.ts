export {};

// The block module pulls the shared blockly context-menu helpers, which reach the
// bot stores; only the block/generator definitions matter here.
jest.mock('@/external/bot-skeleton/scratch/utils', () => ({
    modifyContextMenu: jest.fn(),
    emptyTextValidator: jest.fn(),
}));
jest.mock('@/external/bot-skeleton/constants/config', () => ({
    config: () => ({ lists: { NOTIFICATION_TYPE: [['green', 'success']] } }),
}));

type TFakeGenerator = {
    forBlock: Record<string, (...args: unknown[]) => unknown>;
    ORDER_ATOMIC: number;
    valueToCode: jest.Mock;
};

const createFakeBlockly = () => {
    const generator: TFakeGenerator = {
        forBlock: {},
        ORDER_ATOMIC: 0,
        valueToCode: jest.fn(() => '"hello"'),
    };

    (window as unknown as Record<string, unknown>).Blockly = {
        Blocks: {},
        Colours: {
            Special3: { colour: '#dbe4ff', colourSecondary: '#eef2ff', colourTertiary: '#4f46e5' },
        },
        Categories: { Miscellaneous: 'misc' },
        JavaScript: { javascriptGenerator: generator },
    };

    return generator;
};

describe('SweetAlert notification block', () => {
    let generator: TFakeGenerator;

    beforeEach(() => {
        jest.resetModules();
        generator = createFakeBlockly();
        // eslint-disable-next-line global-require
        require('../sweet_alert');
    });

    it('registers the block and its generator', () => {
        const blocks = (window as unknown as { Blockly: { Blocks: Record<string, { meta: Function }> } }).Blockly
            .Blocks;

        expect(blocks.sweet_alert).toBeDefined();
        expect(typeof generator.forBlock.sweet_alert).toBe('function');
        expect(blocks.sweet_alert.meta().display_name).toBe('SweetAlert notification');
    });

    it('generates a Bot.sweetAlert call with the chosen notification colour', () => {
        const block = { getFieldValue: () => 'warn' };

        const code = generator.forBlock.sweet_alert(block);

        expect(code).toBe("Bot.sweetAlert({ className: 'journal__text--warn', message: \"hello\" });\n");
    });

    it('falls back to an empty message when the input is missing', () => {
        generator.valueToCode = jest.fn(() => '');
        const block = { getFieldValue: () => 'success' };

        const code = generator.forBlock.sweet_alert(block);

        expect(code).toContain("className: 'journal__text--success'");
        expect(code).toContain('empty message');
    });
});
