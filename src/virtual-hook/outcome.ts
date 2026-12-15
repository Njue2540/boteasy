/**
 * Outcome resolution for mirrored (virtual) trades.
 *
 * A virtual trade never reaches Deriv, so its result is derived from the same
 * tick stream the real trade would have used: the entry and exit quotes.
 */

export interface TVirtualOutcomeOptions {
    /** Digit barrier selected in the trade options, when the contract needs one. */
    prediction?: number | string;
}

const lastDigit = (quote: number) => {
    const digits = String(quote).replace('.', '');
    return Number(digits[digits.length - 1]);
};

export const evaluateVirtualOutcome = (
    contract_type: string,
    entry_quote: number,
    exit_quote: number,
    options: TVirtualOutcomeOptions = {}
): boolean => {
    const type = String(contract_type ?? '').toUpperCase();
    const entry = Number(entry_quote);
    const exit = Number(exit_quote);

    if (!Number.isFinite(entry) || !Number.isFinite(exit)) return false;

    const prediction = options.prediction === undefined ? null : Number(options.prediction);
    const exit_digit = lastDigit(exit);

    switch (type) {
        case 'CALL':
        case 'CALLE':
            return exit > entry;
        case 'PUT':
        case 'PUTE':
            return exit < entry;
        case 'DIGITMATCH':
            return prediction !== null && exit_digit === prediction;
        case 'DIGITDIFF':
            return prediction !== null && exit_digit !== prediction;
        case 'DIGITOVER':
            return prediction !== null && exit_digit > prediction;
        case 'DIGITUNDER':
            return prediction !== null && exit_digit < prediction;
        case 'DIGITEVEN':
            return exit_digit % 2 === 0;
        case 'DIGITODD':
            return exit_digit % 2 === 1;
        default:
            return exit > entry;
    }
};
