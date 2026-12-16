import React from 'react';
import classNames from 'classnames';
import { observer } from 'mobx-react-lite';
import { getDigitsAnalysis } from '@/digits/digits-engine';
import { getDigitsMoney } from '@/digits/money-management';
import { api_base } from '@/external/bot-skeleton';
import { useStore } from '@/hooks/useStore';
import { localize } from '@deriv-com/translations';
import { syncBotMarket } from './bot-market-sync';
import './digits-panel.scss';

type TDigitsMarket = {
    symbol: string;
    display_name: string;
};

type TPoint = {
    x: number;
    y: number;
};

type TSize = {
    width: number;
    height: number;
};

type TDragSession = {
    pointer_id: number;
    start_x: number;
    start_y: number;
    origin: TPoint;
    size: TSize;
    moved: boolean;
};

const FAB_POSITION_KEY = 'digits_fab_position';
const PANEL_POSITION_KEY = 'digits_panel_position';
const EDGE_MARGIN = 8;
const DRAG_THRESHOLD = 4;
/** Digits kept for the "last N digits" strip (the largest N it can show). */
const HISTORY_LIMIT = 50;
const HISTORY_OPTIONS = [10, 20, 50];

const FALLBACK_MARKETS: TDigitsMarket[] = [
    { symbol: 'R_10', display_name: 'Volatility 10 Index' },
    { symbol: 'R_25', display_name: 'Volatility 25 Index' },
    { symbol: 'R_50', display_name: 'Volatility 50 Index' },
    { symbol: 'R_75', display_name: 'Volatility 75 Index' },
    { symbol: 'R_100', display_name: 'Volatility 100 Index' },
    { symbol: '1HZ10V', display_name: 'Volatility 10 (1s) Index' },
    { symbol: '1HZ25V', display_name: 'Volatility 25 (1s) Index' },
    { symbol: '1HZ30V', display_name: 'Volatility 30 (1s) Index' },
    { symbol: '1HZ50V', display_name: 'Volatility 50 (1s) Index' },
    { symbol: '1HZ75V', display_name: 'Volatility 75 (1s) Index' },
    { symbol: '1HZ90V', display_name: 'Volatility 90 (1s) Index' },
    { symbol: '1HZ100V', display_name: 'Volatility 100 (1s) Index' },
];

const VOLATILITY_SYMBOL = /^(R_(10|25|50|75|100)|1HZ(10|25|30|50|75|90|100)V)$/;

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

const readPosition = (key: string): TPoint | null => {
    try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as TPoint;
        if (Number.isFinite(parsed?.x) && Number.isFinite(parsed?.y)) return parsed;
    } catch {
        // Ignore unreadable stored positions and fall back to the default placement.
    }
    return null;
};

const writePosition = (key: string, position: TPoint | null) => {
    try {
        if (position) window.localStorage.setItem(key, JSON.stringify(position));
        else window.localStorage.removeItem(key);
    } catch {
        // Storage can be unavailable (private mode); dragging still works for this session.
    }
};

const clampToViewport = (position: TPoint, size: TSize): TPoint => {
    const max_x = Math.max(EDGE_MARGIN, window.innerWidth - size.width - EDGE_MARGIN);
    const max_y = Math.max(EDGE_MARGIN, window.innerHeight - size.height - EDGE_MARGIN);

    return {
        x: Math.min(Math.max(position.x, EDGE_MARGIN), max_x),
        y: Math.min(Math.max(position.y, EDGE_MARGIN), max_y),
    };
};

const DigitsPanel = observer(() => {
    const [is_open, setOpen] = React.useState(false);
    const [is_locked, setLocked] = React.useState(false);
    const [symbol, setSymbol] = React.useState('R_50');
    const [percentages, setPercentages] = React.useState<number[]>(Array(10).fill(0));
    const [tick_count, setTickCount] = React.useState(0);
    const [last_digit, setLastDigit] = React.useState<number | null>(null);
    const [quote, setQuote] = React.useState<{ current: number; previous: number } | null>(null);
    const [api_tick, setApiTick] = React.useState(0);
    const [fab_position, setFabPosition] = React.useState<TPoint | null>(() => readPosition(FAB_POSITION_KEY));
    const [panel_position, setPanelPosition] = React.useState<TPoint | null>(() => readPosition(PANEL_POSITION_KEY));
    const [is_dragging_fab, setDraggingFab] = React.useState(false);
    const [is_dragging_panel, setDraggingPanel] = React.useState(false);
    const [recent_digits, setRecentDigits] = React.useState<number[]>([]);
    const [history_size, setHistorySize] = React.useState(HISTORY_OPTIONS[1]);
    const [money, setMoney] = React.useState(() => getDigitsMoney());
    const [analysis, setAnalysis] = React.useState(() => getDigitsAnalysis());

    // The panel can mount before the root store finishes initialising.
    const run_panel = useStore()?.run_panel;
    const is_running = !!run_panel?.is_running;
    const is_paused = !!run_panel?.is_paused;

    // Stake, prediction and entry live in the Digits engine singletons, so the
    // menu refreshes its snapshot while it is open.
    React.useEffect(() => {
        if (!is_open) return;
        const sync = () => {
            setMoney(getDigitsMoney());
            setAnalysis(getDigitsAnalysis());
        };

        sync();
        const timer = setInterval(sync, 1000);
        return () => clearInterval(timer);
    }, [is_open]);

    const fab_drag = React.useRef<TDragSession | null>(null);
    const fab_moved = React.useRef(false);
    const fab_ref = React.useRef<HTMLButtonElement>(null);
    const panel_drag = React.useRef<TDragSession | null>(null);
    const panel_ref = React.useRef<HTMLElement>(null);
    const fab_position_ref = React.useRef(fab_position);
    const panel_position_ref = React.useRef(panel_position);

    React.useEffect(() => {
        fab_position_ref.current = fab_position;
    }, [fab_position]);

    React.useEffect(() => {
        panel_position_ref.current = panel_position;
    }, [panel_position]);

    // Keep a dragged element reachable when the viewport changes (rotation, resize).
    React.useEffect(() => {
        const keepInView = () => {
            const element = fab_ref.current;
            if (!fab_position || !element) return;
            const rect = element.getBoundingClientRect();
            const clamped = clampToViewport({ x: rect.left, y: rect.top }, { width: rect.width, height: rect.height });
            if (clamped.x !== rect.left || clamped.y !== rect.top) setFabPosition(clamped);
        };

        window.addEventListener('resize', keepInView);
        keepInView();
        return () => window.removeEventListener('resize', keepInView);
    }, [fab_position]);

    React.useEffect(() => {
        if (!is_open || !panel_position || !panel_ref.current) return;
        const rect = panel_ref.current.getBoundingClientRect();
        const clamped = clampToViewport({ x: rect.left, y: rect.top }, { width: rect.width, height: rect.height });
        if (clamped.x !== rect.left || clamped.y !== rect.top) setPanelPosition(clamped);
    }, [is_open]);

    const markets = React.useMemo(() => getVolatilityMarkets(), [is_open]);

    const selected_market = markets.find(market => market.symbol === symbol) ?? markets[0];

    // Live ticker: seed the last 1,000 digits, then follow the tick stream so the
    // strip slides one digit per tick the way Deriv's digits panel does.
    React.useEffect(() => {
        if (!is_open || is_locked) return;

        const api = (api_base?.api as unknown) as {
            send?: (request: unknown) => Promise<unknown>;
            onMessage?: () => { subscribe: (listener: (message: unknown) => void) => { unsubscribe?: () => void } };
        } | null;
        if (!api?.send || !api?.onMessage) return;

        let cancelled = false;
        // Only a stream this panel opened itself may ever be forgotten: the bot
        // shares the same connection, and forgetting its tick stream stops it.
        let subscription_id: string | null = null;
        let owns_stream = false;
        const digits: number[] = [];
        const pip_sizes = (api_base as unknown as { pip_sizes?: Record<string, number> })?.pip_sizes;
        const pip_size = Number(pip_sizes?.[symbol] ?? 2);

        const apply = () => {
            if (!digits.length) return;
            const counts = Array(10).fill(0);
            digits.forEach(digit => {
                counts[digit] += 1;
            });
            setPercentages(counts.map(count => (count / digits.length) * 100));
            setTickCount(digits.length);
            setRecentDigits(digits.slice(-HISTORY_LIMIT));
        };

        const seed = (prices: number[]) => {
            digits.length = 0;
            prices.forEach(price => digits.push(lastDigitOf(Number(price), pip_size)));
            if (digits.length) setLastDigit(digits[digits.length - 1]);
            if (prices.length) {
                setQuote({
                    current: Number(prices[prices.length - 1]),
                    previous: Number(prices[prices.length - 2] ?? prices[prices.length - 1]),
                });
            }
            apply();
        };

        const pushDigit = (digit: number, price: number) => {
            digits.push(digit);
            if (digits.length > 1000) digits.shift();
            setLastDigit(digit);
            setQuote(previous => ({ current: price, previous: previous?.current ?? price }));
            apply();
        };

        const history = (subscribe: boolean) => {
            const request: Record<string, unknown> = {
                ticks_history: symbol,
                count: 1000,
                end: 'latest',
                style: 'ticks',
            };
            if (subscribe) request.subscribe = 1;
            return api.send?.(request) as Promise<unknown>;
        };

        const subscription = api.onMessage?.().subscribe(message => {
            const data = (message as { data?: { msg_type?: string; tick?: { symbol?: string; quote?: number } } }).data;
            if (cancelled || data?.msg_type !== 'tick' || data.tick?.symbol !== symbol) return;
            const quote = Number(data.tick.quote);
            pushDigit(lastDigitOf(quote, pip_size), quote);
        });

        let interval: ReturnType<typeof setInterval> | undefined;

        const poll = () => {
            try {
                history(false)
                    .then(response => {
                        if (cancelled) return;
                        const prices = (response as { history?: { prices?: number[] } })?.history?.prices ?? [];
                        if (prices.length) seed(prices);
                    })
                    .catch(() => undefined);
            } catch {
                // Socket still connecting; the next poll retries.
            }
        };

        // Already subscribed or the socket is still connecting: poll instead.
        const startPolling = () => {
            if (cancelled || interval) return;
            poll();
            interval = setInterval(poll, 3000);
        };

        const forget = (id: string) => {
            try {
                const request = api.send?.({ forget: id }) as Promise<unknown> | undefined;
                request?.catch?.(() => undefined);
            } catch {
                // Socket already closed.
            }
        };

        // A second subscription to the same stream is rejected by the API, and a
        // stream the bot still needs must never be forgotten: the panel only opens
        // its own stream while no bot run is using the connection.
        const subscribe = () => {
            if (cancelled || owns_stream) return;

            if (api_base?.is_running) {
                // The running bot owns the tick stream; follow the ticks it publishes.
                startPolling();
                return;
            }

            try {
                history(true)
                    .then(response => {
                        if (cancelled) return;
                        const payload = response as {
                            history?: { prices?: number[] };
                            subscription?: { id?: string };
                        };
                        const prices = payload?.history?.prices ?? [];
                        if (prices.length) seed(prices);
                        subscription_id = payload?.subscription?.id ?? null;
                        owns_stream = !!subscription_id;
                        if (!prices.length || !owns_stream) startPolling();
                    })
                    .catch(startPolling);
            } catch {
                startPolling();
            }
        };

        subscribe();

        // A bot run started while the panel is open: hand the stream back so the
        // bot's own tick subscription is not starved, then follow its ticks.
        const release_to_bot = setInterval(() => {
            if (!owns_stream || !subscription_id || !api_base?.is_running) return;
            const id = subscription_id;
            owns_stream = false;
            subscription_id = null;
            forget(id);
            startPolling();
        }, 1000);

        return () => {
            cancelled = true;
            clearInterval(release_to_bot);
            if (interval) clearInterval(interval);
            subscription?.unsubscribe?.();
            if (owns_stream && subscription_id && !api_base?.is_running) forget(subscription_id);
        };
    }, [is_open, is_locked, symbol, api_tick]);

    // The market socket connects lazily: poll until it exists so the panel
    // recovers instead of staying on "Loading ticks…".
    React.useEffect(() => {
        if (!is_open || api_base?.api) return;
        const timer = setInterval(() => setApiTick(tick => tick + 1), 1500);
        return () => clearInterval(timer);
    }, [is_open, api_tick]);

    const startDrag = (
        event: React.PointerEvent<HTMLElement>,
        session: React.MutableRefObject<TDragSession | null>,
        origin: TPoint,
        size: TSize
    ) => {
        if (event.button !== 0) return;
        session.current = {
            pointer_id: event.pointerId,
            start_x: event.clientX,
            start_y: event.clientY,
            origin,
            size,
            moved: false,
        };
        try {
            event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
            // Pointer capture is unavailable (e.g. a synthetic or already released pointer).
        }
    };

    const moveDrag = (
        event: React.PointerEvent<HTMLElement>,
        session: React.MutableRefObject<TDragSession | null>,
        onMove: (position: TPoint) => void
    ) => {
        const current = session.current;
        if (!current || current.pointer_id !== event.pointerId) return;

        const dx = event.clientX - current.start_x;
        const dy = event.clientY - current.start_y;
        if (!current.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;

        current.moved = true;
        const start = current.origin;
        onMove(clampToViewport({ x: start.x + dx, y: start.y + dy }, current.size));
    };

    const endDrag = (
        event: React.PointerEvent<HTMLElement>,
        session: React.MutableRefObject<TDragSession | null>
    ) => {
        const current = session.current;
        if (!current || current.pointer_id !== event.pointerId) return;
        try {
            event.currentTarget.releasePointerCapture(event.pointerId);
        } catch {
            // The pointer was already released.
        }
        session.current = null;
    };

    const onFabPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
        const rect = event.currentTarget.getBoundingClientRect();
        fab_moved.current = false;
        startDrag(event, fab_drag, { x: rect.left, y: rect.top }, { width: rect.width, height: rect.height });
    };

    const onFabPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
        if (!fab_drag.current) return;
        setDraggingFab(true);
        moveDrag(event, fab_drag, setFabPosition);
        if (fab_drag.current?.moved) fab_moved.current = true;
    };

    const onFabPointerUp = (event: React.PointerEvent<HTMLButtonElement>) => {
        const moved = fab_drag.current?.moved;
        endDrag(event, fab_drag);
        setDraggingFab(false);
        if (moved) writePosition(FAB_POSITION_KEY, fab_position_ref.current);
    };

    const onPanelPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
        const rect = panel_ref.current?.getBoundingClientRect();
        if (!rect) return;
        startDrag(event, panel_drag, { x: rect.left, y: rect.top }, { width: rect.width, height: rect.height });
        setDraggingPanel(true);
    };

    const onPanelPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
        moveDrag(event, panel_drag, setPanelPosition);
    };

    const onPanelPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
        const moved = panel_drag.current?.moved;
        endDrag(event, panel_drag);
        setDraggingPanel(false);
        if (moved) writePosition(PANEL_POSITION_KEY, panel_position_ref.current);
    };

    const handleFabClick = () => {
        if (fab_moved.current) {
            fab_moved.current = false;
            return;
        }
        setOpen(open => !open);
    };

    // The dialog market drives the Bot Builder market block too, so the bot trades
    // the index the panel is showing.
    const handleMarketChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
        setSymbol(event.target.value);
        syncBotMarket(event.target.value);
    };

    const highest = percentages.indexOf(Math.max(...percentages));
    const lowest = percentages.indexOf(Math.min(...percentages));
    const has_data = tick_count > 0;
    const is_falling = !!quote && quote.current < quote.previous;

    const fab_style: React.CSSProperties = fab_position
        ? { left: `${fab_position.x}px`, top: `${fab_position.y}px`, right: 'auto', bottom: 'auto' }
        : {};

    const panel_style: React.CSSProperties = panel_position
        ? { left: `${panel_position.x}px`, top: `${panel_position.y}px`, right: 'auto', bottom: 'auto' }
        : {};

    return (
        <>
            <button
                ref={fab_ref}
                type='button'
                className={classNames('digits-fab', { 'digits-fab--dragging': is_dragging_fab })}
                style={fab_style}
                onClick={handleFabClick}
                onPointerDown={onFabPointerDown}
                onPointerMove={onFabPointerMove}
                onPointerUp={onFabPointerUp}
                onPointerCancel={onFabPointerUp}
                aria-label={localize('Open Digits panel')}
                aria-expanded={is_open}
            >
                <span className='digits-fab__icon' aria-hidden='true'>
                    <i />
                    <i />
                    <i />
                </span>
                <span className='digits-fab__label'>{localize('Digits')}</span>
            </button>

            {is_open && (
                <section
                    ref={panel_ref}
                    className={classNames('digits-panel', {
                        'digits-panel--dragged': !!panel_position,
                        'digits-panel--dragging': is_dragging_panel,
                    })}
                    style={panel_style}
                    role='dialog'
                    aria-label={localize('Digits')}
                >
                    <header
                        className='digits-panel__head'
                        onPointerDown={onPanelPointerDown}
                        onPointerMove={onPanelPointerMove}
                        onPointerUp={onPanelPointerUp}
                        onPointerCancel={onPanelPointerUp}
                    >
                        <div className='digits-panel__market'>
                            <div className='digits-panel__title-row'>
                                <span className='digits-panel__dot' aria-hidden='true' />
                                <h2 className='digits-panel__title'>
                                    {selected_market?.display_name ?? localize('Volatility Index')}
                                </h2>
                            </div>
                            <div className='digits-panel__price-row'>
                                <span
                                    className={classNames('digits-panel__price', {
                                        'digits-panel__price--down': is_falling,
                                    })}
                                >
                                    {quote ? quote.current.toFixed(2) : '—'}
                                </span>
                                <span
                                    className={classNames('digits-panel__price-arrow', {
                                        'digits-panel__price-arrow--down': is_falling,
                                    })}
                                    aria-hidden='true'
                                />
                            </div>
                            <p className='digits-panel__subtitle'>
                                {has_data
                                    ? `${is_locked ? localize('LOCKED') : localize('LIVE')} · ${tick_count} ${localize('TICKS')}`
                                    : localize('Loading ticks…')}
                            </p>
                        </div>
                        <div className='digits-panel__last'>
                            <span className='digits-panel__last-label'>{localize('Last digit')}</span>
                            <span className='digits-panel__last-box'>{last_digit ?? '—'}</span>
                        </div>
                    </header>

                    <div className='digits-panel__controls'>
                        <select
                            className='digits-panel__select'
                            value={selected_market?.symbol ?? symbol}
                            onChange={handleMarketChange}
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

                    {(is_running || is_paused) && (
                        <div className='digits-panel__run' role='group' aria-label={localize('Bot controls')}>
                            <button
                                type='button'
                                className='digits-panel__run-button digits-panel__run-button--pause'
                                disabled={!is_running || is_paused}
                                onClick={() => run_panel?.onPauseButtonClick()}
                            >
                                {localize('Pause')}
                            </button>
                            <button
                                type='button'
                                className='digits-panel__run-button digits-panel__run-button--resume'
                                disabled={!is_paused}
                                onClick={() => run_panel?.onResumeButtonClick()}
                            >
                                {localize('Resume')}
                            </button>
                        </div>
                    )}

                    <section className='digits-panel__snapshot' aria-label={localize('Stake and prediction')}>
                        <div className='digits-panel__snapshot-head'>
                            <span className='digits-panel__snapshot-title'>{localize('Stake & prediction')}</span>
                            <label className='digits-panel__history-size'>
                                <span>{localize('Last')}</span>
                                <select
                                    value={history_size}
                                    onChange={event => setHistorySize(Number(event.target.value))}
                                    aria-label={localize('Number of last digits')}
                                >
                                    {HISTORY_OPTIONS.map(size => (
                                        <option key={size} value={size}>
                                            {size}
                                        </option>
                                    ))}
                                </select>
                                <span>{localize('digits')}</span>
                            </label>
                        </div>
                        <div className='digits-panel__snapshot-stats'>
                            <div className='digits-panel__snapshot-stat'>
                                <span className='digits-panel__snapshot-label'>{localize('Stake')}</span>
                                <span className='digits-panel__snapshot-value'>
                                    {money.current_stake.toFixed(2)}
                                </span>
                            </div>
                            <div className='digits-panel__snapshot-stat'>
                                <span className='digits-panel__snapshot-label'>{localize('Prediction')}</span>
                                <span className='digits-panel__snapshot-value'>{money.current_prediction}</span>
                            </div>
                            <div className='digits-panel__snapshot-stat'>
                                <span className='digits-panel__snapshot-label'>{localize('Entry')}</span>
                                <span className='digits-panel__snapshot-value'>{analysis ? analysis.entry : '—'}</span>
                            </div>
                        </div>
                        <div className='digits-panel__history'>
                            {recent_digits.length ? (
                                recent_digits.slice(-history_size).map((digit, index) => (
                                    <span key={`${index}-${digit}`} className='digits-panel__history-digit'>
                                        {digit}
                                    </span>
                                ))
                            ) : (
                                <span className='digits-panel__history-empty'>{localize('Waiting for ticks…')}</span>
                            )}
                        </div>
                    </section>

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
                                {has_data && digit === last_digit && (
                                    <span key={`marker-${last_digit}`} className='digits-panel__marker' aria-hidden='true' />
                                )}
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </>
    );
});

export default DigitsPanel;
