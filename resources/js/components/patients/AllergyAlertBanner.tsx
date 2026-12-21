import { AlertTriangle } from 'lucide-react';

interface AllergyAlertBannerProps {
    allergies: string[];
}

export function AllergyAlertBanner({ allergies }: AllergyAlertBannerProps) {
    if (!allergies || allergies.length === 0) {
        return null;
    }

    return (
        <div
            role="alert"
            aria-live="polite"
            className="sticky top-0 z-20 rounded-xl border-2 border-red-300 bg-gradient-to-r from-red-50 via-amber-50 to-red-50 p-4 shadow-sm dark:border-red-800/80 dark:from-red-950/70 dark:via-amber-950/50 dark:to-red-950/70"
        >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-600 text-white shadow-xs">
                        <AlertTriangle className="h-5 w-5" />
                    </div>
                    <div>
                        <p className="text-sm font-bold uppercase tracking-wide text-red-800 dark:text-red-200">
                            Alerta crítica — Alergias registradas
                        </p>
                        <p className="text-xs text-red-700/90 dark:text-red-300/90">
                            Verifica estas alergias antes de indicar medicamentos o procedimientos.
                        </p>
                    </div>
                </div>
                <div className="flex flex-wrap gap-1.5 sm:justify-end">
                    {allergies.map((allergy) => (
                        <span
                            key={allergy}
                            className="inline-flex items-center rounded-full border border-red-300 bg-white px-3 py-1 text-xs font-semibold text-red-800 shadow-2xs dark:border-red-800 dark:bg-red-950/90 dark:text-red-100"
                        >
                            {allergy}
                        </span>
                    ))}
                </div>
            </div>
        </div>
    );
}
