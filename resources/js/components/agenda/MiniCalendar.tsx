import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
    addMonths,
    formatMonthHeading,
    getDayNumber,
    getMonthGridDays,
    getTodayKey,
    isDayEnabledInSchedule,
} from '@/components/agenda/calendarUtils';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { ConsultationSchedule } from '@/types';

interface MiniCalendarProps {
    selectedDate: string;
    busyDates: string[];
    schedule?: ConsultationSchedule;
    onSelectDate: (isoDate: string) => void;
}

const WEEKDAY_LABELS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

export function MiniCalendar({
    selectedDate,
    busyDates,
    schedule,
    onSelectDate,
}: MiniCalendarProps) {
    const [displayMonth, setDisplayMonth] = useState(() => selectedDate);
    const todayKey = useMemo(() => getTodayKey(), []);
    const busySet = useMemo(() => new Set(busyDates), [busyDates]);

    useEffect(() => {
        if (selectedDate.slice(0, 7) !== displayMonth.slice(0, 7)) {
            setDisplayMonth(selectedDate);
        }
    }, [selectedDate]);

    const currentMonthPrefix = displayMonth.slice(0, 7);
    const days = useMemo(() => getMonthGridDays(displayMonth), [displayMonth]);

    return (
        <div className="rounded-xl border border-border bg-card p-3.5">
            <div className="mb-2.5 flex items-center justify-between gap-2">
                <p className="text-sm font-semibold capitalize text-foreground">
                    {formatMonthHeading(displayMonth)}
                </p>
                <div className="flex items-center gap-0.5">
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-foreground"
                        onClick={() => setDisplayMonth((prev) => addMonths(prev, -1))}
                        aria-label="Mes anterior"
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-foreground"
                        onClick={() => setDisplayMonth((prev) => addMonths(prev, 1))}
                        aria-label="Mes siguiente"
                    >
                        <ChevronRight className="h-4 w-4" />
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-7 gap-y-1 text-center">
                {WEEKDAY_LABELS.map((label) => (
                    <span
                        key={label}
                        className="py-1 text-[11px] font-medium text-muted-foreground"
                    >
                        {label}
                    </span>
                ))}

                {days.map((dayIso) => {
                    const isCurrentMonth = dayIso.startsWith(currentMonthPrefix);
                    const isToday = dayIso === todayKey;
                    const isSelected = dayIso === selectedDate;
                    const hasAppointments = busySet.has(dayIso);
                    const isWorkingDay = isDayEnabledInSchedule(schedule, dayIso);

                    return (
                        <button
                            key={dayIso}
                            type="button"
                            onClick={() => onSelectDate(dayIso)}
                            aria-label={dayIso}
                            aria-current={isToday ? 'date' : undefined}
                            title={!isWorkingDay ? 'Sin consulta según horario' : undefined}
                            className={cn(
                                'relative mx-auto flex h-8 w-8 flex-col items-center justify-center rounded-lg text-xs tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                isSelected
                                    ? 'bg-primary font-semibold text-primary-foreground shadow-xs cursor-pointer'
                                    : isToday
                                      ? 'bg-accent font-semibold text-accent-foreground ring-1 ring-primary/30 cursor-pointer'
                                      : !isWorkingDay
                                        ? 'calendar-closed-hatch text-slate-400 line-through decoration-slate-400/80 cursor-not-allowed opacity-85 hover:opacity-100'
                                        : isCurrentMonth
                                          ? 'text-foreground hover:bg-secondary cursor-pointer'
                                          : 'text-muted-foreground/50 hover:bg-secondary/60 cursor-pointer',
                            )}
                        >
                            <span>{getDayNumber(dayIso)}</span>
                            {hasAppointments && (
                                <span
                                    className={cn(
                                        'absolute bottom-1 h-1 w-1 rounded-full',
                                        isSelected ? 'bg-primary-foreground/90' : 'bg-primary',
                                    )}
                                />
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
