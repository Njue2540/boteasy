import { localize } from '@deriv-com/translations';
import { modifyContextMenu } from '../../utils';
import { defineVirtualHookBlock, defineVirtualHookGenerator, virtualHookDefinition } from './helpers';

defineVirtualHookBlock('virtual_hook_fixed_count', {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('Fixed Count Hook %1'),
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
            message3: localize('Virtual trades before real %1'),
            args3: [{ type: 'field_number', name: 'VIRTUAL_TRADES', value: 3, min: 1, precision: 1 }],
            ...virtualHookDefinition(),
            tooltip: localize(
                'After the configured real-loss trigger, execute exactly N virtual trades. Their win/loss results are ignored, then one real recovery attempt is allowed.'
            ),
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('Virtual hook — Fixed count'),
            description: localize(
                'Execute exactly N virtual trades after the real-loss trigger, then allow one real recovery attempt.'
            ),
        };
    },
});

defineVirtualHookGenerator('virtual_hook_fixed_count', block => {
    const enabled = block.getFieldValue('ENABLED') === 'TRUE';
    const start_mode = block.getFieldValue('START_MODE') === 'virtual' ? 'virtual' : 'real';
    const enter_after = Math.max(0, Number(block.getFieldValue('ENTER_AFTER_LOSSES')) || 0);
    const virtual_trades = Math.max(1, Number(block.getFieldValue('VIRTUAL_TRADES')) || 1);

    return `VirtualHook.configure({ kind: 'fixed_count', enabled: ${enabled}, start_mode: '${start_mode}', enter_after_actual_losses: ${enter_after}, virtual_trades_before_real: ${virtual_trades} });\n`;
});
