export type CurrencyCode = 'DOP' | 'USD';

export function getCurrencySymbol(currency: string = 'DOP'): string {
    const code = currency.toUpperCase();
    if (code === 'USD') return 'US$';
    if (code === 'EUR') return '€';
    return 'RD$';
}

export function formatMoney(cents: number, currency: string = 'DOP'): string {
    const symbol = getCurrencySymbol(currency);
    const amount = (cents / 100).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

    return `${symbol} ${amount}`;
}

/**
 * Safely parses user-typed currency strings into integer cents.
 * Handles both dot decimals ("1500.50", "1,500.50") and comma decimals ("1500,50", "1.500,50").
 */
export function parseMoneyInputToCents(raw: string): number {
    const trimmed = raw.replace(/[^0-9.,]/g, '').trim();
    if (!trimmed) return 0;

    let normalized = trimmed;
    const hasComma = trimmed.includes(',');
    const hasDot = trimmed.includes('.');

    if (hasComma && hasDot) {
        // Whichever separator appears last is the decimal separator
        const lastComma = trimmed.lastIndexOf(',');
        const lastDot = trimmed.lastIndexOf('.');
        if (lastComma > lastDot) {
            normalized = trimmed.replace(/\./g, '').replace(',', '.');
        } else {
            normalized = trimmed.replace(/,/g, '');
        }
    } else if (hasComma) {
        const parts = trimmed.split(',');
        if (parts.length === 2 && parts[1].length <= 2) {
            normalized = `${parts[0]}.${parts[1]}`;
        } else {
            normalized = trimmed.replace(/,/g, '');
        }
    }

    const parsed = Number.parseFloat(normalized);
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return Math.round(parsed * 100);
}

export function centsToInputValue(cents: number | null | undefined): string {
    if (cents === null || cents === undefined) return '';
    return (cents / 100).toFixed(2);
}
