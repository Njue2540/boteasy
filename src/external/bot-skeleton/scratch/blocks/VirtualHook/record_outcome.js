import { localize } from '@deriv-com/translations';
import { modifyContextMenu } from '../../utils';
import { defineVirtualHookBlock, defineVirtualHookGenerator, virtualHookColour } from './helpers';

defineVirtualHookBlock('virtual_hook_record_outcome', {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('record %1 outcome with label %2'),
            args0: [
                {
                    type: 'field_dropdown',
                    name: 'OUTCOME',
                    options: [
                        [localize('successful'), 'success'],
                        [localize('unsuccessful'), 'failure'],
                    ],
                },
                { type: 'input_value', name: 'LABEL', check: 'String' },
            ],
            colour: virtualHookColour().colour,
            colourSecondary: virtualHookColour().colourSecondary,
            colourTertiary: virtualHookColour().colourTertiary,
            previousStatement: null,
            nextStatement: null,
            tooltip: localize(
                'Records an outcome from the workspace into the simulation history with a timestamp and a consistent event identifier.'
            ),
            category: window.Blockly.Categories.VirtualHook,
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('Record simulation outcome'),
            description: localize(
                'Adds a manually observed outcome (success or failure) to the virtual simulation history and statistics.'
            ),
        };
    },
});

defineVirtualHookGenerator('virtual_hook_record_outcome', block => {
    const generator = window.Blockly.JavaScript.javascriptGenerator;
    const outcome = block.getFieldValue('OUTCOME') === 'failure' ? 'failure' : 'success';
    const label = generator.valueToCode(block, 'LABEL', generator.ORDER_NONE) || "''";
    return `VirtualHook.recordOutcome('${outcome}', ${label});\n`;
});
