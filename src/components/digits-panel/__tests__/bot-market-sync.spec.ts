import { api_base } from '@/external/bot-skeleton';
// eslint-disable-next-line import/first
import { syncBotMarket } from '../bot-market-sync';

jest.mock('@/external/bot-skeleton', () => ({
    api_base: { active_symbols: [] },
}));

const volatility = (symbol: string, display_name: string) => ({
    market: 'synthetic_index',
    market_display_name: 'Synthetic Indices',
    submarket: 'random_index',
    submarket_display_name: 'Continuous Indices',
    symbol,
    display_name,
});

const createWorkspace = () => {
    const fields: Record<string, { updateOptions: jest.Mock }> = {
        MARKET_LIST: { updateOptions: jest.fn() },
        SUBMARKET_LIST: { updateOptions: jest.fn() },
        SYMBOL_LIST: { updateOptions: jest.fn() },
    };
    const block = {
        type: 'trade_definition_market',
        getFieldValue: () => 'random_index',
        setFieldValue: jest.fn(),
        getChildByType: () => null,
        getField: (name: string) => fields[name] ?? null,
    };

    return { workspace: { getAllBlocks: () => [block] }, block, fields };
};

describe('Digits dialog → Bot Builder market', () => {
    beforeEach(() => {
        (api_base as unknown as { active_symbols: unknown[] }).active_symbols = [
            volatility('1HZ30V', 'Volatility 30 (1s) Index'),
            volatility('R_50', 'Volatility 50 Index'),
        ];
        (window as unknown as { Blockly: unknown }).Blockly = {
            Events: { getGroup: () => '', setGroup: jest.fn() },
        };
    });

    afterEach(() => {
        delete (window as unknown as { Blockly?: unknown }).Blockly;
    });

    it('does nothing without a Bot Builder workspace', () => {
        expect(syncBotMarket('1HZ30V')).toBe(false);
    });

    it('writes the chosen volatility index into the bot market block', () => {
        const { workspace, fields } = createWorkspace();
        (window as unknown as { Blockly: { derivWorkspace?: unknown } }).Blockly.derivWorkspace = workspace;

        expect(syncBotMarket('1HZ30V')).toBe(true);

        expect(fields.SYMBOL_LIST.updateOptions).toHaveBeenCalledWith(
            [
                ['Volatility 30 (1s) Index', '1HZ30V'],
                ['Volatility 50 Index', 'R_50'],
            ],
            { default_value: '1HZ30V' }
        );
        expect(fields.SUBMARKET_LIST.updateOptions).toHaveBeenCalledWith([['Continuous Indices', 'random_index']], {
            default_value: 'random_index',
        });
    });
});
