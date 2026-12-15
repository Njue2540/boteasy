import { localize } from '@deriv-com/translations';
import { modifyContextMenu } from '../../utils';
import { defineVirtualHookBlock, defineVirtualHookGenerator, virtualHookDefinition } from './helpers';

defineVirtualHookBlock('virtual_hook_condition', {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('Condition Hook %1'),
            args0: [
                {
                    type: 'field_dropdown',
                    name: 'ENABLED',
                    options: [
                        [localize('Enabled'), 'TRUE'],
                        [localize('Disabled'), 'FALSE'],
                    ],
                },
            ],
            message1: localize('Start execution %1'),
            args1: [
                {
                    type: 'field_dropdown',
                    name: 'START_MODE',
                    options: [
                        [localize('Virtual'), 'virtual'],
                        [localize('Real'), 'real'],
                    ],
                },
            ],
            message2: localize('Enter after actual losses %1'),
            args2: [{ type: 'field_number', name: 'ENTER_AFTER_LOSSES', value: 1, min: 0, precision: 1 }],
            message3: localize('Return to real when %1'),
            args3: [{ type: 'input_value', name: 'CONDITION', check: 'Boolean' }],
            ...virtualHookDefinition(),
            tooltip: localize(
                'Stay virtual until a connected Bot Builder Boolean condition becomes true. This can use digit, percentage, streak, prediction, indicator or other Boolean logic.'
            ),
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('Virtual hook — Condition'),
            description: localize('Return to real trading when the connected Boolean condition becomes true.'),
        };
    },
});

defineVirtualHookGenerator('virtual_hook_condition', block => {
    const generator = window.Blockly.JavaScript.javascriptGenerator;
    const enabled = block.getFieldValue('ENABLED') === 'TRUE';
    const start_mode = block.getFieldValue('START_MODE') === 'virtual' ? 'virtual' : 'real';
    const enter_after = Math.max(0, Number(block.getFieldValue('ENTER_AFTER_LOSSES')) || 0);
    const condition = generator.valueToCode(block, 'CONDITION', generator.ORDER_NONE) || 'false';

    return `VirtualHook.configure({ kind: 'condition', enabled: ${enabled}, start_mode: '${start_mode}', enter_after_actual_losses: ${enter_after}, condition: !!(${condition}) });\n`;
});
