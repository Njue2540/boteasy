import { renderHook, waitFor } from '@testing-library/react';
import { convertUsdToKes, USD_KES_RATE_ENDPOINT, useUsdKesRate } from '../useUsdKesRate';

const mockFetch = global.fetch as jest.Mock;

describe('convertUsdToKes', () => {
    it('converts and rounds a USD amount to two decimals', () => {
        expect(convertUsdToKes(10, 129.5)).toBe(1295);
        expect(convertUsdToKes(0.5, 129.333)).toBe(64.67);
    });
});

describe('useUsdKesRate', () => {
    beforeEach(() => {
        localStorage.clear();
        mockFetch.mockReset();
    });

    it('loads the latest KES rate and caches it', async () => {
        mockFetch.mockResolvedValue({
            ok: true,
            json: async () => ({ rates: { KES: 129.5 }, time_last_update_unix: 1700000000 }),
        });

        const { result } = renderHook(() => useUsdKesRate());

        await waitFor(() => expect(result.current.rate).toBe(129.5));
        expect(mockFetch).toHaveBeenCalledWith(USD_KES_RATE_ENDPOINT, { cache: 'no-store' });
        expect(result.current.updated_at).toBe(1700000000);
        expect(result.current.error).toBeNull();
        expect(JSON.parse(localStorage.getItem('usd_kes_rate') ?? '{}')).toEqual({
            rate: 129.5,
            updated_at: 1700000000,
        });
    });

    it('keeps the cached rate when the request fails', async () => {
        localStorage.setItem('usd_kes_rate', JSON.stringify({ rate: 130, updated_at: 1700000000 }));
        mockFetch.mockRejectedValue(new Error('offline'));

        const { result } = renderHook(() => useUsdKesRate());

        await waitFor(() => expect(mockFetch).toHaveBeenCalled());
        await waitFor(() => expect(result.current.error).toBe('Live rate unavailable'));
        expect(result.current.rate).toBe(130);
    });

    it('rejects a response without a KES rate', async () => {
        mockFetch.mockResolvedValue({
            ok: true,
            json: async () => ({ rates: { USD: 1 } }),
        });

        const { result } = renderHook(() => useUsdKesRate());

        await waitFor(() => expect(result.current.error).toBe('Live rate unavailable'));
        expect(result.current.rate).toBeNull();
    });
});
