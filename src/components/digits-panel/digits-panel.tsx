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
    const [fab_position, setFabPosition] = React.useState<TPoint | null>(() => readPosition(FAB_POSITION_KEY));
    const [panel_position, setPanelPosition] = React.useState<TPoint | null>(() => readPosition(PANEL_POSITION_KEY));
    const [is_dragging_fab, setDraggingFab] = React.useState(false);
    const [is_dragging_panel, setDraggingPanel] = React.useState(false);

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

    const highest = percentages.indexOf(Math.max(...percentages));
    const lowest = percentages.indexOf(Math.min(...percentages));
    const has_data = tick_count > 0;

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
            )}
        </>
    );
});

export default DigitsPanel;
