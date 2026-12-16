import TransactionsStore from '../transactions-store';

const LOGINID = 'VRTC123';

const createStore = () =>
    new TransactionsStore(
        { run_panel: { run_id: 'run-1' } } as any,
        { client: { loginid: LOGINID } } as any
    );

const realContract = {
    transaction_ids: { buy: 11 },
    contract_id: 11,
    status: 'sold',
    buy_price: 0.5,
    payout: 0.98,
    profit: 0.48,
    currency: 'USD',
    display_name: 'Volatility 100',
};

const virtualContract = {
    transaction_ids: { buy: 'virtual-1' },
    contract_id: 'virtual-1',
    status: 'sold',
    buy_price: 0.5,
    payout: 0.98,
    profit: -0.5,
    currency: 'USD',
    is_virtual: 1,
};

describe('TransactionsStore virtual hook trades', () => {
    beforeEach(() => sessionStorage.clear());

    it('lists mirrored virtual trades but keeps them out of the statistics', () => {
        const store = createStore();

        store.pushTransaction(realContract as any);
        store.pushTransaction(virtualContract as any);

        expect(store.transactions).toHaveLength(2);
        expect(store.transactions[0].data).toMatchObject({ contract_id: 'virtual-1', is_virtual: 1 });
        expect(store.transactions[1].data).toMatchObject({ contract_id: 11 });
        expect(store.statistics).toEqual({
            lost_contracts: 0,
            number_of_runs: 1,
            total_profit: 0.48,
            total_payout: 0.98,
            total_stake: 0.5,
            won_contracts: 1,
        });
    });

    it('counts a virtual loss as neither a run nor a loss', () => {
        const store = createStore();

        store.pushTransaction(virtualContract as any);

        expect(store.transactions).toHaveLength(1);
        expect(store.transactions[0].data).toMatchObject({ contract_id: 'virtual-1' });
        expect(store.statistics).toEqual({
            lost_contracts: 0,
            number_of_runs: 0,
            total_profit: 0,
            total_payout: 0,
            total_stake: 0,
            won_contracts: 0,
        });
    });
});
