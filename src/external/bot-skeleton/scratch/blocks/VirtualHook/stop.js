import { localize } from '@deriv-com/translations';
import { modifyContextMenu } from '../../utils';
import { defineVirtualHookBlock, defineVirtualHookGenerator, virtualHookColour } from './helpers';

defineVirtualHookBlock('virtual_hook_stop', {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('stop virtual simulation'),
            colour: virtualHookColour().colour,
            colourSecondary: virtualHookColour().colourSecondary,
            colourTertiary: virtualHookColour().colourTertiary,
            previousStatement: null,
            nextStatement: null,
            tooltip: localize(
                'Stops the running virtual simulation and moves the hook to STOPPED. The recorded history is preserved.'
            ),
            category: window.Blockly.Categories.VirtualHook,
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('Stop virtual simulation'),
            description: localize('Ends event generation for the current simulation and keeps everything recorded so far.'),
        };
    },
});

defineVirtualHookGenerator('virtual_hook_stop', () => 'VirtualHook.stop();\n');
