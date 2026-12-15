import { localize } from '@deriv-com/translations';
import { modifyContextMenu } from '../../utils';
import { defineVirtualHookBlock, defineVirtualHookGenerator, virtualHookColour } from './helpers';

defineVirtualHookBlock('virtual_hook_pause', {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('pause virtual simulation'),
            colour: virtualHookColour().colour,
            colourSecondary: virtualHookColour().colourSecondary,
            colourTertiary: virtualHookColour().colourTertiary,
            previousStatement: null,
            nextStatement: null,
            tooltip: localize(
                'Pauses a running virtual simulation. Generated events stop and the hook moves to PAUSED; history is kept.'
            ),
            category: window.Blockly.Categories.VirtualHook,
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('Pause virtual simulation'),
            description: localize('Suspends event generation while keeping the current simulation and its history intact.'),
        };
    },
});

defineVirtualHookGenerator('virtual_hook_pause', () => 'VirtualHook.pause();\n');
