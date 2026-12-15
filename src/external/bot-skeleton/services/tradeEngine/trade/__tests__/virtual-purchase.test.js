jest.mock('@/external/bot-skeleton/services/api/api-base', () => ({
    api_base: { api: { send: jest.fn(() => Promise.resolve({ buy: { transaction_id: 'real-1' } })) } },
}));
jest.mock('@/external/bot-skeleton/services/tradeEngine/utils/broadcast', () => ({
    contract: jest.fn(),
    contractStatus: jest.fn(),
    info: jest.fn(),
    log: jest.fn(),
}));
jest.mock('@/external/bot-skeleton/services/tradeEngine/utils/helpers', () => ({
    doUntilDone: jest.fn(action => action()),
    getUUID: jest.fn(() => 'uuid'),
    recoverFromError: jest.fn(),
    tradeOptionToBuy: jest.fn(() => ({ buy: '1' })),
}));
jest.mock('@/external/bot-skeleton/services/tradeEngine/trade/state/actions', () => ({
    openContractReceived: jest.fn(() => ({ type: 'OPEN_CONTRACT' })),
    purchaseSuccessful: jest.fn(() => ({ type: 'PURCHASE_SUCCESSFUL' })),
    sell: jest.fn(() => ({ type: 'SELL' })),
}));

import { api_base } from '@/external/bot-skeleton/services/api/api-base';
import Purchase from '@/external/bot-skeleton/services/tradeEngine/trade/Purchase';
import { contractStatus } from '@/external/bot-skeleton/services/tradeEngine/utils/broadcast';
import { virtualHookTrading } from '../../../../../../virtual-hook';

const PurchaseEngine = Purchase(class {});

const createInstance = () => {
    const instance = new PurchaseEngine();
    instance.store = {
        getState: jest.fn(() => ({ scope: 'BEFORE_PURCHASE' })),
        dispatch: jest.fn(),
    };
    instance.options = { timeMachineEnabled: false };
    instance.tradeOptions = { amount: 1, currency: 'USD', duration: 1, duration_unit: 't' };
    instance.data = { contract: {}, proposals: [{ contract_type: 'CALL', payout: 1.95 }] };
    instance.accountInfo = { loginid: 'VRTC1' };
    instance.is_proposal_subscription_required = false;
    instance.updateAndReturnTotalRuns = jest.fn(() => 1);
    instance.updateTotals = jest.fn();
    instance.getLastTick = jest.fn(async () => ({ epoch: 1000, quote: 100 }));
    instance.waitForVirtualDuration = jest.fn(() => Promise.resolve());
    return instance;
};

const flush = () => new Promise(resolve => setTimeout(resolve, 20));

describe('Virtual Hook purchase gate', () => {
    afterEach(() => {
        virtualHookTrading.reset();
        jest.clearAllMocks();
    });

    it('sends a real buy when the hook is not in virtual mode', async () => {
        const engine = createInstance();

        await engine.purchase('CALL');

        expect(api_base.api.send).toHaveBeenCalled();
        expect(engine.purchaseVirtually).toBeDefined();
    });

    it('mirrors the trade instead of buying it while the hook is virtual', async () => {
        const engine = createInstance();
        virtualHookTrading.configure({
            kind: 'simple',
            enabled: true,
            start_mode: 'virtual',
            return_after_consecutive_wins: 5,
        });

        await engine.purchase('CALL');
        await flush();

        expect(api_base.api.send).not.toHaveBeenCalled();
        expect(contractStatus).toHaveBeenCalledWith(expect.objectContaining({ id: 'contract.purchase_received' }));
        expect(contractStatus).toHaveBeenCalledWith(expect.objectContaining({ id: 'contract.sold' }));
        expect(engine.updateTotals).toHaveBeenCalledWith(expect.objectContaining({ status: 'sold', is_virtual: 1 }));
        expect(engine.store.dispatch).toHaveBeenCalledWith({ type: 'SELL' });
        expect(virtualHookTrading.getSnapshot().virtual_trades).toBe(1);
    });

    it('returns to real execution once the return rule is satisfied', async () => {
        const engine = createInstance();
        virtualHookTrading.configure({
            kind: 'simple',
            enabled: true,
            start_mode: 'virtual',
            return_after_consecutive_wins: 1,
        });

        // The virtual outcome follows the live ticks: equal quotes are a loss for CALL,
        // so give the settlement a rising tick to record a win.
        engine.getLastTick = jest
            .fn()
            .mockResolvedValueOnce({ epoch: 1000, quote: 100 })
            .mockResolvedValueOnce({ epoch: 1001, quote: 101 });

        await engine.purchase('CALL');
        await flush();

        expect(virtualHookTrading.getSnapshot().virtual_trades).toBe(0);
        expect(virtualHookTrading.shouldExecuteVirtually()).toBe(false);
    });
});
