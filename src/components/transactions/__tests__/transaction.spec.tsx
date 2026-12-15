import React from 'react';
import { render, screen } from '@testing-library/react';

jest.mock('@/components/shared', () => ({
    convertDateFormat: (value: string) => value,
    formatMoney: (_currency: string, amount: number) => Number(amount).toFixed(2),
    getCurrencyDisplayCode: () => 'USD',
}));

jest.mock('@/components/shared_ui/popover', () => ({
    __esModule: true,
    default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

jest.mock('@/components/market/market-icon', () => ({
    MarketIcon: () => <span data-testid='market-icon' />,
}));

jest.mock('@/components/trade-type/trade-type-icon', () => ({
    TradeTypeIcon: () => <span data-testid='trade-type-icon' />,
}));

jest.mock('@deriv/quill-icons', () => ({
    LegacyRadioOnIcon: () => <span />,
    LegacyRadioOffIcon: () => <span />,
}));

jest.mock('@/external/bot-skeleton', () => ({
    getContractTypeName: () => 'Digit Over',
    isDbotRTL: () => false,
}));

jest.mock('@/utils/symbol-display-name', () => ({
    getSymbolDisplayNameSync: () => 'Volatility 50 Index',
}));

// eslint-disable-next-line import/first
import Transaction from '../transaction';

const contract = (overrides: Record<string, unknown>) => ({
    contract_id: 'virtual-1',
    currency: 'USD',
    contract_type: 'DIGITOVER',
    is_completed: true,
    buy_price: 0.5,
    payout: 0.94,
    entry_spot: 2261.69,
    exit_spot: 2261.69,
    transaction_ids: { buy: 'virtual-1', sell: 'virtual-1' },
    ...overrides,
});

describe('<Transaction /> virtual trades', () => {
    it('shows a zero stake and a Virtual Win badge instead of a profit', () => {
        render(<Transaction contract={contract({ is_virtual: 1, profit: 0.44 }) as never} />);

        expect(screen.getByText('Virtual Win')).toBeInTheDocument();
        expect(screen.getByText('0.00 USD')).toBeInTheDocument();
        expect(screen.queryByText('0.44 USD')).not.toBeInTheDocument();
    });

    it('shows a Virtual Loss badge for a lost virtual trade', () => {
        render(<Transaction contract={contract({ is_virtual: 1, profit: -0.5 }) as never} />);

        expect(screen.getByText('Virtual Loss')).toBeInTheDocument();
        expect(screen.getByText('0.00 USD')).toBeInTheDocument();
    });

    it('keeps the real stake and profit for a bought contract', () => {
        render(<Transaction contract={contract({ is_virtual: 0, profit: 0.44 }) as never} />);

        expect(screen.queryByText('Virtual Win')).not.toBeInTheDocument();
        expect(screen.getByText('0.50 USD')).toBeInTheDocument();
        expect(screen.getByText('0.44 USD')).toBeInTheDocument();
    });
});
