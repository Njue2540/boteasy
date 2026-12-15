import { localize } from '@deriv-com/translations';
import { modifyContextMenu } from '../../utils';
import { defineVirtualHookBlock, defineVirtualHookGenerator, virtualHookDefinition } from './helpers';

defineVirtualHookBlock('virtual_hook', {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('Virtual Hook %1'),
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
            args2: [{ type: 'field_number', name: 'ENTER_AFTER_LOSSES', value: 2, min: 0, precision: 1 }],
            message3: localize('Return to real after consecutive virtual wins %1'),
            args3: [{ type: 'field_number', name: 'RETURN_AFTER_WINS', value: 1, min: 1, precision: 1 }],
            ...virtualHookDefinition(),
            tooltip: localize(
                'Mirrors qualified trades with zero financial stake. Choose whether execution starts in virtual or real mode; virtual losses stay virtual until the configured consecutive virtual wins are reached.'
            ),
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('Virtual hook'),
            description: localize(
                'Mirrors qualified trades with zero financial stake until the configured consecutive virtual wins are reached.'
            ),
        };
    },
});

defineVirtualHookGenerator('virtual_hook', block => {
    const enabled = block.getFieldValue('ENABLED') === 'TRUE';
    const start_mode = block.getFieldValue('START_MODE') === 'virtual' ? 'virtual' : 'real';
    const enter_after = Math.max(0, Number(block.getFieldValue('ENTER_AFTER_LOSSES')) || 0);
    const return_after = Math.max(1, Number(block.getFieldValue('RETURN_AFTER_WINS')) || 1);

    return `VirtualHook.configure({ kind: 'simple', enabled: ${enabled}, start_mode: '${start_mode}', enter_after_actual_losses: ${enter_after}, return_after_consecutive_wins: ${return_after} });\n`;
});
