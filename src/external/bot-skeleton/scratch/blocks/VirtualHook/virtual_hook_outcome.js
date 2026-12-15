import { localize } from '@deriv-com/translations';
import { modifyContextMenu } from '../../utils';
import { defineVirtualHookBlock, defineVirtualHookGenerator, virtualHookDefinition } from './helpers';

defineVirtualHookBlock('virtual_hook_outcome', {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('Outcome Hook %1'),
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
            message3: localize('Return rule %1'),
            args3: [
                {
                    type: 'field_dropdown',
                    name: 'RETURN_RULE',
                    options: [
                        [localize('Consecutive virtual wins'), 'consecutive_wins'],
                        [localize('Consecutive virtual losses'), 'consecutive_losses'],
                        [localize('Virtual wins within window'), 'wins_in_window'],
                        [localize('Virtual losses within window'), 'losses_in_window'],
                        [localize('Pattern'), 'pattern'],
                    ],
                },
            ],
            message4: localize('Target %1'),
            args4: [{ type: 'field_number', name: 'TARGET', value: 2, min: 1, precision: 1 }],
            message5: localize('within window %1'),
            args5: [{ type: 'field_number', name: 'WINDOW', value: 3, min: 1, precision: 1 }],
            message6: localize('Pattern (for pattern rule) %1'),
            args6: [{ type: 'field_input', name: 'PATTERN', text: 'LLW' }],
            ...virtualHookDefinition(),
            tooltip: localize(
                'Return from virtual mode using virtual outcomes: consecutive wins/losses, wins/losses inside a rolling window, or an exact W/L pattern.'
            ),
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('Virtual hook — Outcome'),
            description: localize('Return from virtual mode using virtual outcomes.'),
        };
    },
});

defineVirtualHookGenerator('virtual_hook_outcome', block => {
    const enabled = block.getFieldValue('ENABLED') === 'TRUE';
    const start_mode = block.getFieldValue('START_MODE') === 'virtual' ? 'virtual' : 'real';
    const enter_after = Math.max(0, Number(block.getFieldValue('ENTER_AFTER_LOSSES')) || 0);
    const return_rule = block.getFieldValue('RETURN_RULE');
    const target = Math.max(1, Number(block.getFieldValue('TARGET')) || 1);
    const window_size = Math.max(1, Number(block.getFieldValue('WINDOW')) || 1);
    const pattern = String(block.getFieldValue('PATTERN') || '')
        .toUpperCase()
        .replace(/[^WL]/g, '');

    return `VirtualHook.configure({ kind: 'outcome', enabled: ${enabled}, start_mode: '${start_mode}', enter_after_actual_losses: ${enter_after}, return_rule: '${return_rule}', target: ${target}, window: ${window_size}, pattern: '${pattern}' });\n`;
});
