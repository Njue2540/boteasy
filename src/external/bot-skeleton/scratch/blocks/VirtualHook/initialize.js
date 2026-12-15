import { localize } from '@deriv-com/translations';
import { modifyContextMenu } from '../../utils';
import { defineVirtualHookBlock, defineVirtualHookGenerator, virtualHookColour } from './helpers';

defineVirtualHookBlock('virtual_hook_initialize', {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize(
                'initialize virtual hook every %1 ms with success rate %2 % and max events %3 (0 = unlimited)'
            ),
            args0: [
                { type: 'field_number', name: 'INTERVAL_MS', value: 1000, min: 100, max: 60000, precision: 100 },
                { type: 'field_number', name: 'SUCCESS_RATE', value: 70, min: 0, max: 100, precision: 1 },
                { type: 'field_number', name: 'MAX_EVENTS', value: 0, min: 0, precision: 1 },
            ],
            colour: virtualHookColour().colour,
            colourSecondary: virtualHookColour().colourSecondary,
            colourTertiary: virtualHookColour().colourTertiary,
            previousStatement: null,
            nextStatement: null,
            tooltip: localize(
                'Creates the virtual hook and applies its simulation configuration. Resets the hook to IDLE and clears its history.'
            ),
            category: window.Blockly.Categories.VirtualHook,
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('Initialize virtual hook'),
            description: localize(
                'Prepares the virtual hook with an event interval, a success rate and an optional event cap. 0 max events keeps the simulation running until it is stopped manually.'
            ),
        };
    },
});

defineVirtualHookGenerator('virtual_hook_initialize', block => {
    const interval = Math.max(100, Number(block.getFieldValue('INTERVAL_MS')) || 1000);
    const success_rate = Math.min(100, Math.max(0, Number(block.getFieldValue('SUCCESS_RATE')) || 0));
    const max_events = Math.max(0, Number(block.getFieldValue('MAX_EVENTS')) || 0);
    return `VirtualHook.initialize({ interval_ms: ${interval}, success_rate: ${success_rate}, max_events: ${max_events} });\n`;
});
