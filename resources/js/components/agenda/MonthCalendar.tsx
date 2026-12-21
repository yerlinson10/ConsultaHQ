import { useMemo } from 'react';
import { Plus } from 'lucide-react';
import {
    formatTime,
    getDateKey,
    getDayNumber,
    getMonthGridDays,
    getTodayKey,
    minutesToDateTimeLocal,
} from '@/components/agenda/calendarUtils';
import { APPOINTMENT_STATUS_STYLES } from '@/components/agenda/statusStyles';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import type { AgendaAppointment } from '@/types';

interface MonthCalendarProps {
    anchorDate: string;
    appointments: AgendaAppointment[];
    onSelectAppointment: (appointment: AgendaAppointment) => void;
    onSelectDay: (isoDate: string) => void;
    onCreateAtSlot: (dateTimeLocal: string) => void;
}

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MAX_VISIBLE_PILLS = 3;

export function MonthCalendar({
    anchorDate,
    appointments,
    onSelectAppointment,
    onSelectDay,
    onCreateAtSlot,
}: MonthCalendarProps) {
    const todayKey = useMemo(() => getTodayKey(), []);
    const monthPrefix = anchorDate.slice(0, 7);
    const days = useMemo(() => getMonthGridDays(anchorDate), [anchorDate]);

    const appointmentsByDay = useMemo(() => {
        const grouped: Record<string, AgendaAppointment[]> = {};
        for (const appt of appointments) {
            const key = getDateKey(appt.scheduled_at);
            if (!grouped[key]) grouped[key] = [];
            grouped[key].push(appt);
        }
        return grouped;
    }, [appointments]);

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
                    const dayAppts = appointmentsByDay[dayKey] ?? [];
                    const visibleAppts = dayAppts.slice(0, MAX_VISIBLE_PILLS);
                    const overflowCount = dayAppts.length - visibleAppts.length;

                    return (
                        <div
                            key={dayKey}
                            className={cn(
                                'group flex min-h-[116px] flex-col border-b border-r border-border p-1.5 transition-colors last:border-r-0 sm:min-h-[128px] sm:p-2',
                                !isCurrentMonth && 'bg-muted/25',
                                isToday && 'bg-accent/35',
                            )}
                        >
                            <div className="mb-1 flex items-center justify-between gap-1">
                                <button
                                    type="button"
                                    onClick={() => onSelectDay(dayKey)}
                                    className={cn(
                                        'flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-semibold tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                        isToday
                                            ? 'bg-primary text-primary-foreground shadow-xs'
                                            : isCurrentMonth
                                              ? 'text-foreground hover:bg-secondary'
                                              : 'text-muted-foreground/60 hover:bg-secondary',
                                    )}
                                    aria-label={`Ver día ${dayKey}`}
                                >
                                    {getDayNumber(dayKey)}
                                </button>

                                <button
                                    type="button"
                                    onClick={() =>
                                        onCreateAtSlot(minutesToDateTimeLocal(dayKey, 9 * 60))
                                    }
                                    className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-secondary hover:text-primary focus-visible:opacity-100 group-hover:opacity-100 cursor-pointer"
                                    aria-label={`Agendar cita el ${dayKey}`}
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                </button>
                            </div>

                            <div className="flex flex-1 flex-col gap-1">
                                {visibleAppts.map((appt) => {
                                    const style = APPOINTMENT_STATUS_STYLES[appt.status];
                                    return (
                                        <button
                                            key={appt.id}
                                            type="button"
                                            onClick={() => onSelectAppointment(appt)}
                                            className={cn(
                                                'flex w-full items-center gap-1 rounded border border-l-[3px] px-1.5 py-0.5 text-left text-[11px] leading-tight transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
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
