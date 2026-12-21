export const PHONE_MAX_LENGTH = 12; // 000-000-0000
export const CEDULA_MAX_LENGTH = 13; // 000-0000000-0

/**
 * Normaliza un número telefónico en tiempo real al formato 000-000-0000 (máx. 10 dígitos).
 */
export function formatPhone(value: string): string {
    const digits = value.replace(/\D/g, '').slice(0, 10);

    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}

/**
 * Normaliza una cédula en tiempo real al formato 000-0000000-0 (máx. 11 dígitos).
 */
export function formatCedula(value: string): string {
    const digits = value.replace(/\D/g, '').slice(0, 11);

    if (digits.length <= 3) return digits;
    if (digits.length <= 10) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    return `${digits.slice(0, 3)}-${digits.slice(3, 10)}-${digits.slice(10)}`;
}

export function isCompletePhone(value: string): boolean {
    return value.replace(/\D/g, '').length === 10;
}

export function isCompleteCedula(value: string): boolean {
    return value.replace(/\D/g, '').length === 11;
}
