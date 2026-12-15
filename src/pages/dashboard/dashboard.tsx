import React from 'react';
import classNames from 'classnames';
import { observer } from 'mobx-react-lite';
import { DBOT_TABS } from '@/constants/bot-contents';
import { useStore } from '@/hooks/useStore';
import { localize } from '@deriv-com/translations';
import { useDevice } from '@deriv-com/ui';
import Announcements from './announcements';
import Cards from './cards';
import './dashboard-redesign.scss';

type TMobileIconGuide = {
    handleTabChange: (active_number: number) => void;
};

const DashboardComponent = observer(({ handleTabChange }: TMobileIconGuide) => {
    const { load_modal, dashboard, client } = useStore();
    const { dashboard_strategies } = load_modal;
    const { active_tour, setActiveTab } = dashboard;
    const has_dashboard_strategies = !!dashboard_strategies?.length;
    const { isDesktop, isTablet } = useDevice();

    return (
        <div className={classNames('dash', { 'dash--tour-active': active_tour })}>
            <header className='dash__hero'>
                <div className='dash__intro'>
                    <span className='dash__eyebrow'>{localize('Workspace')}</span>
                    <h1 className='dash__title'>{localize('Build, simulate and monitor your bot')}</h1>
                    <p className='dash__text'>
                        {localize(
                            'Start from a strategy template or open the block builder and drag blocks from the blocks menu to build your bot.'
                        )}
                    </p>
                </div>
                <div className='dash__actions'>
                    <button
                        type='button'
                        className='dash__button dash__button--primary'
                        onClick={() => setActiveTab(DBOT_TABS.BOT_BUILDER)}
                    >
                        {localize('Open bot builder')}
                    </button>
                    <button
                        type='button'
                        className='dash__button'
                        onClick={() => setActiveTab(DBOT_TABS.BOT_BUILDER)}
                    >
                        {localize('Blocks menu')}
                    </button>
                </div>
            </header>

            {client.is_logged_in && (
                <Announcements is_mobile={!isDesktop} is_tablet={isTablet} handleTabChange={handleTabChange} />
            )}

            <section className='dash__panel'>
                <div className={classNames('dash__panel-head', { 'dash__panel-head--listed': has_dashboard_strategies })}>
                    <div>
                        <h2 className='dash__panel-title'>
                            {has_dashboard_strategies
                                ? localize('Your strategies')
                                : localize('Load or build your bot')}
                        </h2>
                        <p className='dash__panel-text'>
                            {localize('Import a bot from your computer, or build one from scratch.')}
                        </p>
                    </div>
                </div>
                <Cards has_dashboard_strategies={has_dashboard_strategies} is_mobile={!isDesktop} />
            </section>
        </div>
    );
});

export default DashboardComponent;
