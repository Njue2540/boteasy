type TTabsTitle = {
    [key: string]: string | number;
};

type TDashboardTabIndex = {
    [key: string]: number;
};

export const tabs_title: TTabsTitle = Object.freeze({
    WORKSPACE: 'Workspace',
    CHART: 'Chart',
});

export const DBOT_TABS: TDashboardTabIndex = Object.freeze({
    DASHBOARD: 0,
    BOT_BUILDER: 1,
    VIRTUAL_HOOK: 2,
    // The Charts and Tutorials tabs were removed from the app shell. The index is
    // kept so legacy tutorial/tour code that still references it stays valid.
    TUTORIAL: 3,
});

export const MAX_STRATEGIES = 10;

export const TAB_IDS = ['id-dbot-dashboard', 'id-bot-builder', 'id-virtual-hook'];

export const DEBOUNCE_INTERVAL_TIME = 500;
