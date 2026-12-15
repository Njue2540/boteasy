/**
 * Shared helpers for the Digits block family.
 */

export const DIGITS_BLOCK_TYPES = [
    'digits_last_digits',
    'digits_condition',
    'digits_entry',
    'digits_set_stake',
    'digits_set_reset_stake',
    'digits_set_prediction_before',
    'digits_set_prediction_after',
    'digits_set_take_profit',
    'digits_set_martingale',
    'digits_stake_value',
    'digits_prediction_value',
    'digits_after_trade',
];

export const digitsColour = () => window.Blockly.Colours.Digits ?? window.Blockly.Colours.VirtualHook;

/** Registers a block once and warns instead of silently overwriting a conflict. */
export const defineDigitsBlock = (type, definition) => {
    if (window.Blockly.Blocks[type]) {
        console.warn(`[Digits] Block type "${type}" is already registered — keeping the existing definition.`);
        return;
    }
    window.Blockly.Blocks[type] = definition;
};

export const defineDigitsGenerator = (type, generator) => {
    window.Blockly.JavaScript.javascriptGenerator.forBlock[type] = generator;
};

/** Common statement-block presentation shared by every Digits block. */
export const digitsStatementDefinition = () => ({
    colour: digitsColour().colour,
    colourSecondary: digitsColour().colourSecondary,
    colourTertiary: digitsColour().colourTertiary,
    previousStatement: null,
    nextStatement: null,
    category: window.Blockly.Categories.Digits,
});

/** Common round value-block presentation. */
export const digitsValueDefinition = () => ({
    colour: digitsColour().colour,
    colourSecondary: digitsColour().colourSecondary,
    colourTertiary: digitsColour().colourTertiary,
    output: 'Boolean',
    outputShape: window.Blockly.OUTPUT_SHAPE_ROUND,
    category: window.Blockly.Categories.Digits,
});

/**
 * Fails loudly (with the offending block types) when a Digits block has no
 * JavaScript generator, instead of letting Blockly emit an opaque error later.
 */
export const assertDigitsGenerators = () => {
    const generator = window.Blockly?.JavaScript?.javascriptGenerator;
    if (!generator) {
        throw new Error('[Digits] Blockly JavaScript generator is not available; Digits blocks cannot generate code.');
    }
    const missing = DIGITS_BLOCK_TYPES.filter(type => typeof generator.forBlock?.[type] !== 'function');
    if (missing.length) {
        throw new Error(`[Digits] Missing JavaScript generator for block type(s): ${missing.join(', ')}`);
    }
};
