import './initialize';
import './start';
import './pause';
import './resume';
import './stop';
import './reset';
import './read_state';
import './record_outcome';
import './statistics';
import { assertVirtualHookGenerators } from './helpers';

// Blocks are registered at import time (before any workspace is loaded) and the
// generator check runs immediately so a missing generator fails with a clear
// message instead of an opaque Blockly error at run time.
assertVirtualHookGenerators();
