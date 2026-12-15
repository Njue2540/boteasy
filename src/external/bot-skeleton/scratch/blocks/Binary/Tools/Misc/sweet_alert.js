import { localize } from '@deriv-com/translations';
import { config } from '../../../../../constants/config';
import { emptyTextValidator, modifyContextMenu } from '../../../../utils';

window.Blockly.Blocks.sweet_alert = {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('Show SweetAlert {{ notification_type }} notification: {{ input_message }}', {
                notification_type: '%1',
                input_message: '%2',
            }),
            args0: [
                {
                    type: 'field_dropdown',
                    name: 'NOTIFICATION_TYPE',
                    options: config().lists.NOTIFICATION_TYPE,
                },
                {
                    type: 'input_value',
                    name: 'MESSAGE',
                    check: null,
                },
            ],
            colour: window.Blockly.Colours.Special3.colour,
            colourSecondary: window.Blockly.Colours.Special3.colourSecondary,
            colourTertiary: window.Blockly.Colours.Special3.colourTertiary,
            previousStatement: null,
            nextStatement: null,
            tooltip: localize('Shows a notification as a SweetAlert popup message'),
            category: window.Blockly.Categories.Miscellaneous,
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
    meta() {
        return {
            display_name: localize('SweetAlert notification'),
            description: localize(
                'This block shows a message as a SweetAlert popup notification. You can choose the colour of the notification.'
            ),
        };
    },
    getRequiredValueInputs() {
        return {
            MESSAGE: emptyTextValidator,
        };
    },
};

window.Blockly.JavaScript.javascriptGenerator.forBlock.sweet_alert = block => {
    const notificationType = block.getFieldValue('NOTIFICATION_TYPE');

    const message =
        window.Blockly.JavaScript.javascriptGenerator.valueToCode(
            block,
            'MESSAGE',
            window.Blockly.JavaScript.javascriptGenerator.ORDER_ATOMIC
        ) || `"${localize('<empty message>')}"`;

    const code = `Bot.sweetAlert({ className: 'journal__text--${notificationType}', message: ${message} });\n`;
    return code;
};
