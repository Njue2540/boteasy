import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import DisplayCurrencyToggle from '../display-currency-toggle';
import ResetDemoBalance from '../reset-demo-balance';

const mockSend = jest.fn();

jest.mock('@/external/bot-skeleton', () => ({
    api_base: { api: { send: (...args: unknown[]) => mockSend(...args) } },
}));

jest.mock('@/hooks/useApiBase', () => ({
    useApiBase: jest.fn(() => ({ activeLoginid: 'VRTC123' })),
}));

jest.mock('@/hooks/useStore', () => ({
    useStore: jest.fn(() => ({ client: { is_virtual: 1 } })),
}));

jest.mock('@/utils/account-helpers', () => ({
    isDemoAccount: (loginid: string) => loginid.startsWith('VR'),
}));

jest.mock('@deriv-com/translations', () => ({
    localize: (text: string) => text,
}));

const setActiveAccount = (loginid: string, is_virtual: number) => {
    const { useApiBase } = require('@/hooks/useApiBase');
    const { useStore } = require('@/hooks/useStore');
    useApiBase.mockReturnValue({ activeLoginid: loginid });
    useStore.mockReturnValue({ client: { is_virtual } });
};

describe('DisplayCurrencyToggle', () => {
    beforeEach(() => {
        localStorage.clear();
        setActiveAccount('VRTC123', 1);
    });

    it('starts on USD and switches the display currency to KSH', () => {
        render(<DisplayCurrencyToggle />);

        expect(screen.getByRole('button', { name: 'USD' })).toHaveAttribute('aria-pressed', 'true');

        fireEvent.click(screen.getByRole('button', { name: 'KSH' }));

        expect(screen.getByRole('button', { name: 'KSH' })).toHaveAttribute('aria-pressed', 'true');
        expect(localStorage.getItem('run_panel_display_currency')).toBe('KES');
    });
});

describe('ResetDemoBalance', () => {
    beforeEach(() => {
        localStorage.clear();
        mockSend.mockReset();
        mockSend.mockResolvedValue({});
        setActiveAccount('VRTC123', 1);
    });

    it('resets the demo balance through topup_virtual', async () => {
        render(<ResetDemoBalance />);

        fireEvent.click(screen.getByRole('button', { name: 'Reset demo balance' }));

        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Demo balance reset to 10,000 USD'));
        expect(mockSend).toHaveBeenCalledWith({ topup_virtual: 1 });
        expect(mockSend).toHaveBeenCalledWith({ balance: 1 });
    });

    it('reports a failed reset', async () => {
        mockSend.mockRejectedValue(new Error('nope'));
        render(<ResetDemoBalance />);

        fireEvent.click(screen.getByRole('button', { name: 'Reset demo balance' }));

        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Could not reset the demo balance'));
    });

    it('is not shown on a real account', () => {
        setActiveAccount('CR123', 0);

        const { container } = render(<ResetDemoBalance />);

        expect(container).toBeEmptyDOMElement();
    });
});
