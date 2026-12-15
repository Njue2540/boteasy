import { localize } from '@deriv-com/translations';
import { modifyContextMenu } from '../../utils';
import { defineDigitsBlock, defineDigitsGenerator, digitsValueDefinition } from './helpers';

defineDigitsBlock('digits_entry', {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('Digits entry ready'),
            ...digitsValueDefinition(),
            tooltip: localize(
                'True when the last Digits bot analysis found every losing-side digit below the threshold. Use it in Purchase conditions.'
            ),
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('Digits entry ready'),
            description: localize('Returns true when the Digits bot conditions allow an entry.'),
        };
    },
});

defineDigitsGenerator('digits_entry', () => [
    'Digits.ready()',
    window.Blockly.JavaScript.javascriptGenerator.ORDER_ATOMIC,
]);
