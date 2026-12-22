import { useRef, type KeyboardEvent } from 'react';
import { Head } from '@inertiajs/react';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAppearance } from '@/hooks/useAppearance';
import { SettingsLayout } from '@/layouts/SettingsLayout';
import { cn } from '@/lib/utils';
import type { AppearanceMode } from '@/types';

interface AppearanceProps {
    appearance: AppearanceMode;
}

const THEME_OPTIONS: {
    value: AppearanceMode;
    label: string;
    description: string;
    icon: typeof Sun;
}[] = [
    {
        value: 'light',
        label: 'Claro',
        description: 'Superficies luminosas pensadas para entornos bien iluminados.',
        icon: Sun,
    },
    {
        value: 'dark',
        label: 'Oscuro',
        description: 'Tonos profundos que reducen la fatiga visual en jornadas largas.',
        icon: Moon,
    },
    {
        value: 'system',
        label: 'Sistema',
        description: 'Se adapta automáticamente a la configuración de tu dispositivo.',
        icon: Monitor,
    },
];

function ThemePreview({ mode }: { mode: AppearanceMode }) {
    if (mode === 'light') {
        return (
            <div className="flex h-20 w-full overflow-hidden rounded-md border border-slate-200 bg-slate-50">
                <div className="w-8 border-r border-slate-200 bg-white p-1.5 space-y-1.5">
                    <div className="h-2 w-full rounded-sm bg-teal-600" />
                    <div className="h-1.5 w-3/4 rounded-sm bg-slate-200" />
                    <div className="h-1.5 w-3/4 rounded-sm bg-slate-200" />
                </div>
                <div className="flex-1 p-2 space-y-1.5">
                    <div className="h-2 w-1/2 rounded-sm bg-slate-300" />
                    <div className="h-9 rounded border border-slate-200 bg-white p-1.5 space-y-1">
                        <div className="h-1.5 w-2/3 rounded-sm bg-slate-200" />
                        <div className="h-1.5 w-1/3 rounded-sm bg-teal-500/70" />
                    </div>
                </div>
            </div>
        );
    }

    if (mode === 'dark') {
        return (
            <div className="flex h-20 w-full overflow-hidden rounded-md border border-slate-800 bg-slate-950">
                <div className="w-8 border-r border-slate-800 bg-slate-900 p-1.5 space-y-1.5">
                    <div className="h-2 w-full rounded-sm bg-teal-400" />
                    <div className="h-1.5 w-3/4 rounded-sm bg-slate-700" />
                    <div className="h-1.5 w-3/4 rounded-sm bg-slate-700" />
                </div>
                <div className="flex-1 p-2 space-y-1.5">
                    <div className="h-2 w-1/2 rounded-sm bg-slate-700" />
                    <div className="h-9 rounded border border-slate-800 bg-slate-900 p-1.5 space-y-1">
                        <div className="h-1.5 w-2/3 rounded-sm bg-slate-700" />
                        <div className="h-1.5 w-1/3 rounded-sm bg-teal-400/80" />
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex h-20 w-full overflow-hidden rounded-md border border-border">
            <div className="flex w-1/2 bg-slate-50 p-2 flex-col justify-between border-r border-slate-300">
                <div className="h-2 w-2/3 rounded-sm bg-teal-600" />
                <div className="h-8 rounded border border-slate-200 bg-white p-1 space-y-1">
                    <div className="h-1.5 w-3/4 rounded-sm bg-slate-200" />
                    <div className="h-1.5 w-1/2 rounded-sm bg-slate-300" />
                </div>
            </div>
            <div className="flex w-1/2 bg-slate-950 p-2 flex-col justify-between">
                <div className="h-2 w-2/3 rounded-sm bg-teal-400" />
                <div className="h-8 rounded border border-slate-800 bg-slate-900 p-1 space-y-1">
                    <div className="h-1.5 w-3/4 rounded-sm bg-slate-700" />
                    <div className="h-1.5 w-1/2 rounded-sm bg-slate-600" />
                </div>
            </div>
        </div>
    );
}

export default function Appearance({ appearance: serverAppearance }: AppearanceProps) {
    const { appearance, updateAppearance } = useAppearance(serverAppearance);
    const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

    const handleRadioKeyDown = (event: KeyboardEvent<HTMLButtonElement>, idx: number) => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
            event.preventDefault();
            const nextIdx = (idx + 1) % THEME_OPTIONS.length;
            updateAppearance(THEME_OPTIONS[nextIdx].value);
            optionRefs.current[nextIdx]?.focus();
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
            event.preventDefault();
            const prevIdx = (idx - 1 + THEME_OPTIONS.length) % THEME_OPTIONS.length;
            updateAppearance(THEME_OPTIONS[prevIdx].value);
            optionRefs.current[prevIdx]?.focus();
        }
    };

    return (
        <SettingsLayout>
            <Head title="Apariencia — Configuración" />

            <Card>
                <CardHeader>
                    <CardTitle>Apariencia</CardTitle>
                    <CardDescription>
                        Elige el tema visual de ConsultaHQ. El cambio se aplica al instante y se guarda en tu cuenta.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div
                        role="radiogroup"
                        aria-label="Seleccionar tema de la interfaz"
                        className="grid gap-4 sm:grid-cols-3"
                    >
                        {THEME_OPTIONS.map((option, idx) => {
                            const Icon = option.icon;
                            const isSelected = appearance === option.value;

                            return (
                                <button
                                    key={option.value}
                                    ref={(el) => {
                                        optionRefs.current[idx] = el;
                                    }}
                                    type="button"
                                    role="radio"
                                    aria-checked={isSelected}
                                    tabIndex={isSelected ? 0 : -1}
                                    onKeyDown={(e) => handleRadioKeyDown(e, idx)}
                                    onClick={() => updateAppearance(option.value)}
                                    className={cn(
                                        'group flex flex-col gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                        isSelected
                                            ? 'border-primary bg-accent/50 ring-1 ring-primary'
                                            : 'border-border bg-card hover:bg-secondary/60',
                                    )}
                                >
                                    <ThemePreview mode={option.value} />

                                    <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
                                            <Icon
                                                className={cn(
                                                    'h-4 w-4',
                                                    isSelected
                                                        ? 'text-primary'
                                                        : 'text-muted-foreground',
                                                )}
                                            />
                                            {option.label}
                                        </span>
                                        {isSelected && (
                                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                                <Check className="h-3 w-3" />
                                            </span>
                                        )}
                                    </div>

                                    <p className="text-xs leading-relaxed text-muted-foreground">
                                        {option.description}
                                    </p>
                                </button>
                            );
                        })}
                    </div>
                </CardContent>
            </Card>
        </SettingsLayout>
    );
}
