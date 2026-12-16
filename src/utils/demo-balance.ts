import { api_base } from '@/external/bot-skeleton';

/** Deriv restores a virtual account to its default 10,000 USD balance. */
export const DEMO_BALANCE_DEFAULT = 10000;

/**
 * Resets a virtual account through Deriv's `topup_virtual`, which restores the
 * demo balance to its default 10,000 USD, then refreshes the balance stream.
 */
export const resetDemoBalance = async (): Promise<void> => {
    // `api_base.api.send` is typed as fire-and-forget in the vendored API base,
    // but DerivAPI's implementation returns the response promise.
    const send_request = api_base?.api?.send as unknown as
        | ((request: Record<string, unknown>) => Promise<{ error?: { message?: string } }>)
        | undefined;

    if (!send_request) throw new Error('API connection is not available');

    const response = await send_request({ topup_virtual: 1 });
    if (response?.error) throw new Error(response.error.message || 'Reset failed');

    await send_request({ balance: 1 }).catch(() => undefined);
};
