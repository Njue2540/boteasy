import './digits_last_digits';
import './digits_condition';
import './digits_entry';
import './digits_money';
import { assertDigitsGenerators } from './helpers';

// Blocks are registered at import time (before any workspace is loaded) and the
// generator check runs immediately so a missing generator fails with a clear
// message instead of an opaque Blockly error at run time.
assertDigitsGenerators();
