import { type FormEvent } from 'react';
import { Head, useForm } from '@inertiajs/react';
import { CalendarClock, Clock, Copy, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { SettingsLayout } from '@/layouts/SettingsLayout';
import { cn } from '@/lib/utils';
import type { ConsultationSchedule, DayScheduleConfig } from '@/types';

interface ScheduleProps {
    schedule: ConsultationSchedule;
}

const WEEKDAYS: { key: string; label: string; short: string }[] = [
    { key: '1', label: 'Lunes', short: 'Lun' },
    { key: '2', label: 'Martes', short: 'Mar' },
    { key: '3', label: 'Miércoles', short: 'Mié' },
    { key: '4', label: 'Jueves', short: 'Jue' },
    { key: '5', label: 'Viernes', short: 'Vie' },
    { key: '6', label: 'Sábado', short: 'Sáb' },
    { key: '7', label: 'Domingo', short: 'Dom' },
];

const SLOT_OPTIONS = [15, 20, 30, 45, 60];

const TIME_OPTIONS: string[] = [];
for (let h = 5; h <= 22; h++) {
    const hh = String(h).padStart(2, '0');
    TIME_OPTIONS.push(`${hh}:00`);
    if (h < 22) {
        TIME_OPTIONS.push(`${hh}:30`);
    }
}

function calcDurationLabel(start: string, end: string): string {
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    const diff = eh * 60 + em - (sh * 60 + sm);
    if (diff <= 0) return 'Inválido';
    const hours = Math.floor(diff / 60);
    const mins = diff % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

export default function Schedule({ schedule }: ScheduleProps) {
    const { data, setData, put, processing, errors } = useForm<{
        slot_minutes: number;
        days: Record<string, DayScheduleConfig>;
    }>({
        slot_minutes: schedule.slot_minutes || 30,
        days: schedule.days,
    });

    const updateDay = (key: string, patch: Partial<DayScheduleConfig>) => {
        setData('days', {
            ...data.days,
            [key]: {
                ...data.days[key],
                ...patch,
            },
        });
    };

    const applyPreset = (preset: 'mon-fri-8-17' | 'mon-fri-9-18' | 'mon-sat') => {
        const next: Record<string, DayScheduleConfig> = {};
        for (const day of WEEKDAYS) {
            if (preset === 'mon-fri-8-17') {
                next[day.key] = {
                    enabled: Number(day.key) <= 5,
                    start: '08:00',
                    end: '17:00',
                };
            } else if (preset === 'mon-fri-9-18') {
                next[day.key] = {
                    enabled: Number(day.key) <= 5,
                    start: '09:00',
                    end: '18:00',
                };
            } else {
                const n = Number(day.key);
                next[day.key] = {
                    enabled: n <= 6,
                    start: '08:00',
                    end: n === 6 ? '13:00' : '17:00',
                };
            }
        }
        setData('days', next);
    };

    const copyHoursToAllEnabled = (sourceKey: string) => {
        const source = data.days[sourceKey];
        if (!source) return;
        const next: Record<string, DayScheduleConfig> = { ...data.days };
        for (const day of WEEKDAYS) {
            if (next[day.key]?.enabled) {
                next[day.key] = {
                    ...next[day.key],
                    start: source.start,
                    end: source.end,
                };
            }
        }
        setData('days', next);
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        put('/settings/schedule', { preserveScroll: true });
    };

    const enabledDaysCount = WEEKDAYS.filter((d) => data.days[d.key]?.enabled).length;
    const errorMap = errors as Record<string, string | undefined>;

    return (
        <SettingsLayout wide>
            <Head title="Horario de consulta — Configuración" />

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <CalendarClock className="h-4 w-4 text-primary" />
                        Días y horas de consulta
                    </CardTitle>
                    <CardDescription>
                        El calendario de Agenda y el agendamiento de citas se limitarán automáticamente a los días y horarios configurados aquí.
                    </CardDescription>
                </CardHeader>

                <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-6">
                        {/* Quick Presets & Slot Duration */}
                        <div className="flex flex-col gap-4 rounded-xl border border-border bg-muted/35 p-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="space-y-2">
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    Plantillas rápidas
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-7 text-xs"
                                        onClick={() => applyPreset('mon-fri-8-17')}
                                    >
                                        Lun–Vie · 08:00–17:00
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-7 text-xs"
                                        onClick={() => applyPreset('mon-fri-9-18')}
                                    >
                                        Lun–Vie · 09:00–18:00
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-7 text-xs"
                                        onClick={() => applyPreset('mon-sat')}
                                    >
                                        Lun–Vie + Sáb mañana
                                    </Button>
                                </div>
                            </div>

                            <div className="space-y-1.5 sm:text-right">
                                <Label
                                    htmlFor="slot_minutes"
                                    className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:justify-end"
                                >
                                    <Clock className="h-3.5 w-3.5" />
                                    Intervalo de citas
                                </Label>
                                <Select
                                    value={String(data.slot_minutes)}
                                    onValueChange={(v) => setData('slot_minutes', Number(v))}
                                >
                                    <SelectTrigger id="slot_minutes" className="h-8 w-36 text-xs sm:ml-auto">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {SLOT_OPTIONS.map((mins) => (
                                            <SelectItem key={mins} value={String(mins)}>
                                                Cada {mins} min
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        {errorMap.days && (
                            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                                {errorMap.days}
                            </p>
                        )}

                        {/* Weekly Day-by-Day Editor */}
                        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                            {WEEKDAYS.map((day, idx) => {
                                const cfg = data.days[day.key] ?? {
                                    enabled: false,
                                    start: '08:00',
                                    end: '18:00',
                                };
                                const dayError = errorMap[`days.${day.key}.end`];

                                return (
                                    <div
                                        key={day.key}
                                        className={cn(
                                            'flex flex-col gap-3 px-4 py-3 transition-colors sm:flex-row sm:items-center sm:justify-between',
                                            !cfg.enabled && 'bg-muted/25',
                                        )}
                                    >
                                        <div className="flex items-center gap-3">
                                            <button
                                                type="button"
                                                role="switch"
                                                aria-checked={cfg.enabled}
                                                aria-label={`Habilitar consultas el ${day.label}`}
                                                onClick={() =>
                                                    updateDay(day.key, { enabled: !cfg.enabled })
                                                }
                                                className={cn(
                                                    'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                                    cfg.enabled ? 'bg-primary' : 'bg-input',
                                                )}
                                            >
                                                <span
                                                    className={cn(
                                                        'inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform',
                                                        cfg.enabled ? 'translate-x-6' : 'translate-x-1',
                                                    )}
                                                />
                                            </button>

                                            <div className="w-28">
                                                <p
                                                    className={cn(
                                                        'text-sm font-medium',
                                                        cfg.enabled
                                                            ? 'text-foreground'
                                                            : 'text-muted-foreground',
                                                    )}
                                                >
                                                    {day.label}
                                                </p>
                                                <p className="text-[11px] text-muted-foreground tabular-nums">
                                                    {cfg.enabled
                                                        ? calcDurationLabel(cfg.start, cfg.end)
                                                        : 'Sin consulta'}
                                                </p>
                                            </div>
                                        </div>

                                        {cfg.enabled ? (
                                            <div className="flex flex-col gap-1 sm:items-end">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <Select
                                                        value={cfg.start}
                                                        onValueChange={(v) =>
                                                            updateDay(day.key, { start: v })
                                                        }
                                                    >
                                                        <SelectTrigger
                                                            aria-label={`Hora de inicio ${day.label}`}
                                                            className="h-8 w-24 text-xs tabular-nums"
                                                        >
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {TIME_OPTIONS.map((t) => (
                                                                <SelectItem
                                                                    key={t}
                                                                    value={t}
                                                                    className="text-xs tabular-nums"
                                                                >
                                                                    {t}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>

                                                    <span className="text-xs text-muted-foreground">a</span>

                                                    <Select
                                                        value={cfg.end}
                                                        onValueChange={(v) =>
                                                            updateDay(day.key, { end: v })
                                                        }
                                                    >
                                                        <SelectTrigger
                                                            aria-label={`Hora de cierre ${day.label}`}
                                                            className="h-8 w-24 text-xs tabular-nums"
                                                        >
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {TIME_OPTIONS.map((t) => (
                                                                <SelectItem
                                                                    key={t}
                                                                    value={t}
                                                                    className="text-xs tabular-nums"
                                                                >
                                                                    {t}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>

                                                    {idx === 0 && (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="ghost"
                                                            className="h-8 px-2 text-[11px] text-muted-foreground hover:text-primary"
                                                            onClick={() => copyHoursToAllEnabled(day.key)}
                                                            title="Aplicar este mismo horario a todos los días activos"
                                                        >
                                                            <Copy className="h-3.5 w-3.5" />
                                                            <span className="hidden md:inline">
                                                                Copiar a activos
                                                            </span>
                                                        </Button>
                                                    )}
                                                </div>
                                                {dayError && (
                                                    <p className="text-[11px] font-medium text-destructive">
                                                        {dayError}
                                                    </p>
                                                )}
                                            </div>
                                        ) : (
                                            <span className="inline-flex items-center rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                                                Cerrado
                                            </span>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        {/* Footer */}
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-xs text-muted-foreground">
                                {enabledDaysCount} {enabledDaysCount === 1 ? 'día activo' : 'días activos'} por semana · Bloques de {data.slot_minutes} min.
                            </p>
                            <Button type="submit" disabled={processing}>
                                <Save className="h-4 w-4" />
                                {processing ? 'Guardando...' : 'Guardar horario'}
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </SettingsLayout>
    );
}
