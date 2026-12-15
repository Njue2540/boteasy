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

type TFreeBotSetting = {
    label: string;
    value: string;
};

type TFreeBot = {
    id: string;
    barrier: TDigitsBarrier;
    group: string;
    name: string;
    description: string;
    entry: string;
    settings: TFreeBotSetting[];
    /** Recovery bots carry the stake / prediction schedule and the virtual hook. */
    recovery?: boolean;
};

const FREE_BOTS: TFreeBot[] = [
    {
        id: 'over1',
        barrier: 'over1',
        group: 'Over',
        name: localize('Digits Over 1'),
        description: localize(
            'Enters Over 1 while digits 0 and 1 stay below 10.3% frequency and the higher of the two becomes the entry.'
        ),
        entry: localize('Losing side: 0, 1'),
        settings: [
            { label: localize('Stake'), value: '1.00' },
            { label: localize('Prediction'), value: '1' },
        ],
    },
    {
        id: 'over2',
        barrier: 'over2',
        group: 'Over',
        name: localize('Digits Over 2'),
        description: localize(
            'Enters Over 2 while digits 0, 1 and 2 stay below 10.3% frequency and the highest of them becomes the entry.'
        ),
        entry: localize('Losing side: 0, 1, 2'),
        settings: [
            { label: localize('Stake'), value: '1.00' },
            { label: localize('Prediction'), value: '2' },
        ],
    },
    {
        id: 'under7',
        barrier: 'under7',
        group: 'Under',
        name: localize('Digits Under 7'),
        description: localize(
            'Enters Under 7 while digits 7, 8 and 9 stay below 10.3% frequency and the highest of them becomes the entry.'
        ),
        entry: localize('Losing side: 7, 8, 9'),
        settings: [
            { label: localize('Stake'), value: '1.00' },
            { label: localize('Prediction'), value: '7' },
        ],
    },
    {
        id: 'under8',
        barrier: 'under8',
        group: 'Under',
        name: localize('Digits Under 8'),
        description: localize(
            'Enters Under 8 while digits 8 and 9 stay below 10.3% frequency and the higher of the two becomes the entry.'
        ),
        entry: localize('Losing side: 8, 9'),
        settings: [
            { label: localize('Stake'), value: '1.00' },
            { label: localize('Prediction'), value: '8' },
        ],
    },
    {
        id: 'under7_recovery',
        barrier: 'under7',
        group: 'Recovery',
        name: localize('Digits Under 7 Recovery'),
        description: localize(
            'Under 7 at 0.5 stake, Under 6 after a loss, martingale ×2, take profit 0.5. Starts virtual and only buys after a virtual win.'
        ),
        entry: localize('Prediction 7 → 6'),
        settings: [
            { label: localize('Stake'), value: '0.50' },
            { label: localize('Reset stake'), value: '0.50' },
            { label: localize('Prediction'), value: '7 → 6' },
            { label: localize('Take profit'), value: '0.50' },
            { label: localize('Martingale'), value: '×2' },
        ],
        recovery: true,
    },
    {
        id: 'under8_recovery',
        barrier: 'under8',
        group: 'Recovery',
        name: localize('Digits Under 8 Recovery'),
        description: localize(
            'Under 8 at 0.5 stake, Under 6 after a loss, martingale ×2, take profit 0.5. Starts virtual and only buys after a virtual win.'
        ),
        entry: localize('Prediction 8 → 6'),
        settings: [
            { label: localize('Stake'), value: '0.50' },
            { label: localize('Reset stake'), value: '0.50' },
            { label: localize('Prediction'), value: '8 → 6' },
            { label: localize('Take profit'), value: '0.50' },
            { label: localize('Martingale'), value: '×2' },
        ],
        recovery: true,
    },
];

const BOT_GROUPS = FREE_BOTS.reduce<string[]>((groups, bot) => {
    if (!groups.includes(bot.group)) groups.push(bot.group);
    return groups;
}, []);

type TFreeBotsProps = {
    handleTabChange?: (tab_index: number) => void;
};

const FreeBots = observer(({ handleTabChange }: TFreeBotsProps) => {
    const { dashboard } = useStore();
    const [loading_id, setLoadingId] = React.useState<string | null>(null);

    const openBot = async (bot: TFreeBot) => {
        const workspace = window.Blockly?.derivWorkspace;
        if (!workspace || loading_id) return;

        setLoadingId(bot.id);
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
            setLoadingId(null);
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

            {BOT_GROUPS.map(group => {
                const bots = FREE_BOTS.filter(bot => bot.group === group);
                return (
                    <section key={group} className='free-bots__group' aria-label={group}>
                        <h2 className='free-bots__group-title'>
                            {localize(group)} <span className='free-bots__group-count'>{bots.length}</span>
                        </h2>
                        <div className='free-bots__grid'>
                            {bots.map(bot => (
                                <article key={bot.id} className='free-bots__card'>
                                    <div className='free-bots__card-head'>
                                        <span className='free-bots__dot' aria-hidden='true' />
                                        <h3 className='free-bots__card-title'>{bot.name}</h3>
                                    </div>
                                    <p className='free-bots__card-text'>{bot.description}</p>
                                    <span className='free-bots__badge'>{bot.entry}</span>
                                    <dl className='free-bots__settings'>
                                        {bot.settings.map(setting => (
                                            <div key={setting.label} className='free-bots__setting'>
                                                <dt className='free-bots__setting-label'>{setting.label}</dt>
                                                <dd className='free-bots__setting-value'>{setting.value}</dd>
                                            </div>
                                        ))}
                                    </dl>
                                    <button
                                        type='button'
                                        className={classNames('free-bots__button', {
                                            'free-bots__button--busy': loading_id === bot.id,
                                        })}
                                        onClick={() => openBot(bot)}
                                        disabled={!!loading_id}
                                    >
                                        {loading_id === bot.id ? localize('Loading…') : localize('Load bot')}
                                    </button>
                                </article>
                            ))}
                        </div>
                    </section>
                );
            })}
        </div>
    );
});

export default FreeBots;
