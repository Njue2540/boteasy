/**
 * Shared helpers for the Virtual Hook block family (Analysis Logic 🤖).
 */

export const VIRTUAL_HOOK_BLOCK_TYPES = [
    'virtual_hook',
    'virtual_hook_condition',
    'virtual_hook_outcome',
    'virtual_hook_fixed_count',
    'virtual_hook_hybrid',
];

export const virtualHookColour = () => window.Blockly.Colours.VirtualHook ?? window.Blockly.Colours.Special2;

/** Registers a block once and warns instead of silently overwriting a conflict. */
export const defineVirtualHookBlock = (type, definition) => {
    if (window.Blockly.Blocks[type]) {
        console.warn(`[Virtual Hook] Block type "${type}" is already registered — keeping the existing definition.`);
        return;
    }
    window.Blockly.Blocks[type] = definition;
};

export const defineVirtualHookGenerator = (type, generator) => {
    window.Blockly.JavaScript.javascriptGenerator.forBlock[type] = generator;
};

/** Common statement-block presentation shared by every hook block. */
export const virtualHookDefinition = () => ({
    colour: virtualHookColour().colour,
    colourSecondary: virtualHookColour().colourSecondary,
    colourTertiary: virtualHookColour().colourTertiary,
    previousStatement: null,
    nextStatement: null,
    category: window.Blockly.Categories.VirtualHook,
});

/**
 * Fails loudly (with the offending block types) when a hook block has no
 * JavaScript generator, instead of letting Blockly emit an opaque error later.
 */
export const assertVirtualHookGenerators = () => {
    const generator = window.Blockly?.JavaScript?.javascriptGenerator;
    if (!generator) {
        throw new Error('[Virtual Hook] Blockly JavaScript generator is not available; hook blocks cannot generate code.');
    }
    const missing = VIRTUAL_HOOK_BLOCK_TYPES.filter(type => typeof generator.forBlock?.[type] !== 'function');
    if (missing.length) {
        throw new Error(`[Virtual Hook] Missing JavaScript generator for block type(s): ${missing.join(', ')}`);
    }
};
