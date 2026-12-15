import { localize } from '@deriv-com/translations';
import { modifyContextMenu } from '../../utils';
import { defineDigitsBlock, defineDigitsGenerator, digitsStatementDefinition } from './helpers';

defineDigitsBlock('digits_last_digits', {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('Show last %1 digits and journal them'),
            args0: [{ type: 'field_number', name: 'DIGIT_COUNT', value: 10, min: 1, max: 1000, precision: 1 }],
            ...digitsStatementDefinition(),
            tooltip: localize(
                'Reads the most recent tick digits, writes them into the journal and updates the run panel.'
            ),
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('Last digits → journal'),
            description: localize(
                'Shows the last N digits of the tick stream and writes the same message into the journal.'
            ),
        };
    },
});

defineDigitsGenerator('digits_last_digits', block => {
    const count = Math.max(1, Math.min(1000, Number(block.getFieldValue('DIGIT_COUNT')) || 10));

    return `(function () {
    var _digits = Bot.getLastDigitList();
    var _count = Math.min(${count}, _digits.length);
    var _tail = _digits.slice(_digits.length - _count).join(' ');
    Bot.notify({ className: 'journal__text', message: 'Last ' + _count + ' digits: ' + _tail });
})();\n`;
});
