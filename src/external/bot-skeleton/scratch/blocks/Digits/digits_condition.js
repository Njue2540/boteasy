import { localize } from '@deriv-com/translations';
import { modifyContextMenu } from '../../utils';
import { defineDigitsBlock, defineDigitsGenerator, digitsStatementDefinition } from './helpers';

defineDigitsBlock('digits_condition', {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('Digits bot %1'),
            args0: [
                {
                    type: 'field_dropdown',
                    name: 'BARRIER',
                    options: [
                        [localize('Over 1'), 'over1'],
                        [localize('Over 2'), 'over2'],
                        [localize('Under 7'), 'under7'],
                        [localize('Under 8'), 'under8'],
                    ],
                },
            ],
            message1: localize('entry when losing digits under %1 %'),
            args1: [{ type: 'field_number', name: 'THRESHOLD', value: 10.3, min: 1, max: 100, precision: 0.1 }],
            message2: localize('over the last %1 ticks'),
            args2: [{ type: 'field_number', name: 'WINDOW', value: 1000, min: 10, max: 1000, precision: 1 }],
            ...digitsStatementDefinition(),
            tooltip: localize(
                'Runs on every tick. When every digit on the losing side of the barrier stays below the frequency threshold, the highest of those digits becomes the entry. Place this block inside "Run on every tick".'
            ),
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('Digits bot conditions'),
            description: localize(
                'Analyses digit frequency for Over 1, Over 2, Under 7 and Under 8 barriers and journals the entry.'
            ),
        };
    },
});

defineDigitsGenerator('digits_condition', block => {
    const barrier = block.getFieldValue('BARRIER') || 'over1';
    const threshold = Math.max(1, Math.min(100, Number(block.getFieldValue('THRESHOLD')) || 10.3));
    const window = Math.max(10, Math.min(1000, Number(block.getFieldValue('WINDOW')) || 1000));

    return `var _digits = Bot.getLastDigitList();
var _digits_message = Digits.analyze({ barrier: '${barrier}', threshold: ${threshold}, window: ${window}, digits: _digits });
Bot.notify({
    className: Digits.ready() ? 'journal__text--success' : 'journal__text--warn',
    message: _digits_message,
});\n`;
});
