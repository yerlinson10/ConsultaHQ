import type { InsurerItem, MedicalServiceItem } from '@/types';

function getCsrfToken(): string {
    return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';
}

export async function quickCreateInsurer(name: string): Promise<InsurerItem> {
    const response = await fetch('/billing/insurers/quick', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-CSRF-TOKEN': getCsrfToken(),
        },
        body: JSON.stringify({ name: name.trim() }),
    });

    if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
            message?: string;
            errors?: Record<string, string[]>;
        } | null;
        const firstError = payload?.errors ? Object.values(payload.errors)[0]?.[0] : null;
        throw new Error(firstError || payload?.message || 'No se pudo crear la aseguradora.');
    }

    return (await response.json()) as InsurerItem;
}

export function resolvePatientInsurerId(
    insurers: InsurerItem[],
    insurerId?: number | null,
    insuranceProvider?: string | null,
): string {
    if (insurerId) {
        const found = insurers.find((i) => i.id === insurerId);
        if (found) return String(found.id);
    }

    const provider = insuranceProvider?.trim().toLowerCase();
    if (provider) {
        const matched = insurers.find((i) => i.name.trim().toLowerCase() === provider);
        if (matched) return String(matched.id);
    }

    return '';
}

export function getServiceCoverageCents(
    service: MedicalServiceItem | null | undefined,
    insurerId: string | number | null | undefined,
): number | null {
    if (!service || !insurerId) return null;
    const key = String(insurerId);
    const coverages = service.insurer_coverages;
    if (!coverages || !(key in coverages)) return null;
    return coverages[key];
}
