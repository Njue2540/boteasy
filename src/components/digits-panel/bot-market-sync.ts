import { api_base } from '@/external/bot-skeleton';
import type { BlocklyBlock } from '@/types/blockly.types';

/**
 * Mirrors the market picked in the Digits dialog onto the Bot Builder strategy.
 *
 * The Digits panel watches its own tick stream, while the bot trades the market
 * set in the "Trade parameters" market block. Selecting a volatility index in
 * the dialog writes it into that block, so the bot follows the market shown in
 * the panel instead of staying on whatever it was loaded with.
 */

const SYNTHETIC_MARKET = 'synthetic_index';
const SYNTHETIC_SUBMARKET = 'random_index';

type TActiveSymbol = {
    market?: string;
    market_display_name?: string;
    submarket?: string;
    submarket_display_name?: string;
    symbol?: string;
    underlying_symbol?: string;
    display_name?: string;
};

type TDropdownOptions = Array<[string, string]>;

type TMarketField = {
    updateOptions?: (options: TDropdownOptions, config?: Record<string, unknown>) => void;
};

type TMarketBlock = BlocklyBlock & {
    getField?: (name: string) => TMarketField | null;
};

const toOptions = (values: Map<string, string>): TDropdownOptions =>
    [...values.entries()].map(([value, label]) => [label, value]);

/** Builds the synthetic-index dropdown options from the loaded active symbols. */
const buildOptions = (symbols: TActiveSymbol[]) => {
    const markets = new Map<string, string>();
    const submarkets = new Map<string, string>();
    const indices = new Map<string, string>();

    symbols.forEach(item => {
        if (item.market) markets.set(item.market, item.market_display_name ?? item.market);
        if (item.submarket !== SYNTHETIC_SUBMARKET) return;

        submarkets.set(item.submarket, item.submarket_display_name ?? item.submarket);
        const code = item.symbol ?? item.underlying_symbol;
        if (code) indices.set(code, item.display_name ?? code);
    });

    return { markets: toOptions(markets), submarkets: toOptions(submarkets), indices: toOptions(indices) };
};

/** Returns false when there is no Bot Builder strategy to update. */
export const syncBotMarket = (symbol: string): boolean => {
    const workspace = window.Blockly?.derivWorkspace;
    const market_block = workspace?.getAllBlocks?.().find(block => block.type === 'trade_definition_market') as
        | TMarketBlock
        | undefined;
    if (!workspace || !market_block) return false;

    const symbols = (api_base?.active_symbols ?? []) as TActiveSymbol[];
    const { markets, submarkets, indices } = buildOptions(symbols);

    try {
        const previous_group = window.Blockly.Events.getGroup();
        window.Blockly.Events.setGroup('digits-market-sync');

        if (markets.length) {
            market_block.getField?.('MARKET_LIST')?.updateOptions?.(markets, { default_value: SYNTHETIC_MARKET });
        }
        if (submarkets.length) {
            market_block
                .getField?.('SUBMARKET_LIST')
                ?.updateOptions?.(submarkets, { default_value: SYNTHETIC_SUBMARKET });
        }
        if (indices.length) {
            market_block.getField?.('SYMBOL_LIST')?.updateOptions?.(indices, { default_value: symbol });
        } else {
            market_block.setFieldValue(symbol, 'SYMBOL_LIST');
        }

        window.Blockly.Events.setGroup(previous_group);
        return true;
    } catch {
        return false;
    }
};
