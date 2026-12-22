import {
    useEffect,
    useMemo,
    useRef,
    useState,
    type DragEvent,
    type MouseEvent,
    type PointerEvent as ReactPointerEvent,
} from 'react';
import { Link } from '@inertiajs/react';
import { AlertTriangle, CalendarOff, Plus, Settings2 } from 'lucide-react';
import {
    HOUR_HEIGHT,
    MIN_SLOT_MINUTES,
    computeVisibleHours,
    findNextEnabledDate,
    formatHourLabel,
    formatTime,
    formatWeekdayShort,
    getDateKey,
    getDayNumber,
    getDaySchedule,
    getMinutesFromMidnight,
    getTodayKey,
    isDayEnabledInSchedule,
    layoutDayAppointments,
    minutesToDateTimeLocal,
    pad2,
    timeToMinutes,
} from '@/components/agenda/calendarUtils';
import { APPOINTMENT_STATUS_STYLES } from '@/components/agenda/statusStyles';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { AgendaAppointment, ConsultationSchedule } from '@/types';

interface TimeGridCalendarProps {
    mode: 'day' | 'week';
    days: string[];
    appointments: AgendaAppointment[];
    schedule?: ConsultationSchedule;
    canEditSchedule?: boolean;
    onSelectAppointment: (appointment: AgendaAppointment) => void;
    onCreateAtSlot: (dateTimeLocal: string) => void;
    onMoveAppointment: (appointment: AgendaAppointment, newDateTimeLocal: string) => void;
    onResizeAppointment: (appointment: AgendaAppointment, newDurationMinutes: number) => void;
    onSelectDay?: (isoDate: string) => void;
}

interface DragPreview {
    dayKey: string;
    minutes: number;
    durationMinutes: number;
}

interface HoverSlot {
    dayKey: string;
    minutes: number;
}

interface ResizeState {
    appointment: AgendaAppointment;
    startY: number;
    initialDuration: number;
    currentDuration: number;
}

function snapMinutes(rawMinutes: number): number {
    return Math.round(rawMinutes / MIN_SLOT_MINUTES) * MIN_SLOT_MINUTES;
}

function formatMinutesLabel(totalMinutes: number): string {
    const clamped = Math.max(0, Math.min(24 * 60 - 1, totalMinutes));
    return `${pad2(Math.floor(clamped / 60))}:${pad2(clamped % 60)}`;
}

export function TimeGridCalendar({
    mode,
    days,
    appointments,
    schedule,
    canEditSchedule = false,
    onSelectAppointment,
    onCreateAtSlot,
    onMoveAppointment,
    onResizeAppointment,
    onSelectDay,
}: TimeGridCalendarProps) {
    const todayKey = useMemo(() => getTodayKey(), []);
    const [now, setNow] = useState(() => new Date());
    const [draggingAppt, setDraggingAppt] = useState<AgendaAppointment | null>(null);
    const [dragPreview, setDragPreview] = useState<DragPreview | null>(null);
    const [hoverSlot, setHoverSlot] = useState<HoverSlot | null>(null);
    const [resizeState, setResizeState] = useState<ResizeState | null>(null);
    const scrollContainerRef = useRef<HTMLDivElement | null>(null);
    const draggingApptRef = useRef<AgendaAppointment | null>(null);
    const suppressNextClickRef = useRef(false);

    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 60000);
        return () => window.clearInterval(timer);
    }, []);

    // Global pointer listeners during bottom-edge duration resize
    useEffect(() => {
        if (!resizeState) return;

        const handlePointerMove = (e: globalThis.PointerEvent) => {
            const deltaY = e.clientY - resizeState.startY;
            const deltaMinutes = Math.round((deltaY / HOUR_HEIGHT) * 60 / MIN_SLOT_MINUTES) * MIN_SLOT_MINUTES;
            const nextDuration = Math.max(15, Math.min(240, resizeState.initialDuration + deltaMinutes));
            setResizeState((prev) =>
                prev && prev.currentDuration !== nextDuration
                    ? { ...prev, currentDuration: nextDuration }
                    : prev,
            );
        };

        const handlePointerUp = () => {
            const final = resizeState;
            setResizeState(null);
            suppressNextClickRef.current = true;
            window.setTimeout(() => {
                suppressNextClickRef.current = false;
            }, 150);

            if (final.currentDuration !== final.initialDuration) {
                onResizeAppointment(final.appointment, final.currentDuration);
            }
        };

        window.addEventListener('pointermove', handlePointerMove);
        window.addEventListener('pointerup', handlePointerUp);
        return () => {
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('pointerup', handlePointerUp);
        };
    }, [resizeState, onResizeAppointment]);

    const { startHour, endHour } = useMemo(
        () => computeVisibleHours(appointments, schedule, days),
        [appointments, schedule, days],
    );

    const isMinuteBookable = (dayKey: string, minuteOfDay: number): boolean => {
        if (!schedule) return true;
        const cfg = getDaySchedule(schedule, dayKey);
        if (!cfg || !cfg.enabled) return false;
        const startMin = timeToMinutes(cfg.start);
        const endMin = timeToMinutes(cfg.end);
        return minuteOfDay >= startMin && minuteOfDay < endMin;
    };

    const hours = useMemo(
        () => Array.from({ length: endHour - startHour }, (_, i) => startHour + i),
        [startHour, endHour],
    );

    const totalHeight = hours.length * HOUR_HEIGHT;

    const appointmentsByDay = useMemo(() => {
        const grouped: Record<string, AgendaAppointment[]> = {};
        for (const appt of appointments) {
            const key = getDateKey(appt.scheduled_at);
            if (!grouped[key]) grouped[key] = [];
            grouped[key].push(appt);
        }
        return grouped;
    }, [appointments]);

    useEffect(() => {
        if (!scrollContainerRef.current) return;
        const targetHour = Math.max(startHour, 8);
        scrollContainerRef.current.scrollTop = Math.max(0, (targetHour - startHour - 0.4) * HOUR_HEIGHT);
    }, [mode, startHour]);

    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const showNowLine =
        nowMinutes >= startHour * 60 &&
        nowMinutes <= endHour * 60 &&
        days.includes(todayKey);
    const nowTop = ((nowMinutes - startHour * 60) / 60) * HOUR_HEIGHT;

    const getSlotMinutesFromPointer = (clientY: number, rect: DOMRect): number => {
        const offsetY = Math.max(0, Math.min(rect.height - 1, clientY - rect.top));
        const rawMinutes = startHour * 60 + (offsetY / HOUR_HEIGHT) * 60;
        const snapped = Math.floor(rawMinutes / 30) * 30;
        return Math.max(startHour * 60, Math.min(endHour * 60 - 30, snapped));
    };

    const getDropMinutes = (clientY: number, rect: DOMRect): number => {
        const offsetY = Math.max(0, Math.min(rect.height - 1, clientY - rect.top));
        const rawMinutes = startHour * 60 + (offsetY / HOUR_HEIGHT) * 60;
        const snapped = snapMinutes(rawMinutes);
        return Math.max(startHour * 60, Math.min(endHour * 60 - 15, snapped));
    };

    const handleSlotClick = (event: MouseEvent<HTMLDivElement>, dayKey: string) => {
        if (suppressNextClickRef.current) return;
        if ((event.target as HTMLElement).closest('[data-appointment-block="true"]')) {
            return;
        }
        const rect = event.currentTarget.getBoundingClientRect();
        const minutes = getSlotMinutesFromPointer(event.clientY, rect);
        if (!isMinuteBookable(dayKey, minutes)) return;
        onCreateAtSlot(minutesToDateTimeLocal(dayKey, minutes));
    };

    const handleSlotMouseMove = (event: MouseEvent<HTMLDivElement>, dayKey: string) => {
        if (draggingAppt || resizeState) {
            if (hoverSlot) setHoverSlot(null);
            return;
        }
        if ((event.target as HTMLElement).closest('[data-appointment-block="true"]')) {
            if (hoverSlot) setHoverSlot(null);
            return;
        }
        const rect = event.currentTarget.getBoundingClientRect();
        const minutes = getSlotMinutesFromPointer(event.clientY, rect);
        if (!isMinuteBookable(dayKey, minutes)) {
            if (hoverSlot) setHoverSlot(null);
            return;
        }
        if (!hoverSlot || hoverSlot.dayKey !== dayKey || hoverSlot.minutes !== minutes) {
            setHoverSlot({ dayKey, minutes });
        }
    };

    const handleDragStart = (event: DragEvent<HTMLDivElement>, appt: AgendaAppointment) => {
        if (resizeState) {
            event.preventDefault();
            return;
        }
        draggingApptRef.current = appt;
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', String(appt.id));
        // Defer React state updates so Chromium doesn't abort drag on synchronous re-render
        window.requestAnimationFrame(() => {
            setHoverSlot(null);
            setDraggingAppt(appt);
        });
    };

    const handleDragEnd = () => {
        draggingApptRef.current = null;
        setDraggingAppt(null);
        setDragPreview(null);
    };

    const handleDragOver = (event: DragEvent<HTMLDivElement>, dayKey: string) => {
        const active = draggingApptRef.current ?? draggingAppt;
        if (!active) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        const rect = event.currentTarget.getBoundingClientRect();
        const minutes = getDropMinutes(event.clientY, rect);
        setDragPreview({
            dayKey,
            minutes,
            durationMinutes: Math.max(15, active.duration_minutes || 30),
        });
    };

    const handleDrop = (event: DragEvent<HTMLDivElement>, dayKey: string) => {
        event.preventDefault();
        const transferredId = Number(event.dataTransfer.getData('text/plain'));
        const apptToMove =
            draggingApptRef.current ??
            draggingAppt ??
            (Number.isFinite(transferredId)
                ? appointments.find((a) => a.id === transferredId) ?? null
                : null);

        draggingApptRef.current = null;
        setDraggingAppt(null);
        setDragPreview(null);

        if (!apptToMove) return;

        const rect = event.currentTarget.getBoundingClientRect();
        const minutes = getDropMinutes(event.clientY, rect);
        const targetValue = minutesToDateTimeLocal(dayKey, minutes);
        const currentValue = minutesToDateTimeLocal(
            getDateKey(apptToMove.scheduled_at),
            getMinutesFromMidnight(apptToMove.scheduled_at),
        );

        if (targetValue !== currentValue) {
            onMoveAppointment(apptToMove, targetValue);
        }
    };

    const startResize = (event: ReactPointerEvent<HTMLDivElement>, appt: AgendaAppointment) => {
        event.stopPropagation();
        event.preventDefault();
        setHoverSlot(null);
        const initialDuration = Math.max(15, appt.duration_minutes || 30);
        setResizeState({
            appointment: appt,
            startY: event.clientY,
            initialDuration,
            currentDuration: initialDuration,
        });
    };

    const isWeek = mode === 'week';
    const gridTemplateColumns = isWeek
        ? `60px repeat(${days.length}, minmax(0, 1fr))`
        : '68px minmax(0, 1fr)';

    // In Day view, if the chosen day is disabled in schedule and has no appointments, show a clean closed-day state
    const isClosedSingleDay =
        !isWeek &&
        days.length === 1 &&
        !isDayEnabledInSchedule(schedule, days[0]) &&
        (appointmentsByDay[days[0]] ?? []).length === 0;

    if (isClosedSingleDay) {
        const nextOpenDay = findNextEnabledDate(days[0], schedule);
        return (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-16 text-center shadow-xs">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <CalendarOff className="h-5 w-5" />
                </div>
                <p className="mt-3 text-base font-semibold text-foreground">
                    Día sin consulta según tu horario
                </p>
                <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                    Este día está marcado como cerrado en la configuración de días y horas de consulta.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    {nextOpenDay !== days[0] && onSelectDay && (
                        <Button type="button" size="sm" onClick={() => onSelectDay(nextOpenDay)}>
                            Ir al próximo día disponible
                        </Button>
                    )}
                    {canEditSchedule && (
                        <Button asChild type="button" size="sm" variant="outline">
                            <Link href="/settings/schedule">
                                <Settings2 className="h-3.5 w-3.5" />
                                Configurar horario
                            </Link>
                        </Button>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
            <div className="overflow-x-auto">
                <div className={cn(isWeek && days.length >= 6 && 'min-w-[740px]', isWeek && days.length < 6 && 'min-w-[540px]')}>
                    {/* Sticky Day Headers */}
                    <div
                        className="grid border-b border-border bg-card/95 backdrop-blur"
                        style={{ gridTemplateColumns }}
                    >
                        <div className="flex items-end justify-end border-r border-border px-2 pb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                            Hora
                        </div>

                        {days.map((dayKey) => {
                            const isToday = dayKey === todayKey;
                            const count = (appointmentsByDay[dayKey] ?? []).length;
                            const dayConfig = getDaySchedule(schedule, dayKey);

                            return (
                                <div
                                    key={dayKey}
                                    className={cn(
                                        'border-r border-border px-2 py-2.5 text-center last:border-r-0',
                                        isToday && 'bg-accent/55',
                                    )}
                                >
                                    {isWeek ? (
                                        <button
                                            type="button"
                                            onClick={() => onSelectDay?.(dayKey)}
                                            className="group inline-flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 transition-colors hover:bg-secondary cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                        >
                                            <span
                                                className={cn(
                                                    'text-[11px] font-medium uppercase tracking-wide',
                                                    isToday ? 'text-primary' : 'text-muted-foreground',
                                                )}
                                            >
                                                {formatWeekdayShort(dayKey)}
                                            </span>
                                            <span
                                                className={cn(
                                                    'flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold tabular-nums transition-colors',
                                                    isToday
                                                        ? 'bg-primary text-primary-foreground shadow-xs'
                                                        : 'text-foreground group-hover:bg-card',
                                                )}
                                            >
                                                {getDayNumber(dayKey)}
                                            </span>
                                            <span
                                                className={cn(
                                                    'text-[10px] tabular-nums',
                                                    count > 0
                                                        ? 'font-medium text-primary'
                                                        : 'text-muted-foreground/70',
                                                )}
                                            >
                                                {count === 0 ? 'Libre' : `${count} ${count === 1 ? 'cita' : 'citas'}`}
                                            </span>
                                        </button>
                                    ) : (
                                        <div className="flex items-center justify-between px-2">
                                            <div className="flex items-center gap-2.5">
                                                <span
                                                    className={cn(
                                                        'flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold tabular-nums',
                                                        isToday
                                                            ? 'bg-primary text-primary-foreground shadow-xs'
                                                            : 'bg-secondary text-foreground',
                                                    )}
                                                >
                                                    {getDayNumber(dayKey)}
                                                </span>
                                                <div className="text-left">
                                                    <p className="text-sm font-semibold capitalize text-foreground">
                                                        {formatWeekdayShort(dayKey)}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground tabular-nums">
                                                        {count === 0
                                                            ? 'Sin citas programadas'
                                                            : `${count} ${count === 1 ? 'cita programada' : 'citas programadas'}`}
                                                    </p>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onCreateAtSlot(
                                                        minutesToDateTimeLocal(
                                                            dayKey,
                                                            dayConfig?.enabled ? timeToMinutes(dayConfig.start) : 9 * 60,
                                                        ),
                                                    )
                                                }
                                                className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-accent-foreground cursor-pointer"
                                            >
                                                <Plus className="h-3.5 w-3.5 text-primary" />
                                                Agendar aquí
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {/* Time Grid Body */}
                    <div
                        ref={scrollContainerRef}
                        className="max-h-[680px] overflow-y-auto select-none"
                    >
                        <div
                            className="relative grid"
                            style={{ height: `${totalHeight}px`, gridTemplateColumns }}
                        >
                            {/* Time Gutter */}
                            <div className="relative border-r border-border bg-muted/30">
                                {hours.map((hour, index) => (
                                    <div
                                        key={hour}
                                        className="relative"
                                        style={{ height: `${HOUR_HEIGHT}px` }}
                                    >
                                        {index > 0 && (
                                            <span className="absolute -top-2 right-2 text-[11px] font-semibold tabular-nums text-foreground/75">
                                                {formatHourLabel(hour)}
                                            </span>
                                        )}
                                        <span className="absolute top-1/2 right-2 -translate-y-1/2 text-[9px] font-medium tabular-nums text-muted-foreground/65">
                                            :30
                                        </span>
                                    </div>
                                ))}

                                {/* Live Current-Time Pill in Gutter */}
                                {showNowLine && (
                                    <span
                                        aria-hidden="true"
                                        style={{ top: `${nowTop}px` }}
                                        className="pointer-events-none absolute right-1 z-30 -translate-y-1/2 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-semibold leading-none tabular-nums text-white shadow-xs"
                                    >
                                        {formatMinutesLabel(nowMinutes)}
                                    </span>
                                )}
                            </div>

                            {/* Day Columns */}
                            {days.map((dayKey) => {
                                const isToday = dayKey === todayKey;
                                const positioned = layoutDayAppointments(appointmentsByDay[dayKey] ?? []);

                                return (
                                    <div
                                        key={dayKey}
                                        onClick={(e) => handleSlotClick(e, dayKey)}
                                        onMouseMove={(e) => handleSlotMouseMove(e, dayKey)}
                                        onMouseLeave={() =>
                                            setHoverSlot((prev) => (prev?.dayKey === dayKey ? null : prev))
                                        }
                                        onDragOver={(e) => handleDragOver(e, dayKey)}
                                        onDrop={(e) => handleDrop(e, dayKey)}
                                        onDragLeave={(e) => {
                                            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                                                setDragPreview((prev) =>
                                                    prev?.dayKey === dayKey ? null : prev,
                                                );
                                            }
                                        }}
                                        className={cn(
                                            'relative border-r border-border last:border-r-0 transition-colors',
                                            isToday && 'bg-accent/15',
                                        )}
                                    >
                                        {/* Hour & Half-Hour Slots with Distinct Alternating Shading + Cursors */}
                                        {hours.map((hour) => {
                                            const firstHalfBookable = isMinuteBookable(dayKey, hour * 60);
                                            const secondHalfBookable = isMinuteBookable(dayKey, hour * 60 + 30);

                                            return (
                                                <div
                                                    key={hour}
                                                    className="flex flex-col border-b border-slate-300/80 dark:border-slate-700"
                                                    style={{ height: `${HOUR_HEIGHT}px` }}
                                                >
                                                    {/* First 30 min (:00 - :30) */}
                                                    <div
                                                        className={cn(
                                                            'h-1/2 border-b border-dashed border-slate-300/75 dark:border-slate-700/80 transition-colors',
                                                            firstHalfBookable
                                                                ? isToday
                                                                    ? 'bg-accent/20 cursor-pointer'
                                                                    : 'bg-card cursor-pointer'
                                                                : 'calendar-closed-hatch cursor-not-allowed',
                                                        )}
                                                        title={
                                                            firstHalfBookable
                                                                ? undefined
                                                                : 'Horario no disponible para consultas'
                                                        }
                                                    />
                                                    {/* Second 30 min (:30 - :00) */}
                                                    <div
                                                        className={cn(
                                                            'h-1/2 transition-colors',
                                                            secondHalfBookable
                                                                ? isToday
                                                                    ? 'bg-teal-50/55 dark:bg-teal-950/25 cursor-pointer'
                                                                    : 'bg-slate-50/95 dark:bg-slate-800/35 cursor-pointer'
                                                                : 'calendar-closed-hatch cursor-not-allowed',
                                                        )}
                                                        title={
                                                            secondHalfBookable
                                                                ? undefined
                                                                : 'Horario no disponible para consultas'
                                                        }
                                                    />
                                                </div>
                                            );
                                        })}

                                        {/* Interactive Hover Slot Ghost */}
                                        {hoverSlot &&
                                            hoverSlot.dayKey === dayKey &&
                                            !draggingAppt &&
                                            !resizeState && (
                                                <div
                                                    aria-hidden="true"
                                                    style={{
                                                        top: `${((hoverSlot.minutes - startHour * 60) / 60) * HOUR_HEIGHT + 1}px`,
                                                        height: `${HOUR_HEIGHT / 2 - 2}px`,
                                                    }}
                                                    className="pointer-events-none absolute inset-x-1 z-[5] flex items-center gap-1.5 rounded-md border border-dashed border-primary border-l-[3.5px] bg-primary/10 px-2 text-[11px] font-semibold text-primary shadow-xs tabular-nums transition-[top] duration-75"
                                                >
                                                    <Plus className="h-3.5 w-3.5 shrink-0" />
                                                    <span>{formatMinutesLabel(hoverSlot.minutes)}</span>
                                                    {!isWeek && (
                                                        <span className="font-medium text-primary/85">
                                                            · Clic para agendar
                                                        </span>
                                                    )}
                                                </div>
                                            )}

                                        {/* Live Current-Time Indicator Line */}
                                        {isToday && showNowLine && (
                                            <div
                                                aria-hidden="true"
                                                className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                                                style={{ top: `${nowTop}px` }}
                                            >
                                                <span className="-ml-1.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-card" />
                                                <div className="h-[2px] flex-1 bg-rose-500/90" />
                                            </div>
                                        )}

                                        {/* Drag Drop Preview Ghost */}
                                        {dragPreview && dragPreview.dayKey === dayKey && (
                                            <div
                                                aria-hidden="true"
                                                className="pointer-events-none absolute inset-x-1 z-20 flex flex-col justify-between rounded-md border-2 border-dashed border-primary bg-primary/12 px-2 py-1 text-[11px] font-semibold text-primary tabular-nums"
                                                style={{
                                                    top: `${((dragPreview.minutes - startHour * 60) / 60) * HOUR_HEIGHT}px`,
                                                    height: `${Math.max(26, (dragPreview.durationMinutes / 60) * HOUR_HEIGHT)}px`,
                                                }}
                                            >
                                                <span>
                                                    {formatMinutesLabel(dragPreview.minutes)} –{' '}
                                                    {formatMinutesLabel(
                                                        dragPreview.minutes + dragPreview.durationMinutes,
                                                    )}
                                                </span>
                                            </div>
                                        )}

                                        {/* Positioned Appointment Blocks */}
                                        {positioned.map(
                                            ({ appointment, startMinutes, endMinutes, column, totalColumns }) => {
                                                const style = APPOINTMENT_STATUS_STYLES[appointment.status];
                                                const isResizingThis = resizeState?.appointment.id === appointment.id;
                                                const effectiveDuration = isResizingThis
                                                    ? resizeState.currentDuration
                                                    : endMinutes - startMinutes;
                                                const top = ((startMinutes - startHour * 60) / 60) * HOUR_HEIGHT;
                                                const height = Math.max(
                                                    26,
                                                    (effectiveDuration / 60) * HOUR_HEIGHT - 2,
                                                );
                                                const widthPct = 100 / totalColumns;
                                                const leftPct = column * widthPct;
                                                const isCompact = height < 48;
                                                const isDragging = draggingAppt?.id === appointment.id;

                                                return (
                                                    <div
                                                        key={appointment.id}
                                                        data-appointment-block="true"
                                                        role="button"
                                                        tabIndex={0}
                                                        draggable={!isResizingThis}
                                                        onDragStart={(e) => handleDragStart(e, appointment)}
                                                        onDragEnd={handleDragEnd}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            if (!suppressNextClickRef.current) {
                                                                onSelectAppointment(appointment);
                                                            }
                                                        }}
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter' || e.key === ' ') {
                                                                e.preventDefault();
                                                                e.stopPropagation();
                                                                onSelectAppointment(appointment);
                                                            }
                                                        }}
                                                        style={{
                                                            top: `${top + 1}px`,
                                                            height: `${height}px`,
                                                            left: `calc(${leftPct}% + 3px)`,
                                                            width: `calc(${widthPct}% - 6px)`,
                                                        }}
                                                        className={cn(
                                                            'group absolute z-10 flex flex-col overflow-hidden rounded-md border border-l-[3.5px] px-2 py-1 text-left shadow-xs transition-[box-shadow,opacity] cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring hover:z-30 hover:shadow-md',
                                                            style.eventBgClass,
                                                            style.borderClass,
                                                            isDragging && 'opacity-35',
                                                            isResizingThis && 'z-40 ring-2 ring-primary shadow-md',
                                                        )}
                                                    >
                                                        {isCompact ? (
                                                            <div className="flex min-w-0 items-center gap-1.5">
                                                                <span className="shrink-0 text-[10px] font-semibold tabular-nums text-muted-foreground">
                                                                    {formatTime(appointment.scheduled_at)}
                                                                </span>
                                                                <span
                                                                    className={cn(
                                                                        'truncate text-[11px] font-semibold',
                                                                        style.eventTextClass,
                                                                    )}
                                                                >
                                                                    {appointment.patient_name}
                                                                </span>
                                                                {appointment.patient_has_allergies && (
                                                                    <AlertTriangle className="h-3 w-3 shrink-0 text-red-600" />
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <>
                                                                <div className="flex items-center justify-between gap-1">
                                                                    <span className="text-[10px] font-semibold tabular-nums text-muted-foreground">
                                                                        {formatTime(appointment.scheduled_at)} ·{' '}
                                                                        {effectiveDuration}m
                                                                    </span>
                                                                    <div className="flex shrink-0 items-center gap-1">
                                                                        {appointment.patient_has_allergies && (
                                                                            <AlertTriangle
                                                                                className="h-3 w-3 text-red-600"
                                                                                aria-label="Tiene alergias"
                                                                            />
                                                                        )}
                                                                        <span
                                                                            className={cn(
                                                                                'h-2 w-2 rounded-full',
                                                                                style.dotClass,
                                                                            )}
                                                                            title={style.label}
                                                                        />
                                                                    </div>
                                                                </div>
                                                                <p
                                                                    className={cn(
                                                                        'truncate text-xs font-semibold leading-tight',
                                                                        style.eventTextClass,
                                                                    )}
                                                                >
                                                                    {appointment.patient_name}
                                                                </p>
                                                                {height >= 64 && (
                                                                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                                                        {appointment.reason || appointment.doctor_name}
                                                                    </p>
                                                                )}
                                                            </>
                                                        )}

                                                        {/* Bottom-edge duration resize handle */}
                                                        <div
                                                            onPointerDown={(e) => startResize(e, appointment)}
                                                            onClick={(e) => e.stopPropagation()}
                                                            title="Arrastra para ajustar la duración"
                                                            className="absolute inset-x-0 bottom-0 flex h-2.5 cursor-ns-resize items-center justify-center opacity-0 transition-opacity group-hover:opacity-100"
                                                        >
                                                            <span className="h-0.5 w-7 rounded-full bg-foreground/25" />
                                                        </div>
                                                    </div>
                                                );
                                            },
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>

            {/* Subtle interaction & shortcut footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/25 px-4 py-2 text-[11px] text-muted-foreground">
                <span>
                    Clic en un hueco para agendar · Arrastra para mover · Borde inferior para cambiar duración
                </span>
                <span className="hidden items-center gap-1.5 md:inline-flex">
                    <kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] text-foreground">
                        N
                    </kbd>
                    Nueva cita
                    <kbd className="ml-1.5 rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] text-foreground">
                        T
                    </kbd>
                    Hoy
                </span>
            </div>
        </div>
    );
}
