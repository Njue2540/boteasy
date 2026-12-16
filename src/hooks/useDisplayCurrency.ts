import { useSyncExternalStore } from 'react';

export type TDisplayCurrency = 'USD' | 'KES';

const STORAGE_KEY = 'run_panel_display_currency';

const listeners = new Set<() => void>();

export const readDisplayCurrency = (): TDisplayCurrency => {
    try {
        return localStorage.getItem(STORAGE_KEY) === 'KES' ? 'KES' : 'USD';
    } catch {
        return 'USD';
    }
};

export const setDisplayCurrency = (currency: TDisplayCurrency) => {
    try {
        localStorage.setItem(STORAGE_KEY, currency);
    } catch {
        // Storage can be unavailable; subscribers still get the new value below.
    }
    listeners.forEach(listener => listener());
};

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

/**
 * Display currency for balances, shared by the header switch and the balances it
 * converts so both stay in step.
 */
export const useDisplayCurrency = () => ({
    display_currency: useSyncExternalStore(subscribe, readDisplayCurrency, () => 'USD' as TDisplayCurrency),
    setDisplayCurrency,
});
