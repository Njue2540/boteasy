import { localize } from '@deriv-com/translations';
import { modifyContextMenu } from '../../utils';
import { defineVirtualHookBlock, defineVirtualHookGenerator, virtualHookColour } from './helpers';

defineVirtualHookBlock('virtual_hook_start', {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('start virtual simulation'),
            colour: virtualHookColour().colour,
            colourSecondary: virtualHookColour().colourSecondary,
            colourTertiary: virtualHookColour().colourTertiary,
            previousStatement: null,
            nextStatement: null,
            tooltip: localize(
                'Starts a continuous virtual simulation. Ignored while a simulation is already running, so events are never generated twice.'
            ),
            category: window.Blockly.Categories.VirtualHook,
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('Start virtual simulation'),
            description: localize(
                'Moves the virtual hook to RUNNING and keeps generating simulated events until the simulation is paused or stopped.'
            ),
        };
    },
});

defineVirtualHookGenerator('virtual_hook_start', () => 'VirtualHook.start();\n');
