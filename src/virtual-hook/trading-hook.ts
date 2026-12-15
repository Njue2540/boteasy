/**
 * Trading-aware Virtual Hook.
 *
 * The hook gates the Deriv trade engine: while it is in `virtual` mode the
 * engine mirrors qualified trades with zero financial stake, and it only
 * returns to real execution once the configured return rule is satisfied.
 *
 * Every block of the "Analysis Logic 🤖" family configures this single,
 * authoritative instance.
 */

export type THookKind = 'simple' | 'condition' | 'outcome' | 'fixed_count' | 'hybrid';

export type TExecutionMode = 'virtual' | 'real';

export type TReturnRule =
    | 'consecutive_wins'
    | 'consecutive_losses'
    | 'wins_in_window'
    | 'losses_in_window'
    | 'pattern';

export interface TVirtualHookConfig {
    kind: THookKind;
    enabled: boolean;
    start_mode: TExecutionMode;
    /** Consecutive real losses that put the hook into virtual mode. */
    enter_after_actual_losses: number;
    /** Simple hook: consecutive virtual wins needed to trade real again. */
    return_after_consecutive_wins: number;
    /** Outcome hook: rule used to leave virtual mode. */
    return_rule: TReturnRule;
    target: number;
    window: number;
    pattern: string;
    /** Fixed count hook: virtual trades executed before one real recovery attempt. */
    virtual_trades_before_real: number;
    /** Hybrid hook: minimum number of virtual trades. */
    virtual_trade_count: number;
    combine: 'AND' | 'OR';
    /** Condition hook: connected Bot Builder boolean condition. */
    condition: boolean;
}

export interface TVirtualHookSnapshot {
    config: TVirtualHookConfig;
    mode: TExecutionMode;
    actual_losses: number;
    virtual_trades: number;
    virtual_wins: number;
    virtual_losses: number;
    consecutive_virtual_wins: number;
}

export const DEFAULT_HOOK_CONFIG: TVirtualHookConfig = {
    kind: 'simple',
    enabled: false,
    start_mode: 'real',
    enter_after_actual_losses: 2,
    return_after_consecutive_wins: 1,
    return_rule: 'consecutive_wins',
    target: 2,
    window: 3,
    pattern: 'LLW',
    virtual_trades_before_real: 3,
    virtual_trade_count: 3,
    combine: 'AND',
    condition: false,
};

const HOOK_KINDS: THookKind[] = ['simple', 'condition', 'outcome', 'fixed_count', 'hybrid'];

const RETURN_RULES: TReturnRule[] = [
    'consecutive_wins',
    'consecutive_losses',
    'wins_in_window',
    'losses_in_window',
    'pattern',
];

const clampInt = (value: unknown, fallback: number, min: number, max: number) => {
    const parsed = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(max, Math.max(min, Math.round(parsed)));
};

const normalizePattern = (value: unknown) => {
    const normalized = String(value ?? '')
        .toUpperCase()
        .replace(/[^WL]/g, '');
    return normalized || DEFAULT_HOOK_CONFIG.pattern;
};

/** Coerces block/interpreter input into a complete, bounded configuration. */
export const normalizeHookConfig = (input: Partial<TVirtualHookConfig> = {}): TVirtualHookConfig => {
    const kind = HOOK_KINDS.includes(input.kind as THookKind) ? (input.kind as THookKind) : 'simple';
    const return_rule = RETURN_RULES.includes(input.return_rule as TReturnRule)
        ? (input.return_rule as TReturnRule)
        : DEFAULT_HOOK_CONFIG.return_rule;

    return {
        kind,
        enabled: input.enabled === true || input.enabled === ('true' as unknown as boolean),
        start_mode: input.start_mode === 'virtual' ? 'virtual' : 'real',
        enter_after_actual_losses: clampInt(input.enter_after_actual_losses, 2, 0, 1000),
        return_after_consecutive_wins: clampInt(input.return_after_consecutive_wins, 1, 1, 1000),
        return_rule,
        target: clampInt(input.target, 2, 1, 1000),
        window: clampInt(input.window, 3, 1, 1000),
        pattern: normalizePattern(input.pattern),
        virtual_trades_before_real: clampInt(input.virtual_trades_before_real, 3, 1, 1000),
        virtual_trade_count: clampInt(input.virtual_trade_count, 3, 1, 1000),
        combine: input.combine === 'OR' ? 'OR' : 'AND',
        condition: input.condition === true,
    };
};

/** Config keys that must not reset the running hook when they change. */
const runtimeSignature = (config: TVirtualHookConfig) =>
    JSON.stringify({ ...config, condition: undefined, kind: undefined });

export class VirtualHookTradingHook {
    private config: TVirtualHookConfig = { ...DEFAULT_HOOK_CONFIG };
    private signature = runtimeSignature(DEFAULT_HOOK_CONFIG);
    private mode: TExecutionMode = 'real';
    private actual_losses = 0;
    private virtual_results: boolean[] = [];
    private last_result_virtual = false;
    private listeners = new Set<() => void>();

    getConfig(): TVirtualHookConfig {
        return this.config;
    }

    getMode(): TExecutionMode {
        return this.mode;
    }

    isEnabled(): boolean {
        return this.config.enabled;
    }

    /** True while the trade engine must mirror trades instead of buying them. */
    shouldExecuteVirtually(): boolean {
        return this.config.enabled && this.mode === 'virtual';
    }

    getSnapshot(): TVirtualHookSnapshot {
        const wins = this.virtual_results.filter(Boolean).length;
        return {
            config: this.config,
            mode: this.mode,
            actual_losses: this.actual_losses,
            virtual_trades: this.virtual_results.length,
            virtual_wins: wins,
            virtual_losses: this.virtual_results.length - wins,
            consecutive_virtual_wins: this.consecutiveWins(),
        };
    }

    subscribe(listener: () => void): () => void {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }

    /**
     * Applies the configuration generated by a hook block. The block runs on
     * every purchase pass, so the runtime counters are only reset when the
     * execution settings themselves change.
     */
    configure(input: Partial<TVirtualHookConfig> = {}): TVirtualHookSnapshot {
        const next = normalizeHookConfig(input);
        const signature = runtimeSignature(next);
        this.config = next;

        if (signature !== this.signature) {
            this.signature = signature;
            this.resetRuntime();
        }

        this.notify();
        return this.getSnapshot();
    }

    reset(): TVirtualHookSnapshot {
        this.config = { ...DEFAULT_HOOK_CONFIG };
        this.signature = runtimeSignature(this.config);
        this.resetRuntime();
        this.notify();
        return this.getSnapshot();
    }

    /**
     * True when the most recently settled contract was a mirrored hook trade.
     * The strategy blocks use it so a virtual result never moves the real stake.
     */
    lastWasVirtual(): boolean {
        return this.last_result_virtual;
    }

    /** Called by the engine once a real contract has been settled. */
    onActualResult(won: boolean): void {
        this.last_result_virtual = false;
        if (!this.config.enabled || this.mode === 'virtual') return;

        this.actual_losses = won ? 0 : this.actual_losses + 1;

        if (
            this.config.enter_after_actual_losses > 0 &&
            this.actual_losses >= this.config.enter_after_actual_losses
        ) {
            this.enterVirtualMode();
            return;
        }

        this.notify();
    }

    /** Called by the engine once a mirrored (virtual) trade has been settled. */
    onVirtualResult(won: boolean): void {
        this.last_result_virtual = true;
        if (this.mode !== 'virtual') return;

        this.virtual_results.push(won);

        if (this.shouldReturnToReal()) {
            this.mode = 'real';
            this.actual_losses = 0;
            this.virtual_results = [];
        }

        this.notify();
    }

    private enterVirtualMode() {
        this.mode = 'virtual';
        this.virtual_results = [];
        this.notify();
    }

    private resetRuntime() {
        this.mode = this.config.enabled && this.config.start_mode === 'virtual' ? 'virtual' : 'real';
        this.actual_losses = 0;
        this.virtual_results = [];
    }

    private notify() {
        this.listeners.forEach(listener => listener());
    }

    private consecutiveWins(): number {
        let count = 0;
        for (let i = this.virtual_results.length - 1; i >= 0; i -= 1) {
            if (!this.virtual_results[i]) break;
            count += 1;
        }
        return count;
    }

    private consecutiveLosses(): number {
        let count = 0;
        for (let i = this.virtual_results.length - 1; i >= 0; i -= 1) {
            if (this.virtual_results[i]) break;
            count += 1;
        }
        return count;
    }

    private matchesPattern(): boolean {
        const { pattern } = this.config;
        if (this.virtual_results.length < pattern.length) return false;

        const tail = this.virtual_results.slice(-pattern.length);
        return tail.every((won, index) => (pattern[index] === 'W' ? won : !won));
    }

    private outcomeRuleSatisfied(): boolean {
        const { return_rule, target, window } = this.config;

        switch (return_rule) {
            case 'consecutive_wins':
                return this.consecutiveWins() >= target;
            case 'consecutive_losses':
                return this.consecutiveLosses() >= target;
            case 'wins_in_window': {
                const results = this.virtual_results.slice(-window);
                return results.filter(Boolean).length >= target;
            }
            case 'losses_in_window': {
                const results = this.virtual_results.slice(-window);
                return results.filter(won => !won).length >= target;
            }
            case 'pattern':
                return this.matchesPattern();
            default:
                return false;
        }
    }

    private shouldReturnToReal(): boolean {
        const { kind, condition } = this.config;
        const countReached = this.virtual_results.length >= this.config.virtual_trade_count;

        switch (kind) {
            case 'condition':
                return condition;
            case 'outcome':
                return this.outcomeRuleSatisfied();
            case 'fixed_count':
                return this.virtual_results.length >= this.config.virtual_trades_before_real;
            case 'hybrid':
                return this.config.combine === 'OR'
                    ? countReached || condition
                    : countReached && condition;
            case 'simple':
            default:
                return this.consecutiveWins() >= this.config.return_after_consecutive_wins;
        }
    }
}

export const virtualHookTrading = new VirtualHookTradingHook();
