import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import DemoBalance from '../demo-balance';

const mockRefresh = jest.fn();
const mockSend = jest.fn();

jest.mock('@/hooks/useUsdKesRate', () => ({
    useUsdKesRate: () => ({
        rate: 130,
        updated_at: 1700000000,
        is_loading: false,
        error: null,
        refresh: mockRefresh,
    }),
    convertUsdToKes: (usd_amount: number, rate: number) => Math.round(usd_amount * rate * 100) / 100,
}));

jest.mock('@/hooks/useStore', () => ({
    useStore: jest.fn(() => ({ client: { balance: '1234.5', currency: 'USD' } })),
}));

jest.mock('@/hooks/useApiBase', () => ({
    useApiBase: jest.fn(() => ({ activeLoginid: 'VRTC123' })),
}));

jest.mock('@/external/bot-skeleton', () => ({
    api_base: { api: { send: (...args: unknown[]) => mockSend(...args) } },
}));

jest.mock('@/utils/account-helpers', () => ({
    isDemoAccount: (loginid: string) => loginid.startsWith('VR'),
}));

jest.mock('@/components/shared', () => ({
    addComma: (value: string) => value,
    getCurrencyDisplayCode: (currency: string) => currency,
}));

jest.mock('@/components/shared_ui/button', () => ({
    __esModule: true,
    default: ({ text, onClick, is_disabled, id }: any) => (
        <button id={id} onClick={onClick} disabled={is_disabled}>
            {text}
        </button>
    ),
}));

jest.mock('@deriv-com/translations', () => ({
    Localize: ({ i18n_default_text }: { i18n_default_text: string }) => i18n_default_text,
    localize: (text: string, args?: Record<string, unknown>) =>
        text.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key) => String(args?.[key] ?? match)),
}));

const setActiveLoginid = (loginid: string) => {
    const { useApiBase } = require('@/hooks/useApiBase');
    useApiBase.mockReturnValue({ activeLoginid: loginid });
};

describe('DemoBalance', () => {
    beforeEach(() => {
        localStorage.clear();
        mockSend.mockReset();
        mockSend.mockResolvedValue({});
        setActiveLoginid('VRTC123');
    });

    it('shows the demo balance and the USD / KSH radio', () => {
        render(<DemoBalance />);

        expect(screen.getByTestId('dt_demo_balance')).toHaveTextContent('1234.50 USD');
        expect(screen.getByLabelText('USD')).toBeChecked();
        expect(screen.getByLabelText('KSH')).not.toBeChecked();
        expect(screen.getByRole('button', { name: /reset demo balance/i })).toBeInTheDocument();
    });

    it('converts the balance with the latest rate when KSH is selected', () => {
        render(<DemoBalance />);

        fireEvent.click(screen.getByLabelText('KSH'));

        expect(screen.getByTestId('dt_demo_balance')).toHaveTextContent('160485.00 KES');
        expect(screen.getByText(/1 USD = 130\.00 KES/)).toBeInTheDocument();
        expect(localStorage.getItem('run_panel_display_currency')).toBe('KES');
    });

    it('resets the demo balance through topup_virtual', async () => {
        render(<DemoBalance />);

        fireEvent.click(screen.getByRole('button', { name: /reset demo balance/i }));

        await waitFor(() => expect(screen.getByText('Demo balance reset')).toBeInTheDocument());
        expect(mockSend).toHaveBeenCalledWith({ topup_virtual: 1 });
        expect(mockSend).toHaveBeenCalledWith({ balance: 1 });
    });

    it('reports a failed reset', async () => {
        mockSend.mockRejectedValue(new Error('nope'));
        render(<DemoBalance />);

        fireEvent.click(screen.getByRole('button', { name: /reset demo balance/i }));

        await waitFor(() => expect(screen.getByText('Could not reset the demo balance')).toBeInTheDocument());
    });

    it('hides the reset button on a real account', () => {
        setActiveLoginid('CR123');
        render(<DemoBalance />);

        expect(screen.queryByRole('button', { name: /reset demo balance/i })).not.toBeInTheDocument();
        expect(screen.getByTestId('dt_demo_balance')).toHaveTextContent('1234.50 USD');
    });

    it('shows a neutral balance when signed out', () => {
        setActiveLoginid('');
        render(<DemoBalance />);

        expect(screen.getByTestId('dt_demo_balance')).toHaveTextContent('—');
        expect(screen.queryByRole('button', { name: /reset demo balance/i })).not.toBeInTheDocument();
    });
});
