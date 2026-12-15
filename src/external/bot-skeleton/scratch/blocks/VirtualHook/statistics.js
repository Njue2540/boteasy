import { localize } from '@deriv-com/translations';
import { modifyContextMenu } from '../../utils';
import { defineVirtualHookBlock, defineVirtualHookGenerator, virtualHookColour } from './helpers';

defineVirtualHookBlock('virtual_hook_statistics', {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('display virtual simulation statistics'),
            colour: virtualHookColour().colour,
            colourSecondary: virtualHookColour().colourSecondary,
            colourTertiary: virtualHookColour().colourTertiary,
            previousStatement: null,
            nextStatement: null,
            tooltip: localize(
                'Prints the hook state, total events, successful and unsuccessful outcomes, runs and runtime errors to the journal.'
            ),
            category: window.Blockly.Categories.VirtualHook,
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('Display simulation statistics'),
            description: localize('Writes a one-line simulation statistics summary to the bot journal.'),
        };
    },
});

defineVirtualHookGenerator(
    'virtual_hook_statistics',
    () => 'console.log(VirtualHook.statisticsText());\n'
);
