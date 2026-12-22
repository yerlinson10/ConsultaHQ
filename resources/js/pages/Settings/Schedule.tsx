import { useState, type FormEvent } from 'react';
import { Head, useForm } from '@inertiajs/react';
import { CalendarClock, CalendarOff, Clock, Coffee, Copy, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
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
import type { BlockedDateEntry, ConsultationSchedule, DayScheduleConfig } from '@/types';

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
        TIME_OPTIONS.push(`${hh}:15`, `${hh}:30`, `${hh}:45`);
    }
}

function toMins(t: string): number {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
}

function calcDurationLabel(cfg: DayScheduleConfig): string {
    const total = toMins(cfg.end) - toMins(cfg.start);
    if (total <= 0) return 'Inválido';
    let breakMins = 0;
    if (cfg.break_start && cfg.break_end) {
        const diff = toMins(cfg.break_end) - toMins(cfg.break_start);
        if (diff > 0) breakMins = diff;
    }
    const net = Math.max(0, total - breakMins);
    const hours = Math.floor(net / 60);
    const mins = net % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

export default function Schedule({ schedule }: ScheduleProps) {
    const [newBlockedDate, setNewBlockedDate] = useState('');
    const [newBlockedReason, setNewBlockedReason] = useState('');

    const { data, setData, put, processing, errors } = useForm<{
        slot_minutes: number;
        days: Record<string, DayScheduleConfig>;
        blocked_dates: BlockedDateEntry[];
    }>({
        slot_minutes: schedule.slot_minutes || 30,
        days: schedule.days,
        blocked_dates: schedule.blocked_dates ?? [],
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

    const toggleBreak = (key: string) => {
        const current = data.days[key];
        if (!current) return;
        if (current.break_start && current.break_end) {
            updateDay(key, { break_start: null, break_end: null });
        } else {
            updateDay(key, { break_start: '12:00', break_end: '14:00' });
        }
    };

    const applyPreset = (preset: 'mon-fri-8-17' | 'mon-fri-9-18' | 'mon-sat') => {
        const next: Record<string, DayScheduleConfig> = {};
        for (const day of WEEKDAYS) {
            if (preset === 'mon-fri-8-17') {
                next[day.key] = {
                    enabled: Number(day.key) <= 5,
                    start: '08:00',
                    end: '17:00',
                    break_start: '12:00',
                    break_end: '13:00',
                };
            } else if (preset === 'mon-fri-9-18') {
                next[day.key] = {
                    enabled: Number(day.key) <= 5,
                    start: '09:00',
                    end: '18:00',
                    break_start: '13:00',
                    break_end: '14:00',
                };
            } else {
                const n = Number(day.key);
                next[day.key] = {
                    enabled: n <= 6,
                    start: '08:00',
                    end: n === 6 ? '13:00' : '17:00',
                    break_start: n <= 5 ? '12:00' : null,
                    break_end: n <= 5 ? '13:00' : null,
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
                    break_start: source.break_start ?? null,
                    break_end: source.break_end ?? null,
                };
            }
        }
        setData('days', next);
    };

    const addBlockedDate = () => {
        if (!newBlockedDate) return;
        if (data.blocked_dates.some((b) => b.date === newBlockedDate)) return;
        const next = [
            ...data.blocked_dates,
            { date: newBlockedDate, reason: newBlockedReason.trim() || 'Día no laborable' },
        ].sort((a, b) => a.date.localeCompare(b.date));
        setData('blocked_dates', next);
        setNewBlockedDate('');
        setNewBlockedReason('');
    };

    const removeBlockedDate = (date: string) => {
        setData(
            'blocked_dates',
            data.blocked_dates.filter((b) => b.date !== date),
        );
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

            <form onSubmit={handleSubmit} className="space-y-6">
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <CalendarClock className="h-4 w-4 text-primary" />
                            Días, jornadas y recesos de consulta
                        </CardTitle>
                        <CardDescription>
                            La Agenda y el agendamiento de citas respetarán automáticamente tus jornadas, horarios de almuerzo y días bloqueados.
                        </CardDescription>
                    </CardHeader>

                    <CardContent className="space-y-6">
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
                            <p
                                role="alert"
                                className="rounded-lg border px-3 py-2 text-xs font-medium"
                                style={{
                                    borderColor: 'var(--status-void-border)',
                                    backgroundColor: 'var(--status-void-bg)',
                                    color: 'var(--status-void-fg)',
                                }}
                            >
                                {errorMap.days}
                            </p>
                        )}

                        {/* Weekly Day-by-Day Editor */}
                        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                            {WEEKDAYS.map((day) => {
                                const cfg = data.days[day.key] ?? {
                                    enabled: false,
                                    start: '08:00',
                                    end: '18:00',
                                    break_start: null,
                                    break_end: null,
                                };
                                const hasBreak = Boolean(cfg.break_start && cfg.break_end);
                                const dayError =
                                    errorMap[`days.${day.key}.end`] ??
                                    errorMap[`days.${day.key}.break_start`] ??
                                    errorMap[`days.${day.key}.break_end`];

                                return (
                                    <div
                                        key={day.key}
                                        className={cn(
                                            'flex flex-col gap-3 px-4 py-3.5 transition-colors',
                                            !cfg.enabled && 'bg-muted/25',
                                        )}
                                    >
                                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
                                                        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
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
                                                    <p className="text-[11px] tabular-nums text-muted-foreground">
                                                        {cfg.enabled
                                                            ? calcDurationLabel(cfg)
                                                            : 'Sin consulta'}
                                                    </p>
                                                </div>
                                            </div>

                                            {cfg.enabled ? (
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

                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant={hasBreak ? 'secondary' : 'ghost'}
                                                        className="h-8 px-2 text-[11px]"
                                                        onClick={() => toggleBreak(day.key)}
                                                        title="Configurar receso o almuerzo"
                                                    >
                                                        <Coffee className="h-3.5 w-3.5" />
                                                        {hasBreak ? 'Quitar receso' : 'Receso'}
                                                    </Button>

                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        className="h-8 px-2 text-[11px] text-muted-foreground hover:text-primary"
                                                        onClick={() => copyHoursToAllEnabled(day.key)}
                                                        title={`Aplicar horario de ${day.label} a todos los días activos`}
                                                    >
                                                        <Copy className="h-3.5 w-3.5" />
                                                        <span className="hidden lg:inline">
                                                            Copiar a activos
                                                        </span>
                                                    </Button>
                                                </div>
                                            ) : (
                                                <span className="inline-flex items-center self-start rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground sm:self-auto">
                                                    Cerrado
                                                </span>
                                            )}
                                        </div>

                                        {cfg.enabled && hasBreak && (
                                            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border/70 bg-muted/30 px-3 py-2 text-xs sm:ml-14">
                                                <Coffee className="h-3.5 w-3.5 text-primary" />
                                                <span className="text-muted-foreground">
                                                    Receso / almuerzo:
                                                </span>
                                                <Select
                                                    value={cfg.break_start ?? '12:00'}
                                                    onValueChange={(v) =>
                                                        updateDay(day.key, { break_start: v })
                                                    }
                                                >
                                                    <SelectTrigger
                                                        aria-label={`Inicio receso ${day.label}`}
                                                        className="h-7 w-24 text-xs tabular-nums"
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
                                                <span className="text-muted-foreground">a</span>
                                                <Select
                                                    value={cfg.break_end ?? '14:00'}
                                                    onValueChange={(v) =>
                                                        updateDay(day.key, { break_end: v })
                                                    }
                                                >
                                                    <SelectTrigger
                                                        aria-label={`Fin receso ${day.label}`}
                                                        className="h-7 w-24 text-xs tabular-nums"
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
                                            </div>
                                        )}

                                        {dayError && (
                                            <p className="text-[11px] font-medium text-destructive sm:ml-14">
                                                {dayError}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </CardContent>
                </Card>

                {/* Blocked dates / Holidays */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <CalendarOff className="h-4 w-4 text-primary" />
                            Fechas bloqueadas y feriados
                        </CardTitle>
                        <CardDescription>
                            Bloquea vacaciones, congresos o días feriados para impedir que se agenden citas en esas fechas.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-12">
                            <div className="space-y-1 sm:col-span-4">
                                <Label htmlFor="blocked_date_picker" className="text-xs">
                                    Fecha
                                </Label>
                                <DatePicker
                                    id="blocked_date_picker"
                                    value={newBlockedDate}
                                    onChange={setNewBlockedDate}
                                    placeholder="Selecciona fecha..."
                                />
                            </div>
                            <div className="space-y-1 sm:col-span-6">
                                <Label htmlFor="blocked_date_reason" className="text-xs">
                                    Motivo (opcional)
                                </Label>
                                <Input
                                    id="blocked_date_reason"
                                    value={newBlockedReason}
                                    onChange={(e) => setNewBlockedReason(e.target.value)}
                                    placeholder="Ej. Congreso médico, Feriado nacional, Vacaciones..."
                                />
                            </div>
                            <div className="flex items-end sm:col-span-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="w-full"
                                    disabled={!newBlockedDate}
                                    onClick={addBlockedDate}
                                >
                                    <Plus className="h-4 w-4" />
                                    Agregar
                                </Button>
                            </div>
                        </div>

                        {data.blocked_dates.length === 0 ? (
                            <p className="rounded-lg border border-dashed border-border py-5 text-center text-xs text-muted-foreground">
                                No hay fechas bloqueadas configuradas.
                            </p>
                        ) : (
                            <div className="divide-y divide-border rounded-lg border border-border">
                                {data.blocked_dates.map((entry) => (
                                    <div
                                        key={entry.date}
                                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                                    >
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                                                {entry.date}
                                            </span>
                                            <span className="text-xs text-muted-foreground">
                                                {entry.reason || 'Día bloqueado'}
                                            </span>
                                        </div>
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="ghost"
                                            className="h-7 w-7 text-destructive hover:bg-destructive/10"
                                            aria-label={`Quitar bloqueo ${entry.date}`}
                                            onClick={() => removeBlockedDate(entry.date)}
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Footer */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-muted-foreground">
                        {enabledDaysCount} {enabledDaysCount === 1 ? 'día activo' : 'días activos'} por semana · Bloques de {data.slot_minutes} min · {data.blocked_dates.length} fecha(s) bloqueada(s).
                    </p>
                    <Button type="submit" loading={processing}>
                        <Save className="h-4 w-4" />
                        Guardar horario
                    </Button>
                </div>
            </form>
        </SettingsLayout>
    );
}
