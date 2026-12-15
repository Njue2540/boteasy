import React from 'react';
import { observer } from 'mobx-react-lite';
import { useVirtualHook } from '@/hooks/useVirtualHook';
import { getVirtualHookEngine } from '../../virtual-hook';
import './hook-summary-card.scss';

type THookSummaryCardProps = {
    onOpen: () => void;
};

const HookSummaryCard = observer(({ onOpen }: THookSummaryCardProps) => {
    const snapshot = useVirtualHook();
    const is_running = snapshot.state === 'RUNNING';

    return (
        <section className='hook-card'>
            <div className='hook-card__main'>
                <div className='hook-card__head'>
                    <span className={`hook-card__pill hook-card__pill--${snapshot.state.toLowerCase()}`}>
                        {snapshot.state}
                    </span>
                    <span className='hook-card__eyebrow'>Virtual Hook</span>
                </div>
                <h2 className='hook-card__title'>Virtual simulation</h2>
                <p className='hook-card__text'>
                    Generates virtual events, records their outcomes and keeps the state your workspace blocks read.
                </p>
                <div className='hook-card__actions'>
                    <button
                        type='button'
                        className='hook-card__button hook-card__button--primary'
                        onClick={() => (is_running ? getVirtualHookEngine().pause() : getVirtualHookEngine().start())}
                    >
                        {is_running ? 'Pause simulation' : 'Start simulation'}
                    </button>
                    <button type='button' className='hook-card__button' onClick={onOpen}>
                        Open console
                    </button>
                </div>
            </div>
            <dl className='hook-card__stats'>
                <div>
                    <dt>Total events</dt>
                    <dd>{snapshot.total_events}</dd>
                </div>
                <div>
                    <dt>Successful</dt>
                    <dd className='hook-card__value--success'>{snapshot.successful}</dd>
                </div>
                <div>
                    <dt>Unsuccessful</dt>
                    <dd className='hook-card__value--danger'>{snapshot.unsuccessful}</dd>
                </div>
                <div>
                    <dt>Errors</dt>
                    <dd>{snapshot.errors}</dd>
                </div>
            </dl>
        </section>
    );
});

export default HookSummaryCard;
