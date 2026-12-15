import { localize } from '@deriv-com/translations';
import { modifyContextMenu } from '../../utils';
import { defineVirtualHookBlock, defineVirtualHookGenerator, virtualHookColour } from './helpers';

defineVirtualHookBlock('virtual_hook_reset', {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('reset virtual simulation'),
            colour: virtualHookColour().colour,
            colourSecondary: virtualHookColour().colourSecondary,
            colourTertiary: virtualHookColour().colourTertiary,
            previousStatement: null,
            nextStatement: null,
            tooltip: localize(
                'Resets the virtual hook to IDLE and clears its history, counters and runtime errors so a new simulation can start.'
            ),
            category: window.Blockly.Categories.VirtualHook,
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('Reset simulation'),
            description: localize(
                'Clears the simulation state and history. The configuration is kept, so unlimited new attempts can follow.'
            ),
        };
    },
});

defineVirtualHookGenerator('virtual_hook_reset', () => 'VirtualHook.reset();\n');
