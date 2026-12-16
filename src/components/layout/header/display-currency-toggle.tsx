import classNames from 'classnames';
import { useDisplayCurrency } from '@/hooks/useDisplayCurrency';
import { localize } from '@deriv-com/translations';
import './display-currency-toggle.scss';

const CURRENCIES = ['USD', 'KES'] as const;

/**
 * USD / KSH switch shown right after the header logo, so the balance next to it
 * can be read in either currency.
 */
const DisplayCurrencyToggle = () => {
    const { display_currency, setDisplayCurrency } = useDisplayCurrency();

    return (
        <div className='display-currency' role='group' aria-label={localize('Display currency')}>
            {CURRENCIES.map(currency => (
                <button
                    key={currency}
                    type='button'
                    className={classNames('display-currency__option', {
                        'display-currency__option--active': display_currency === currency,
                    })}
                    aria-pressed={display_currency === currency}
                    onClick={() => setDisplayCurrency(currency)}
                >
                    {currency === 'KES' ? 'KSH' : 'USD'}
                </button>
            ))}
        </div>
    );
};

export default DisplayCurrencyToggle;
