import React from 'react';
import classNames from 'classnames';
import { observer } from 'mobx-react-lite';
import { addComma, getCurrencyDisplayCode } from '@/components/shared';
import Button from '@/components/shared_ui/button';
import { api_base } from '@/external/bot-skeleton';
import { useApiBase } from '@/hooks/useApiBase';
import { useStore } from '@/hooks/useStore';
import { convertUsdToKes, useUsdKesRate } from '@/hooks/useUsdKesRate';
import { isDemoAccount } from '@/utils/account-helpers';
import { localize, Localize } from '@deriv-com/translations';

type TDisplayCurrency = 'USD' | 'KES';

const DISPLAY_CURRENCY_KEY = 'run_panel_display_currency';

const readDisplayCurrency = (): TDisplayCurrency => {
    try {
        return localStorage.getItem(DISPLAY_CURRENCY_KEY) === 'KES' ? 'KES' : 'USD';
    } catch {
        return 'USD';
    }
};

const formatAmount = (amount: number, currency: string) =>
    `${addComma(amount.toFixed(2))} ${getCurrencyDisplayCode(currency)}`;

/**
 * Demo balance card.
 *
 * Shows the active account balance, a Reset button that tops the virtual
 * account back up through the Deriv `topup_virtual` call, and a USD / KSH radio
 * that converts the balance with the latest published USD → KES rate.
 */
const DemoBalance = observer(() => {
    const { client } = useStore();
    const { activeLoginid } = useApiBase();
    const { rate, updated_at, is_loading, refresh } = useUsdKesRate();

    const [display_currency, setDisplayCurrency] = React.useState<TDisplayCurrency>(readDisplayCurrency);
    const [is_resetting, setIsResetting] = React.useState(false);
    const [reset_status, setResetStatus] = React.useState<{ message: string; is_error: boolean } | null>(null);

    const is_logged_in = Boolean(activeLoginid);
    const is_demo = isDemoAccount(activeLoginid) || Boolean(client?.is_virtual);
    const balance = Number(client?.balance ?? 0);
    const account_currency = client?.currency || 'USD';

    const kes_balance = rate ? convertUsdToKes(balance, rate) : null;
    const shown_balance = display_currency === 'KES' ? kes_balance : balance;
    const shown_currency = display_currency === 'KES' ? 'KES' : account_currency;

    const selectCurrency = (currency: TDisplayCurrency) => {
        setDisplayCurrency(currency);
        try {
            localStorage.setItem(DISPLAY_CURRENCY_KEY, currency);
        } catch {
            // Storage can be unavailable; the selection still works for this session.
        }
    };

    const onResetBalance = async () => {
        if (!api_base.api || is_resetting) return;

        setIsResetting(true);
        setResetStatus(null);
        try {
            // `api_base.api.send` is typed as fire-and-forget in the vendored API
            // base, but DerivAPI's implementation returns the response promise.
            const send_request = api_base.api.send as unknown as (
                request: Record<string, unknown>
            ) => Promise<{ error?: { message?: string } }>;

            const response = await send_request({ topup_virtual: 1 });
            if (response?.error) throw new Error(response.error.message || 'Reset failed');

            // Ask for the fresh balance as well as relying on the balance stream.
            await send_request({ balance: 1 }).catch(() => undefined);
            setResetStatus({ message: localize('Demo balance reset'), is_error: false });
        } catch {
            setResetStatus({ message: localize('Could not reset the demo balance'), is_error: true });
        } finally {
            setIsResetting(false);
        }
    };

    const updated_label = updated_at
        ? new Date(updated_at * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : null;

    return (
        <section className='run-panel__balance' aria-label={localize('Demo balance')}>
            <div className='run-panel__balance-head'>
                <div className='run-panel__balance-figures'>
                    <span className='run-panel__balance-label'>
                        <Localize i18n_default_text='Demo balance' />
                    </span>
                    <span className='run-panel__balance-value' data-testid='dt_demo_balance'>
                        {is_logged_in && shown_balance !== null ? formatAmount(shown_balance, shown_currency) : '—'}
                    </span>
                </div>

                <fieldset className='run-panel__balance-currencies' aria-label={localize('Display currency')}>
                    {(['USD', 'KES'] as const).map(currency => (
                        <label
                            key={currency}
                            className={classNames('run-panel__balance-currency', {
                                'run-panel__balance-currency--active': display_currency === currency,
                            })}
                        >
                            <input
                                type='radio'
                                name='run-panel-display-currency'
                                value={currency}
                                checked={display_currency === currency}
                                onChange={() => selectCurrency(currency)}
                            />
                            <span>{currency === 'KES' ? 'KSH' : 'USD'}</span>
                        </label>
                    ))}
                </fieldset>
            </div>

            {display_currency === 'KES' && (
                <div className='run-panel__balance-rate'>
                    {rate ? (
                        <span>
                            {localize('1 USD = {{ rate }} KES', { rate: rate.toFixed(2) })}
                            {updated_label ? ` · ${localize('updated {{ time }}', { time: updated_label })}` : ''}
                        </span>
                    ) : (
                        <span>
                            {is_loading ? localize('Fetching the latest rate…') : localize('Live rate unavailable')}
                        </span>
                    )}
                    <button
                        type='button'
                        className='run-panel__balance-refresh'
                        onClick={refresh}
                        disabled={is_loading}
                    >
                        <Localize i18n_default_text='Refresh' />
                    </button>
                </div>
            )}

            {is_demo && (
                <div className='run-panel__balance-actions'>
                    <Button
                        id='db-run-panel__reset-demo-balance'
                        className='run-panel__balance-reset'
                        is_disabled={is_resetting}
                        is_loading={is_resetting}
                        onClick={onResetBalance}
                        secondary
                        text={localize('Reset demo balance')}
                    />
                    {reset_status && (
                        <span
                            className={classNames('run-panel__balance-status', {
                                'run-panel__balance-status--error': reset_status.is_error,
                            })}
                        >
                            {reset_status.message}
                        </span>
                    )}
                </div>
            )}
        </section>
    );
});

export default DemoBalance;
