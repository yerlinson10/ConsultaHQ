import { useMemo, useRef, useState, type DragEvent } from 'react';
import { Plus } from 'lucide-react';
import {
    formatTime,
    getDateKey,
    getDayNumber,
    getDaySchedule,
    getMinutesFromMidnight,
    getMonthGridDays,
    getTodayKey,
    isDayEnabledInSchedule,
    minutesToDateTimeLocal,
    timeToMinutes,
} from '@/components/agenda/calendarUtils';
import { APPOINTMENT_STATUS_STYLES } from '@/components/agenda/statusStyles';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import type { AgendaAppointment, ConsultationSchedule } from '@/types';

interface MonthCalendarProps {
    anchorDate: string;
    appointments: AgendaAppointment[];
    schedule?: ConsultationSchedule;
    onSelectAppointment: (appointment: AgendaAppointment) => void;
    onSelectDay: (isoDate: string) => void;
    onCreateAtSlot: (dateTimeLocal: string) => void;
    onMoveAppointment?: (appointment: AgendaAppointment, newDateTimeLocal: string) => void;
}

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MAX_VISIBLE_PILLS = 3;

export function MonthCalendar({
    anchorDate,
    appointments,
    schedule,
    onSelectAppointment,
    onSelectDay,
    onCreateAtSlot,
    onMoveAppointment,
}: MonthCalendarProps) {
    const todayKey = useMemo(() => getTodayKey(), []);
    const monthPrefix = anchorDate.slice(0, 7);
    const days = useMemo(() => getMonthGridDays(anchorDate), [anchorDate]);
    const [draggingApptId, setDraggingApptId] = useState<number | null>(null);
    const [dragOverDay, setDragOverDay] = useState<string | null>(null);
    const draggingApptRef = useRef<AgendaAppointment | null>(null);
    const suppressNextClickRef = useRef(false);

    const appointmentsByDay = useMemo(() => {
        const grouped: Record<string, AgendaAppointment[]> = {};
        for (const appt of appointments) {
            const key = getDateKey(appt.scheduled_at);
            if (!grouped[key]) grouped[key] = [];
            grouped[key].push(appt);
        }
        return grouped;
    }, [appointments]);

    const handleDragStart = (event: DragEvent<HTMLElement>, appt: AgendaAppointment) => {
        if (!onMoveAppointment) return;
        draggingApptRef.current = appt;
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', String(appt.id));
        // Defer state update so Chromium doesn't abort the drag on synchronous re-render
        window.requestAnimationFrame(() => {
            setDraggingApptId(appt.id);
        });
    };

    const handleDragEnd = () => {
        draggingApptRef.current = null;
        setDraggingApptId(null);
        setDragOverDay(null);
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
            suppressNextClickRef.current = false;
        }, 120);
    };

    const handleDragOverDay = (event: DragEvent<HTMLDivElement>, dayKey: string) => {
        if (!onMoveAppointment) return;
        if (!draggingApptRef.current && !event.dataTransfer.types.includes('text/plain')) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        if (dragOverDay !== dayKey) {
            setDragOverDay(dayKey);
        }
    };

    const handleDropOnDay = (event: DragEvent<HTMLDivElement>, dayKey: string) => {
        event.preventDefault();
        if (!onMoveAppointment) return;

        const transferredId = Number(event.dataTransfer.getData('text/plain'));
        const apptToMove =
            draggingApptRef.current ??
            (Number.isFinite(transferredId)
                ? appointments.find((a) => a.id === transferredId) ?? null
                : null);

        draggingApptRef.current = null;
        setDraggingApptId(null);
        setDragOverDay(null);

        if (!apptToMove) return;

        const sourceDay = getDateKey(apptToMove.scheduled_at);
        if (dayKey === sourceDay) return;

        const minutes = getMinutesFromMidnight(apptToMove.scheduled_at);
        onMoveAppointment(apptToMove, minutesToDateTimeLocal(dayKey, minutes));
    };

    return (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
            {/* Weekday Header */}
            <div className="grid grid-cols-7 border-b border-border bg-muted/30">
                {WEEKDAYS.map((day) => (
                    <div
                        key={day}
                        className="border-r border-border py-2 text-center text-xs font-semibold text-muted-foreground last:border-r-0"
                    >
                        {day}
                    </div>
                ))}
            </div>

            {/* Day Cells */}
            <div className="grid grid-cols-7">
                {days.map((dayKey) => {
                    const isCurrentMonth = dayKey.startsWith(monthPrefix);
                    const isToday = dayKey === todayKey;
                    const isWorkingDay = isDayEnabledInSchedule(schedule, dayKey);
                    const dayCfg = getDaySchedule(schedule, dayKey);
                    const defaultStartMin = dayCfg?.enabled ? timeToMinutes(dayCfg.start) : 9 * 60;
                    const dayAppts = appointmentsByDay[dayKey] ?? [];
                    const visibleAppts = dayAppts.slice(0, MAX_VISIBLE_PILLS);
                    const overflowCount = dayAppts.length - visibleAppts.length;

                    const isDragTarget = dragOverDay === dayKey;

                    return (
                        <div
                            key={dayKey}
                            onDragOver={(e) => handleDragOverDay(e, dayKey)}
                            onDragLeave={(e) => {
                                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                                    setDragOverDay((prev) => (prev === dayKey ? null : prev));
                                }
                            }}
                            onDrop={(e) => handleDropOnDay(e, dayKey)}
                            className={cn(
                                'group flex min-h-[116px] flex-col border-b border-r border-border p-1.5 transition-colors last:border-r-0 sm:min-h-[128px] sm:p-2',
                                !isWorkingDay
                                    ? 'calendar-closed-hatch cursor-not-allowed'
                                    : !isCurrentMonth
                                      ? 'bg-muted/35'
                                      : isToday
                                        ? 'bg-accent/40'
                                        : 'bg-card',
                                isDragTarget &&
                                    (isWorkingDay
                                        ? 'ring-2 ring-inset ring-primary/70 bg-primary/5'
                                        : 'ring-2 ring-inset ring-red-400/70'),
                            )}
                            title={!isWorkingDay ? 'Día cerrado según tu horario de consulta' : undefined}
                        >
                            <div className="mb-1 flex items-center justify-between gap-1">
                                <button
                                    type="button"
                                    onClick={() => onSelectDay(dayKey)}
                                    className={cn(
                                        'flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-semibold tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                        isToday
                                            ? 'bg-primary text-primary-foreground shadow-xs'
                                            : !isWorkingDay
                                              ? 'text-slate-500 line-through decoration-slate-400/70 hover:bg-card/70'
                                              : isCurrentMonth
                                                ? 'text-foreground hover:bg-secondary'
                                                : 'text-muted-foreground/60 hover:bg-secondary',
                                    )}
                                    aria-label={`Ver día ${dayKey}`}
                                >
                                    {getDayNumber(dayKey)}
                                </button>

                                {isWorkingDay ? (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            onCreateAtSlot(minutesToDateTimeLocal(dayKey, defaultStartMin))
                                        }
                                        className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-secondary hover:text-primary focus-visible:opacity-100 group-hover:opacity-100 cursor-pointer"
                                        aria-label={`Agendar cita el ${dayKey}`}
                                    >
                                        <Plus className="h-3.5 w-3.5" />
                                    </button>
                                ) : (
                                    <span className="rounded bg-slate-200/90 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                                        Cerrado
                                    </span>
                                )}
                            </div>

                            <div className="flex flex-1 flex-col gap-1">
                                {visibleAppts.map((appt) => {
                                    const style = APPOINTMENT_STATUS_STYLES[appt.status];
                                    const isDragging = draggingApptId === appt.id;
                                    return (
                                        <button
                                            key={appt.id}
                                            type="button"
                                            draggable={Boolean(onMoveAppointment)}
                                            onDragStart={(e) => handleDragStart(e, appt)}
                                            onDragEnd={handleDragEnd}
                                            onClick={() => {
                                                if (!suppressNextClickRef.current) {
                                                    onSelectAppointment(appt);
                                                }
                                            }}
                                            className={cn(
                                                'flex w-full items-center gap-1 rounded border border-l-[3px] px-1.5 py-0.5 text-left text-[11px] leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                                onMoveAppointment
                                                    ? 'cursor-grab active:cursor-grabbing'
                                                    : 'cursor-pointer',
                                                isDragging && 'opacity-50',
                                                style.eventBgClass,
                                                style.borderClass,
                                            )}
                                        >
                                            <span className="hidden shrink-0 font-semibold tabular-nums text-muted-foreground sm:inline">
                                                {formatTime(appt.scheduled_at)}
                                            </span>
                                            <span
                                                className={cn(
                                                    'truncate font-medium',
                                                    style.eventTextClass,
                                                )}
                                            >
                                                {appt.patient_name}
                                            </span>
                                        </button>
                                    );
                                })}

                                {overflowCount > 0 && (
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <button
                                                type="button"
                                                className="mt-0.5 w-full rounded px-1.5 py-0.5 text-left text-[11px] font-semibold text-primary hover:bg-accent cursor-pointer"
                                            >
                                                +{overflowCount} más
                                            </button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-64 p-2" align="start">
                                            <p className="mb-1.5 px-1.5 text-xs font-semibold text-foreground">
                                                {dayAppts.length} citas — {dayKey}
                                            </p>
                                            <div className="max-h-60 space-y-1 overflow-y-auto">
                                                {dayAppts.map((appt) => {
                                                    const style = APPOINTMENT_STATUS_STYLES[appt.status];
                                                    return (
                                                        <button
                                                            key={appt.id}
                                                            type="button"
                                                            onClick={() => onSelectAppointment(appt)}
                                                            className={cn(
                                                                'flex w-full items-center justify-between gap-2 rounded-md border border-l-[3px] px-2 py-1.5 text-left text-xs transition-colors cursor-pointer',
                                                                style.eventBgClass,
                                                                style.borderClass,
                                                            )}
                                                        >
                                                            <span className="truncate font-medium text-foreground">
                                                                {appt.patient_name}
                                                            </span>
                                                            <span className="shrink-0 tabular-nums text-[11px] text-muted-foreground">
                                                                {formatTime(appt.scheduled_at)}
                                                            </span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </PopoverContent>
                                    </Popover>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
