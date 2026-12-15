import { localize } from '@deriv-com/translations';
import { modifyContextMenu } from '../../utils';
import { defineVirtualHookBlock, defineVirtualHookGenerator, virtualHookColour } from './helpers';

defineVirtualHookBlock('virtual_hook_read_state', {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('virtual hook state'),
            output: 'String',
            outputShape: window.Blockly.OUTPUT_SHAPE_ROUND,
            colour: virtualHookColour().colour,
            colourSecondary: virtualHookColour().colourSecondary,
            colourTertiary: virtualHookColour().colourTertiary,
            tooltip: localize(
                'Returns the current virtual hook state: IDLE, RUNNING, PAUSED, STOPPED or ERROR.'
            ),
            category: window.Blockly.Categories.VirtualHook,
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('Read simulation state'),
            description: localize('Reads the single authoritative hook state as text so the workspace can react to it.'),
        };
    },
});

defineVirtualHookGenerator('virtual_hook_read_state', () => [
    'VirtualHook.readState()',
    window.Blockly.JavaScript.javascriptGenerator.ORDER_ATOMIC,
]);
