import './virtual_hook';
import './virtual_hook_condition';
import './virtual_hook_outcome';
import './virtual_hook_fixed_count';
import './virtual_hook_hybrid';
import { assertVirtualHookGenerators } from './helpers';

// Blocks are registered at import time (before any workspace is loaded) and the
// generator check runs immediately so a missing generator fails with a clear
// message instead of an opaque Blockly error at run time.
assertVirtualHookGenerators();
