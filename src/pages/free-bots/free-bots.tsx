import React from 'react';
import classNames from 'classnames';
import { observer } from 'mobx-react-lite';
import { DBOT_TABS } from '@/constants/bot-contents';
import { load, save_types } from '@/external/bot-skeleton';
import { useStore } from '@/hooks/useStore';
import type { TDigitsBarrier } from '@/digits/digits-engine';
import { localize } from '@deriv-com/translations';
import { buildDigitsBotXml, buildDigitsRecoveryBotXml } from './digits-bot-template';
import './free-bots.scss';

type TFreeBot = {
    barrier: TDigitsBarrier;
    name: string;
    description: string;
    entry: string;
    /** Recovery bots carry the stake / prediction schedule and the virtual hook. */
    recovery?: boolean;
};

const FREE_BOTS: TFreeBot[] = [
    {
        barrier: 'over1',
        name: localize('Digits Over 1'),
        description: localize(
            'Enters Over 1 while digits 0 and 1 stay below 10.3% frequency and the higher of the two becomes the entry.'
        ),
        entry: localize('Losing side: 0, 1'),
    },
    {
        barrier: 'over2',
        name: localize('Digits Over 2'),
        description: localize(
            'Enters Over 2 while digits 0, 1 and 2 stay below 10.3% frequency and the highest of them becomes the entry.'
        ),
        entry: localize('Losing side: 0, 1, 2'),
    },
    {
        barrier: 'under7',
        name: localize('Digits Under 7'),
        description: localize(
            'Enters Under 7 while digits 7, 8 and 9 stay below 10.3% frequency and the highest of them becomes the entry.'
        ),
        entry: localize('Losing side: 7, 8, 9'),
    },
    {
        barrier: 'under8',
        name: localize('Digits Under 8'),
        description: localize(
            'Enters Under 8 while digits 8 and 9 stay below 10.3% frequency and the higher of the two becomes the entry.'
        ),
        entry: localize('Losing side: 8, 9'),
    },
    {
        barrier: 'under7',
        name: localize('Digits Under 7 Recovery'),
        description: localize(
            'Under 7 at 0.5 stake, Under 6 after a loss, martingale ×2, take profit 0.5. Starts virtual and only buys after a virtual win.'
        ),
        entry: localize('Prediction 7 → 6'),
        recovery: true,
    },
    {
        barrier: 'under8',
        name: localize('Digits Under 8 Recovery'),
        description: localize(
            'Under 8 at 0.5 stake, Under 6 after a loss, martingale ×2, take profit 0.5. Starts virtual and only buys after a virtual win.'
        ),
        entry: localize('Prediction 8 → 6'),
        recovery: true,
    },
];

type TFreeBotsProps = {
    handleTabChange?: (tab_index: number) => void;
};

const FreeBots = observer(({ handleTabChange }: TFreeBotsProps) => {
    const { dashboard } = useStore();
    const [loading_barrier, setLoadingBarrier] = React.useState<TDigitsBarrier | null>(null);

    const openBot = async (bot: TFreeBot) => {
        const workspace = window.Blockly?.derivWorkspace;
        if (!workspace || loading_barrier) return;

        setLoadingBarrier(bot.barrier);
        try {
            await load({
                block_string: bot.recovery ? buildDigitsRecoveryBotXml(bot.barrier) : buildDigitsBotXml(bot.barrier),
                file_name: bot.name,
                workspace,
                from: save_types.UNSAVED,
                drop_event: null,
                strategy_id: null,
                showIncompatibleStrategyDialog: null,
            });
            dashboard.setActiveTab(DBOT_TABS.BOT_BUILDER);
            handleTabChange?.(DBOT_TABS.BOT_BUILDER);
        } finally {
            setLoadingBarrier(null);
        }
    };

    return (
        <div className='free-bots'>
            <header className='free-bots__hero'>
                <span className='free-bots__eyebrow'>{localize('Free bots')}</span>
                <h1 className='free-bots__title'>{localize('Ready-made Digits strategies')}</h1>
                <p className='free-bots__text'>
                    {localize(
                        'Load a bot and it opens in the Bot Builder with the Digits conditions already wired into "Run on every tick".'
                    )}
                </p>
            </header>

            <section className='free-bots__grid'>
                {FREE_BOTS.map(bot => (
                    <article key={bot.barrier} className='free-bots__card'>
                        <div className='free-bots__card-head'>
                            <span className='free-bots__dot' aria-hidden='true' />
                            <h2 className='free-bots__card-title'>{bot.name}</h2>
                        </div>
                        <p className='free-bots__card-text'>{bot.description}</p>
                        <span className='free-bots__badge'>{bot.entry}</span>
                        <button
                            type='button'
                            className={classNames('free-bots__button', {
                                'free-bots__button--busy': loading_barrier === bot.barrier,
                            })}
                            onClick={() => openBot(bot)}
                            disabled={!!loading_barrier}
                        >
                            {loading_barrier === bot.barrier
                                ? localize('Loading…')
                                : localize('Load bot')}
                        </button>
                    </article>
                ))}
            </section>
        </div>
    );
});

export default FreeBots;
