import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

jest.mock('@/external/bot-skeleton', () => ({
    api_base: {
        api: null,
        is_running: false,
        active_symbols: [],
        pip_sizes: {},
    },
}));

const mockRunPanel = {
    is_running: false,
    is_paused: false,
    onPauseButtonClick: jest.fn(),
    onResumeButtonClick: jest.fn(),
};

jest.mock('@/hooks/useStore', () => ({
    useStore: () => ({ run_panel: mockRunPanel }),
}));

// eslint-disable-next-line import/first
import { api_base } from '@/external/bot-skeleton';
// eslint-disable-next-line import/first
import DigitsPanel from '../digits-panel';

type TListener = (message: unknown) => void;
type TRequest = { forget?: string; ticks_history?: string; subscribe?: number };

const listeners = new Set<TListener>();
let history_request: ((value: unknown) => void) | null = null;

const send = jest.fn((request: TRequest) => {
    if (request?.forget) return Promise.resolve({ forget: 1 });
    if (request?.ticks_history) {
        if (request.subscribe) {
            return new Promise(resolve => {
                history_request = resolve;
            });
        }
        return Promise.resolve({ history: { prices: [1.23, 1.24] } });
    }
    return Promise.resolve({});
});

const api = {
    send,
    onMessage: () => ({
        subscribe: (listener: TListener) => {
            listeners.add(listener);
            return { unsubscribe: () => listeners.delete(listener) };
        },
    }),
};

const emit_tick = (quote: number, id?: string) => {
    listeners.forEach(listener => listener({ data: { msg_type: 'tick', tick: { symbol: 'R_50', quote, id } } }));
};

const open_panel = () => {
    render(<DigitsPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Open Digits panel' }));
};

const subscribed = () => send.mock.calls.some(([request]) => !!request?.subscribe);
const forgotten = () => send.mock.calls.filter(([request]) => !!request?.forget).map(([request]) => request.forget);

describe('Digits panel tick stream', () => {
    beforeEach(() => {
        listeners.clear();
        send.mockClear();
        history_request = null;
        (api_base as unknown as { api: unknown }).api = api;
        (api_base as unknown as { is_running: boolean }).is_running = false;
    });

    it('only ever forgets the stream it opened itself', async () => {
        open_panel();

        await waitFor(() => expect(history_request).not.toBeNull());
        await act(async () => {
            history_request?.({ history: { prices: [1.23, 1.24] }, subscription: { id: 'panel-stream' } });
        });

        // Ticks published by another stream (the running bot's) must never be adopted.
        act(() => emit_tick(1.25, 'bot-stream'));

        fireEvent.click(screen.getByRole('button', { name: 'Close Digits panel' }));

        expect(forgotten()).toEqual(['panel-stream']);
    });

    it('leaves the bot tick stream alone when the panel is closed mid-run', async () => {
        open_panel();

        await waitFor(() => expect(history_request).not.toBeNull());
        await act(async () => {
            history_request?.({ history: { prices: [1.23] }, subscription: { id: 'panel-stream' } });
        });

        (api_base as unknown as { is_running: boolean }).is_running = true;
        fireEvent.click(screen.getByRole('button', { name: 'Close Digits panel' }));

        expect(forgotten()).toEqual([]);
    });

    it('does not open a competing stream while a bot run owns the ticks', async () => {
        (api_base as unknown as { is_running: boolean }).is_running = true;
        open_panel();

        // Let the history poll resolve so its state update stays inside act().
        await act(async () => {
            await Promise.resolve();
        });

        expect(subscribed()).toBe(false);
    });

    it('hands its stream back when a bot run starts', async () => {
        jest.useFakeTimers();
        try {
            open_panel();
            await act(async () => undefined);
            await act(async () => {
                history_request?.({ history: { prices: [1.23] }, subscription: { id: 'panel-stream' } });
            });

            (api_base as unknown as { is_running: boolean }).is_running = true;
            act(() => {
                jest.advanceTimersByTime(1100);
            });

            expect(forgotten()).toEqual(['panel-stream']);
        } finally {
            jest.useRealTimers();
        }
    });
});

describe('Digits menu snapshot', () => {
    beforeEach(() => {
        listeners.clear();
        send.mockClear();
        history_request = null;
        (api_base as unknown as { api: unknown }).api = api;
        (api_base as unknown as { is_running: boolean }).is_running = false;
        mockRunPanel.is_running = false;
        mockRunPanel.is_paused = false;
        mockRunPanel.onPauseButtonClick.mockClear();
    });

    it('consolidates stake & prediction with the last N digits', async () => {
        open_panel();
        await waitFor(() => expect(history_request).not.toBeNull());
        await act(async () => {
            history_request?.({ history: { prices: [1.23, 1.24] } });
        });
        act(() => emit_tick(1.25));

        expect(screen.getByText('Stake & prediction')).toBeInTheDocument();
        expect(screen.getByText('Prediction')).toBeInTheDocument();
        expect(screen.getByLabelText('Number of last digits')).toBeInTheDocument();
        expect(document.querySelectorAll('.digits-panel__history-digit').length).toBeGreaterThan(0);
    });

    it('offers Pause and Resume while a bot is running', async () => {
        mockRunPanel.is_running = true;
        open_panel();
        await act(async () => {
            await Promise.resolve();
        });

        fireEvent.click(screen.getByRole('button', { name: 'Pause' }));

        expect(mockRunPanel.onPauseButtonClick).toHaveBeenCalled();
    });
});

describe('Digits dialog markets', () => {
    afterEach(() => {
        delete (window as unknown as { Blockly?: unknown }).Blockly;
    });

    it('lists the 30s and 90s volatility indices and sends the choice to the bot', async () => {
        const market_block = {
            type: 'trade_definition_market',
            getFieldValue: () => 'random_index',
            setFieldValue: jest.fn(),
            getChildByType: () => null,
            getField: () => ({ updateOptions: jest.fn() }),
        };
        (window as unknown as { Blockly: unknown }).Blockly = {
            derivWorkspace: { getAllBlocks: () => [market_block] },
            Events: { getGroup: () => '', setGroup: jest.fn() },
        };

        open_panel();
        await act(async () => {
            await Promise.resolve();
        });

        const select = screen.getByLabelText('Select volatility market') as HTMLSelectElement;
        const codes = Array.from(select.options).map(option => option.value);

        expect(codes).toEqual(expect.arrayContaining(['1HZ30V', '1HZ90V']));

        fireEvent.change(select, { target: { value: '1HZ30V' } });

        expect(market_block.setFieldValue).toHaveBeenCalledWith('1HZ30V', 'SYMBOL_LIST');
    });
});
