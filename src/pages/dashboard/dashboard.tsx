import React from 'react';
import classNames from 'classnames';
import { observer } from 'mobx-react-lite';
import { DBOT_TABS } from '@/constants/bot-contents';
import { useStore } from '@/hooks/useStore';
import { localize } from '@deriv-com/translations';
import { useDevice } from '@deriv-com/ui';
import Announcements from './announcements';
import Cards from './cards';
import HookSummaryCard from './hook-summary-card';
import './dashboard-redesign.scss';

type TMobileIconGuide = {
    handleTabChange: (active_number: number) => void;
};

const DashboardComponent = observer(({ handleTabChange }: TMobileIconGuide) => {
    const { load_modal, dashboard, client, quick_strategy } = useStore();
    const { dashboard_strategies } = load_modal;
    const { active_tour, setActiveTab } = dashboard;
    const { setFormVisibility } = quick_strategy;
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
                            'Start from a strategy template, open the block builder, or drive a virtual simulation and watch the outcomes come in.'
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
                    <button type='button' className='dash__button' onClick={() => setFormVisibility(true)}>
                        {localize('Quick strategy')}
                    </button>
                </div>
            </header>

            <HookSummaryCard onOpen={() => setActiveTab(DBOT_TABS.VIRTUAL_HOOK)} />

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
