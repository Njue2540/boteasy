/**
 * Shared helpers for the Virtual Hook block family.
 */

export const VIRTUAL_HOOK_BLOCK_TYPES = [
    'virtual_hook_initialize',
    'virtual_hook_start',
    'virtual_hook_pause',
    'virtual_hook_resume',
    'virtual_hook_stop',
    'virtual_hook_reset',
    'virtual_hook_read_state',
    'virtual_hook_record_outcome',
    'virtual_hook_statistics',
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
