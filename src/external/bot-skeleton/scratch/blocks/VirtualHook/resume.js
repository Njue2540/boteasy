import { localize } from '@deriv-com/translations';
import { modifyContextMenu } from '../../utils';
import { defineVirtualHookBlock, defineVirtualHookGenerator, virtualHookColour } from './helpers';

defineVirtualHookBlock('virtual_hook_resume', {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('resume virtual simulation'),
            colour: virtualHookColour().colour,
            colourSecondary: virtualHookColour().colourSecondary,
            colourTertiary: virtualHookColour().colourTertiary,
            previousStatement: null,
            nextStatement: null,
            tooltip: localize(
                'Resumes a paused (or recovered) simulation, continuing the same run and event sequence.'
            ),
            category: window.Blockly.Categories.VirtualHook,
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('Resume virtual simulation'),
            description: localize('Returns the hook to RUNNING and continues generating events where it left off.'),
        };
    },
});

defineVirtualHookGenerator('virtual_hook_resume', () => 'VirtualHook.resume();\n');
