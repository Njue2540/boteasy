const lightMode = () => {
    const workspace = Blockly;
    workspace.Colours.RootBlock = {
        colour: '#064e72',
        colourSecondary: '#064e72',
        colourTertiary: '#6d7278',
    };

    workspace.Colours.Base = {
        colour: '#e5e5e5',
        colourSecondary: '#ffffff',
        colourTertiary: '#6d7278',
    };

    workspace.Colours.Special1 = {
        colour: '#e5e5e5',
        colourSecondary: '#ffffff',
        colourTertiary: '#6d7278',
    };

    workspace.Colours.Special2 = {
        colour: '#e5e5e5',
        colourSecondary: '#ffffff',
        colourTertiary: '#6d7278',
    };

    workspace.Colours.Special3 = {
        colour: '#e5e5e5',
        colourSecondary: '#ffffff',
        colourTertiary: '#6d7278',
    };

    workspace.Colours.Special4 = {
        colour: '#e5e5e5',
        colourSecondary: '#000000',
        colourTertiary: '#0e0e0e',
    };

    // Virtual Hook blocks: calm indigo, distinct from the trading block families.
    workspace.Colours.VirtualHook = {
        colour: '#dbe4ff',
        colourSecondary: '#eef2ff',
        colourTertiary: '#4f46e5',
    };

    // Digits blocks: warm amber, matching the Digits panel accent.
    workspace.Colours.Digits = {
        colour: '#ffe7c2',
        colourSecondary: '#fff3e0',
        colourTertiary: '#b45309',
    };
};

export const setColors = () => lightMode();
