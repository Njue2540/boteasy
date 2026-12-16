import { localize } from '@deriv-com/translations';
import { modifyContextMenu } from '../../utils';
import { defineDigitsBlock, defineDigitsGenerator, digitsColour, digitsStatementDefinition } from './helpers';

/**
 * Digits money management blocks.
 *
 * The settings blocks fill the "Run once at start" section, the two value
 * blocks feed the trade options (stake and prediction), and the restart-rules
 * block lives in "Restart trading conditions".
 */

const SETTERS = [
    { type: 'digits_set_stake', message: 'set Digits stake to %1', api: 'stake', value: 0.5, min: 0.01, precision: 0.01 },
    {
        type: 'digits_set_reset_stake',
        message: 'set Digits reset stake to %1',
        api: 'reset_stake',
        value: 0.5,
        min: 0.01,
        precision: 0.01,
    },
    {
        type: 'digits_set_prediction_before',
        message: 'set Digits prediction before loss to %1',
        api: 'prediction_before_loss',
        value: 1,
        min: 0,
        max: 9,
        precision: 1,
    },
    {
        type: 'digits_set_prediction_after',
        message: 'set Digits prediction after loss to %1',
        api: 'prediction_after_loss',
        value: 3,
        min: 0,
        max: 9,
        precision: 1,
    },
    {
        type: 'digits_set_take_profit',
        message: 'set Digits take profit to %1',
        api: 'take_profit',
        value: 0.5,
        min: 0,
        precision: 0.01,
    },
    {
        type: 'digits_set_martingale',
        message: 'set Digits martingale to %1',
        api: 'martingale',
        value: 2,
        min: 1,
        precision: 0.1,
    },
];

const digitsNumberDefinition = () => ({
    colour: digitsColour().colour,
    colourSecondary: digitsColour().colourSecondary,
    colourTertiary: digitsColour().colourTertiary,
    output: 'Number',
    outputShape: window.Blockly.OUTPUT_SHAPE_ROUND,
    category: window.Blockly.Categories.Digits,
});

SETTERS.forEach(({ type, message, api, value, min, max, precision }) => {
    defineDigitsBlock(type, {
        init() {
            this.jsonInit(this.definition());
        },
        definition() {
            return {
                message0: localize(message),
                args0: [{ type: 'field_number', name: 'VALUE', value, min, max, precision }],
                ...digitsStatementDefinition(),
                tooltip: localize('Digits money management setting. Place it inside "Run once at start".'),
            };
        },
        customContextMenu(menu) {
            modifyContextMenu(menu);
        },
        meta() {
            return {
                display_name: localize(message.replace('%1', '').trim()),
                description: localize('Sets one Digits money management value for the strategy.'),
            };
        },
    });

    defineDigitsGenerator(type, block => {
        const amount = Number(block.getFieldValue('VALUE'));
        const literal = Number.isFinite(amount) ? amount : value;
        // Every setting is generated as a variable first, so the value stays
        // readable and can be reused by later blocks, then handed to the engine.
        return `var digits_${api} = ${literal};\nDigits.${api}(digits_${api});\n`;
    });
});

defineDigitsBlock('digits_stake_value', {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('Digits stake'),
            ...digitsNumberDefinition(),
            tooltip: localize(
                'Current stake: the base stake, the reset stake after a win, or the martingale stake after a loss.'
            ),
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('Digits stake'),
            description: localize('Current stake managed by the Digits restart rules.'),
        };
    },
});

defineDigitsGenerator('digits_stake_value', () => [
    'Digits.current_stake()',
    window.Blockly.JavaScript.javascriptGenerator.ORDER_ATOMIC,
]);

defineDigitsBlock('digits_prediction_value', {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('Digits prediction'),
            ...digitsNumberDefinition(),
            tooltip: localize(
                'Current prediction digit: "before loss" while winning, "after loss" once the last trade lost.'
            ),
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('Digits prediction'),
            description: localize('Current prediction digit managed by the Digits restart rules.'),
        };
    },
});

defineDigitsGenerator('digits_prediction_value', () => [
    'Digits.current_prediction()',
    window.Blockly.JavaScript.javascriptGenerator.ORDER_ATOMIC,
]);

defineDigitsBlock('digits_after_trade', {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('Digits restart rules'),
            message1: localize('last trade profit %1'),
            args1: [{ type: 'input_value', name: 'PROFIT' }],
            ...digitsStatementDefinition(),
            tooltip: localize(
                'Journals every result, resets the stake after a win, stops at take profit, and keeps the virtual hook recovering after a loss.'
            ),
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('Digits restart rules'),
            description: localize(
                'Journals the result, resets the stake after a win, stops at take profit and lets the virtual hook recover after a loss.'
            ),
        };
    },
    restricted_parents: ['after_purchase'],
});

defineDigitsGenerator('digits_after_trade', block => {
    const generator = window.Blockly.JavaScript.javascriptGenerator;
    const profit = generator.valueToCode(block, 'PROFIT', generator.ORDER_ATOMIC) || 'Bot.readDetails(4)';

    return `var _digits_profit = ${profit};
var _digits_is_virtual = Bot.isVirtual();
var _digits_message = Digits.result(_digits_profit, _digits_is_virtual);
Bot.notify({
    className: _digits_is_virtual
        ? 'journal__text'
        : _digits_profit > 0
          ? 'journal__text--success'
          : 'journal__text--warn',
    message: _digits_message,
});
if (Digits.stopped()) {
    Bot.sweetAlert({
        className: 'journal__text--success',
        message: 'Take profit reached: ' + Digits.total_profit().toFixed(2),
    });
} else {
    Bot.isTradeAgain(true);
    return true;
}\n`;
});
