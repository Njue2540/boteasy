import { useState } from 'react';
import classNames from 'classnames';
import { observer } from 'mobx-react-lite';
import { api_base } from '@/external/bot-skeleton';
import { useApiBase } from '@/hooks/useApiBase';
import { useStore } from '@/hooks/useStore';
import { isDemoAccount } from '@/utils/account-helpers';
import { resetDemoBalance } from '@/utils/demo-balance';
import { localize } from '@deriv-com/translations';
import './reset-demo-balance.scss';

/**
 * Reset button for the virtual account, placed next to the demo account switcher
 * so it is one tap away. It tops the demo balance back up through the Deriv
 * `topup_virtual` call.
 */
const ResetDemoBalance = observer(() => {
    const { client } = useStore();
    const { activeLoginid } = useApiBase();
    const [is_resetting, setIsResetting] = useState(false);
    const [status, setStatus] = useState<{ message: string; is_error: boolean } | null>(null);

    const is_demo = isDemoAccount(activeLoginid) || Boolean(client?.is_virtual);
    if (!is_demo) return null;

    const onReset = async () => {
        if (!api_base.api || is_resetting) return;

        setIsResetting(true);
        setStatus(null);
        try {
            // Deriv restores the demo balance to its default 10,000 USD.
            await resetDemoBalance();
            setStatus({ message: localize('Demo balance reset to 10,000 USD'), is_error: false });
        } catch {
            setStatus({ message: localize('Could not reset the demo balance'), is_error: true });
        } finally {
            setIsResetting(false);
        }
    };

    return (
        <div className='reset-demo'>
            <button
                type='button'
                id='db-header__reset-demo-balance'
                className='reset-demo__button'
                onClick={onReset}
                disabled={is_resetting}
                aria-label={localize('Reset demo balance')}
                title={localize('Reset demo balance')}
            >
                <svg
                    className='reset-demo__icon'
                    width='14'
                    height='14'
                    viewBox='0 0 16 16'
                    fill='none'
                    aria-hidden='true'
                >
                    <path
                        d='M13.4 8a5.4 5.4 0 1 1-1.6-3.8'
                        stroke='currentColor'
                        strokeWidth='1.6'
                        strokeLinecap='round'
                    />
                    <path
                        d='M13.4 1.9v2.8h-2.8'
                        stroke='currentColor'
                        strokeWidth='1.6'
                        strokeLinecap='round'
                        strokeLinejoin='round'
                    />
                </svg>
                <span className='reset-demo__label'>{localize('Reset')}</span>
            </button>
            {status && (
                <span
                    role='status'
                    className={classNames('reset-demo__status', {
                        'reset-demo__status--error': status.is_error,
                    })}
                >
                    {status.message}
                </span>
            )}
        </div>
    );
});

export default ResetDemoBalance;
