import { LogTypes } from '../../../constants/messages';
import { evaluateVirtualOutcome, virtualHookTrading } from '../../../../../virtual-hook';
import { api_base } from '../../api/api-base';
import { contract as broadcastContract, contractStatus, info, log } from '../utils/broadcast';
import { doUntilDone, getUUID, recoverFromError, tradeOptionToBuy } from '../utils/helpers';
import { openContractReceived, purchaseSuccessful, sell } from './state/actions';
import { BEFORE_PURCHASE } from './state/constants';

let delayIndex = 0;
let purchase_reference;

export default Engine =>
    class Purchase extends Engine {
        purchase(contract_type) {
            // Prevent calling purchase twice
            if (this.store.getState().scope !== BEFORE_PURCHASE) {
                return Promise.resolve();
            }

            // Virtual Hook: mirror the trade with zero financial stake instead of
            // sending a real buy to Deriv while the hook is in virtual mode.
            if (virtualHookTrading.shouldExecuteVirtually()) {
                return this.purchaseVirtually(contract_type);
            }

            const onSuccess = response => {
                // Don't unnecessarily send a forget request for a purchased contract.
                const { buy } = response;

                contractStatus({
                    id: 'contract.purchase_received',
                    data: buy.transaction_id,
                    buy,
                });

                this.contractId = buy.contract_id;
                this.store.dispatch(purchaseSuccessful());

                if (this.is_proposal_subscription_required) {
                    this.renewProposalsOnPurchase();
                }

                delayIndex = 0;
                log(LogTypes.PURCHASE, { transaction_id: buy.transaction_id });
                info({
                    accountID: this.accountInfo.loginid,
                    totalRuns: this.updateAndReturnTotalRuns(),
                    transaction_ids: { buy: buy.transaction_id },
                    contract_type,
                    buy_price: buy.buy_price,
                });
            };

            if (this.is_proposal_subscription_required) {
                const { id, askPrice } = this.selectProposal(contract_type);

                const action = () => api_base.api.send({ buy: id, price: askPrice });

                this.isSold = false;

                contractStatus({
                    id: 'contract.purchase_sent',
                    data: askPrice,
                });

                if (!this.options.timeMachineEnabled) {
                    return doUntilDone(action).then(onSuccess);
                }

                return recoverFromError(
                    action,
                    (errorCode, makeDelay) => {
                        // if disconnected no need to resubscription (handled by live-api)
                        if (errorCode !== 'DisconnectError') {
                            this.renewProposalsOnPurchase();
                        } else {
                            this.clearProposals();
                        }

                        const unsubscribe = this.store.subscribe(() => {
                            const { scope, proposalsReady } = this.store.getState();
                            if (scope === BEFORE_PURCHASE && proposalsReady) {
                                makeDelay().then(() => this.observer.emit('REVERT', 'before'));
                                unsubscribe();
                            }
                        });
                    },
                    ['PriceMoved', 'InvalidContractProposal'],
                    delayIndex++
                ).then(onSuccess);
            }
            const trade_option = tradeOptionToBuy(contract_type, this.tradeOptions);
            const action = () => api_base.api.send(trade_option);

            this.isSold = false;

            contractStatus({
                id: 'contract.purchase_sent',
                data: this.tradeOptions.amount,
            });

            if (!this.options.timeMachineEnabled) {
                return doUntilDone(action).then(onSuccess);
            }

            return recoverFromError(
                action,
                (errorCode, makeDelay) => {
                    if (errorCode === 'DisconnectError') {
                        this.clearProposals();
                    }
                    const unsubscribe = this.store.subscribe(() => {
                        const { scope } = this.store.getState();
                        if (scope === BEFORE_PURCHASE) {
                            makeDelay().then(() => this.observer.emit('REVERT', 'before'));
                            unsubscribe();
                        }
                    });
                },
                ['PriceMoved', 'InvalidContractProposal'],
                delayIndex++
            ).then(onSuccess);
        }
        /**
         * Mirrors a qualified trade without a real stake: the contract lifecycle
         * events are synthesized so the rest of the strategy (sell conditions,
         * after-purchase logic, statistics) behaves exactly as with a real trade.
         */
        async purchaseVirtually(contract_type) {
            const trade_options = this.tradeOptions || {};
            const stake = Number(trade_options.amount) || 0;
            const entry_tick = await this.getLastTick(true);
            const entry_quote = Number(entry_tick?.quote);
            const contract_id = `virtual-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
            const payout = this.getVirtualPayout(contract_type, stake);
            const buy = {
                transaction_id: contract_id,
                contract_id,
                buy_price: stake,
                payout,
                purchase_time: entry_tick?.epoch ?? Math.floor(Date.now() / 1000),
                contract_type,
                is_virtual: 1,
            };

            contractStatus({ id: 'contract.purchase_received', data: contract_id, buy });
            this.contractId = contract_id;
            this.store.dispatch(purchaseSuccessful());

            log(LogTypes.PURCHASE, { transaction_id: contract_id, is_virtual: true });
            info({
                accountID: this.accountInfo?.loginid,
                totalRuns: this.updateAndReturnTotalRuns(),
                transaction_ids: { buy: contract_id },
                contract_type,
                buy_price: stake,
                is_virtual: true,
            });

            const open_contract = {
                ...buy,
                status: 'open',
                is_sold: false,
                is_expired: false,
                entry_tick: entry_quote,
                entry_spot: entry_quote,
                entry_tick_time: entry_tick?.epoch,
                current_spot: entry_quote,
                date_start: entry_tick?.epoch,
                currency: trade_options.currency || 'USD',
                transaction_ids: { buy: contract_id },
            };

            this.isSold = false;
            this.data.contract = open_contract;
            broadcastContract({ accountID: this.accountInfo?.loginid, ...open_contract });

            this.settleVirtualContract(contract_type, open_contract, payout);

            return Promise.resolve();
        }

        async settleVirtualContract(contract_type, open_contract, payout) {
            const finish = () => {
                this.store.dispatch(sell());
                if (this.afterPromise) this.afterPromise();
            };

            try {
                // Let the strategy loop subscribe to `watch('during')` before the
                // mirrored contract is announced as open.
                await new Promise(resolve => setTimeout(resolve, 0));
                this.store.dispatch(openContractReceived());

                await this.waitForVirtualDuration();

                const exit_tick = await this.getLastTick(true);
                const exit_quote = Number(exit_tick?.quote);
                const won = evaluateVirtualOutcome(
                    contract_type,
                    Number(open_contract.entry_tick),
                    exit_quote,
                    { prediction: this.tradeOptions?.prediction }
                );
                const stake = Number(open_contract.buy_price) || 0;
                const sell_price = won ? payout : 0;

                const sold_contract = {
                    ...open_contract,
                    status: 'sold',
                    is_sold: true,
                    is_expired: true,
                    exit_tick: exit_quote,
                    exit_tick_time: exit_tick?.epoch,
                    current_spot: exit_quote,
                    sell_price,
                    sell_spot: exit_quote,
                    sell_time: exit_tick?.epoch,
                    profit: Number((sell_price - stake).toFixed(2)),
                    transaction_ids: { buy: open_contract.contract_id, sell: open_contract.contract_id },
                };

                this.data.contract = sold_contract;
                this.isSold = true;
                this.updateTotals(sold_contract);
                broadcastContract({ accountID: this.accountInfo?.loginid, ...sold_contract });
                contractStatus({
                    id: 'contract.sold',
                    data: sold_contract.transaction_ids.sell,
                    contract: sold_contract,
                });

                virtualHookTrading.onVirtualResult(won);
            } catch (error) {
                virtualHookTrading.onVirtualResult(false);
            }

            finish();
        }

        /** Waits for the configured duration on the live tick stream. */
        waitForVirtualDuration() {
            const { duration = 1, duration_unit = 't' } = this.tradeOptions || {};
            const units = Math.max(1, Number(duration) || 1);
            const unit_ms = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[duration_unit];

            if (unit_ms) {
                return new Promise(resolve => setTimeout(resolve, Math.min(units * unit_ms, 60000)));
            }

            return new Promise(resolve => {
                const started_at = Date.now();
                let ticks_seen = 0;
                let last_epoch = null;

                const poll = async () => {
                    if (Date.now() - started_at > 300000) {
                        resolve();
                        return;
                    }

                    try {
                        const tick = await this.getLastTick(true);
                        if (tick && typeof tick === 'object' && tick.epoch && tick.epoch !== last_epoch) {
                            last_epoch = tick.epoch;
                            ticks_seen += 1;
                        }
                    } catch (error) {
                        // Ignore transient tick errors and keep waiting.
                    }

                    if (ticks_seen >= units) resolve();
                    else setTimeout(poll, 250);
                };

                poll();
            });
        }

        getVirtualPayout(contract_type, stake) {
            const proposal = (this.data?.proposals || []).find(
                item => item.contract_type === contract_type && !item.error
            );
            const payout = Number(proposal?.payout);

            if (Number.isFinite(payout) && payout > stake) return payout;
            return Number((stake * 2).toFixed(2));
        }

        getPurchaseReference = () => purchase_reference;
        regeneratePurchaseReference = () => {
            purchase_reference = getUUID();
        };
    };
