import { localize } from '@deriv-com/translations';
import { modifyContextMenu } from '../../utils';
import { defineVirtualHookBlock, defineVirtualHookGenerator, virtualHookDefinition } from './helpers';

defineVirtualHookBlock('virtual_hook_hybrid', {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('Hybrid Hook %1'),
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
            message3: localize('Virtual trade count %1'),
            args3: [{ type: 'field_number', name: 'VIRTUAL_TRADES', value: 3, min: 1, precision: 1 }],
            message4: localize('combine %1'),
            args4: [
                {
                    type: 'field_dropdown',
                    name: 'COMBINE',
                    options: [
                        [localize('AND'), 'AND'],
                        [localize('OR'), 'OR'],
                    ],
                },
            ],
            message5: localize('Condition %1'),
            args5: [{ type: 'input_value', name: 'CONDITION', check: 'Boolean' }],
            ...virtualHookDefinition(),
            tooltip: localize(
                'Combine a minimum virtual-trade count with any connected Boolean condition. AND requires both; OR returns to real when either side is satisfied.'
            ),
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('Virtual hook — Hybrid'),
            description: localize('Combine a virtual-trade count with a connected Boolean condition.'),
        };
    },
});

defineVirtualHookGenerator('virtual_hook_hybrid', block => {
    const generator = window.Blockly.JavaScript.javascriptGenerator;
    const enabled = block.getFieldValue('ENABLED') === 'TRUE';
    const start_mode = block.getFieldValue('START_MODE') === 'virtual' ? 'virtual' : 'real';
    const enter_after = Math.max(0, Number(block.getFieldValue('ENTER_AFTER_LOSSES')) || 0);
    const virtual_trades = Math.max(1, Number(block.getFieldValue('VIRTUAL_TRADES')) || 1);
    const combine = block.getFieldValue('COMBINE') === 'OR' ? 'OR' : 'AND';
    const condition = generator.valueToCode(block, 'CONDITION', generator.ORDER_NONE) || 'false';

    return `VirtualHook.configure({ kind: 'hybrid', enabled: ${enabled}, start_mode: '${start_mode}', enter_after_actual_losses: ${enter_after}, virtual_trade_count: ${virtual_trades}, combine: '${combine}', condition: !!(${condition}) });\n`;
});
