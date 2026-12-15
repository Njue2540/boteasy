import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Latest USD → KES exchange rate.
 *
 * The rate is fetched from the free open.er-api.com endpoint (no API key), which
 * publishes the daily reference rate. It is refreshed on mount, every ten
 * minutes, and whenever the tab becomes visible again, so the converter always
 * shows the latest published rate. The last good rate is cached in localStorage
 * so a temporary network failure still has something to show.
 */

export const USD_KES_RATE_ENDPOINT = 'https://open.er-api.com/v6/latest/USD';

const CACHE_KEY = 'usd_kes_rate';
const REFRESH_INTERVAL_MS = 10 * 60 * 1000;

export type TUsdKesRate = {
    rate: number;
    /** Unix timestamp (seconds) of the provider's last rate update. */
    updated_at: number;
};

const readCachedRate = (): TUsdKesRate | null => {
    try {
        const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as TUsdKesRate | null;
        if (cached && Number.isFinite(cached.rate) && cached.rate > 0) return cached;
    } catch {
        // Ignore unreadable cache and wait for the live fetch.
    }
    return null;
};

const writeCachedRate = (rate: TUsdKesRate) => {
    try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(rate));
    } catch {
        // Storage can be unavailable (private mode); the live rate still works.
    }
};

/** Converts a USD amount to KES and rounds it to two decimals. */
export const convertUsdToKes = (usd_amount: number, rate: number): number =>
    Math.round(usd_amount * rate * 100) / 100;

export const useUsdKesRate = () => {
    const [rate, setRate] = useState<TUsdKesRate | null>(readCachedRate);
    const [is_loading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const is_mounted = useRef(true);

    const refresh = useCallback(async () => {
        setIsLoading(true);
        try {
            const response = await fetch(USD_KES_RATE_ENDPOINT, { cache: 'no-store' });
            if (!response.ok) throw new Error(`Rate request failed (${response.status})`);

            const data = await response.json();
            const kes = Number(data?.rates?.KES);
            if (!Number.isFinite(kes) || kes <= 0) throw new Error('KES rate missing');

            const next: TUsdKesRate = {
                rate: kes,
                updated_at: Number(data?.time_last_update_unix) || Math.floor(Date.now() / 1000),
            };

            if (!is_mounted.current) return;
            setRate(next);
            setError(null);
            writeCachedRate(next);
        } catch {
            if (is_mounted.current) setError('Live rate unavailable');
        } finally {
            if (is_mounted.current) setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        is_mounted.current = true;
        refresh();

        const interval = setInterval(refresh, REFRESH_INTERVAL_MS);
        const refreshWhenVisible = () => {
            if (document.visibilityState === 'visible') refresh();
        };
        document.addEventListener('visibilitychange', refreshWhenVisible);

        return () => {
            is_mounted.current = false;
            clearInterval(interval);
            document.removeEventListener('visibilitychange', refreshWhenVisible);
        };
    }, [refresh]);

    return {
        rate: rate?.rate ?? null,
        updated_at: rate?.updated_at ?? null,
        is_loading,
        error,
        refresh,
    };
};
