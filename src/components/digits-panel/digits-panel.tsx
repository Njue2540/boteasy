import React from 'react';
import classNames from 'classnames';
import { observer } from 'mobx-react-lite';
import { api_base } from '@/external/bot-skeleton';
import { localize } from '@deriv-com/translations';
import './digits-panel.scss';

type TDigitsMarket = {
    symbol: string;
    display_name: string;
};

const FALLBACK_MARKETS: TDigitsMarket[] = [
    { symbol: 'R_10', display_name: 'Volatility 10 Index' },
    { symbol: 'R_25', display_name: 'Volatility 25 Index' },
    { symbol: 'R_50', display_name: 'Volatility 50 Index' },
    { symbol: 'R_75', display_name: 'Volatility 75 Index' },
    { symbol: 'R_100', display_name: 'Volatility 100 Index' },
    { symbol: '1HZ10V', display_name: 'Volatility 10 (1s) Index' },
    { symbol: '1HZ25V', display_name: 'Volatility 25 (1s) Index' },
    { symbol: '1HZ50V', display_name: 'Volatility 50 (1s) Index' },
    { symbol: '1HZ75V', display_name: 'Volatility 75 (1s) Index' },
    { symbol: '1HZ100V', display_name: 'Volatility 100 (1s) Index' },
];

const VOLATILITY_SYMBOL = /^(R_(10|25|50|75|100)|1HZ(10|25|50|75|100)V)$/;

const getVolatilityMarkets = (): TDigitsMarket[] => {
    const symbols = (api_base?.active_symbols ?? []) as Array<{
        symbol?: string;
        underlying_symbol?: string;
        display_name?: string;
    }>;

    const markets = symbols
        .map(symbol => ({
            symbol: symbol.symbol ?? symbol.underlying_symbol ?? '',
            display_name: symbol.display_name ?? '',
        }))
        .filter(market => VOLATILITY_SYMBOL.test(market.symbol) && market.display_name);

    if (!markets.length) return FALLBACK_MARKETS;

    const order = FALLBACK_MARKETS.map(market => market.symbol);
    return markets.sort((a, b) => order.indexOf(a.symbol) - order.indexOf(b.symbol));
};

const lastDigitOf = (price: number, pip_size: number) => {
    const factor = 10 ** Math.max(0, pip_size);
    const scaled = Math.round(price * factor);
    return Math.abs(scaled) % 10;
};

const DigitsPanel = observer(() => {
    const [is_open, setOpen] = React.useState(false);
    const [is_locked, setLocked] = React.useState(false);
    const [symbol, setSymbol] = React.useState('R_50');
    const [percentages, setPercentages] = React.useState<number[]>(Array(10).fill(0));
    const [tick_count, setTickCount] = React.useState(0);
    const markets = React.useMemo(() => getVolatilityMarkets(), [is_open]);

    const selected_market = markets.find(market => market.symbol === symbol) ?? markets[0];

    React.useEffect(() => {
        if (!is_open || is_locked) return;

        let cancelled = false;

        const load = async () => {
            const api = (api_base?.api as unknown) as {
                send?: (request: unknown) => Promise<unknown>;
            } | null;
            if (!api?.send) return;

            try {
                const response = (await api.send({
                    ticks_history: symbol,
                    count: 1000,
                    end: 'latest',
                    style: 'ticks',
                })) as { history?: { prices?: number[] } };
                const prices = response?.history?.prices ?? [];
                if (cancelled || !prices.length) return;

                const pip_sizes = (api_base as unknown as { pip_sizes?: Record<string, number> })?.pip_sizes;
                const pip_size = Number(pip_sizes?.[symbol] ?? 2);
                const counts = Array(10).fill(0);
                prices.forEach(price => {
                    counts[lastDigitOf(price, pip_size)] += 1;
                });

                setPercentages(counts.map(count => (count / prices.length) * 100));
                setTickCount(prices.length);
            } catch {
                // Market may be closed or the socket still connecting; keep the last values.
            }
        };

        load();
        const interval = setInterval(load, 3000);

        return () => {
            cancelled = true;
            clearInterval(interval);
        };
    }, [is_open, is_locked, symbol]);

    const highest = percentages.indexOf(Math.max(...percentages));
    const lowest = percentages.indexOf(Math.min(...percentages));
    const has_data = tick_count > 0;

    return (
        <>
            <button
                type='button'
                className='digits-fab'
                onClick={() => setOpen(true)}
                aria-label={localize('Open Digits panel')}
            >
                <span className='digits-fab__icon' aria-hidden='true'>
                    <i />
                    <i />
                    <i />
                </span>
                <span className='digits-fab__label'>{localize('Digits')}</span>
            </button>

            {is_open && (
                <div className='digits-overlay' role='presentation' onClick={() => setOpen(false)}>
                    <section
                        className='digits-panel'
                        role='dialog'
                        aria-modal='true'
                        aria-label={localize('Digits')}
                        onClick={event => event.stopPropagation()}
                    >
                        <header className='digits-panel__head'>
                            <span className='digits-panel__dot' aria-hidden='true' />
                            <div className='digits-panel__title-group'>
                                <h2 className='digits-panel__title'>
                                    {selected_market?.display_name ?? localize('Volatility Index')}
                                </h2>
                                <p className='digits-panel__subtitle'>
                                    {has_data
                                        ? `${is_locked ? localize('LOCKED') : localize('LIVE')} · ${tick_count} ${localize('TICKS')}`
                                        : localize('Loading ticks…')}
                                </p>
                            </div>
                        </header>

                        <div className='digits-panel__controls'>
                            <select
                                className='digits-panel__select'
                                value={selected_market?.symbol ?? symbol}
                                onChange={event => setSymbol(event.target.value)}
                                aria-label={localize('Select volatility market')}
                            >
                                {markets.map(market => (
                                    <option key={market.symbol} value={market.symbol}>
                                        {market.display_name}
                                    </option>
                                ))}
                            </select>
                            <button
                                type='button'
                                className={classNames('digits-panel__lock', {
                                    'digits-panel__lock--active': is_locked,
                                })}
                                onClick={() => setLocked(locked => !locked)}
                            >
                                {is_locked ? localize('Locked') : localize('Lock')}
                            </button>
                            <button
                                type='button'
                                className='digits-panel__close'
                                onClick={() => setOpen(false)}
                                aria-label={localize('Close Digits panel')}
                            >
                                ✕
                            </button>
                        </div>

                        <div className='digits-panel__grid'>
                            {percentages.map((percentage, digit) => (
                                <div key={digit} className='digits-panel__cell'>
                                    <div
                                        className={classNames('digits-panel__digit', {
                                            'digits-panel__digit--above': percentage >= 10,
                                            'digits-panel__digit--below': percentage < 10,
                                            'digits-panel__digit--high': has_data && digit === highest,
                                            'digits-panel__digit--low': has_data && digit === lowest,
                                        })}
                                    >
                                        <span className='digits-panel__digit-value'>{digit}</span>
                                        <span className='digits-panel__digit-pct'>
                                            {has_data ? `${percentage.toFixed(1)}%` : '—'}
                                        </span>
                                    </div>
                                    {has_data && digit === highest && (
                                        <span className='digits-panel__marker' aria-hidden='true' />
                                    )}
                                </div>
                            ))}
                        </div>
                    </section>
                </div>
            )}
        </>
    );
});

export default DigitsPanel;
