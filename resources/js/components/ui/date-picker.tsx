import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

const MONTHS = [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre',
];

const SHORT_MONTHS = [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic',
];

const WEEKDAYS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));

function pad2(n: number): string {
    return String(n).padStart(2, '0');
}

function toIsoDate(year: number, monthZeroBased: number, day: number): string {
    return `${year}-${pad2(monthZeroBased + 1)}-${pad2(day)}`;
}

function parseIsoDate(value: string): { year: number; month: number; day: number } | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    if (month < 0 || month > 11 || day < 1 || day > 31) return null;

    // Validate real calendar date (rejects e.g. 2026-02-31)
    const d = new Date(year, month, day);
    if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) {
        return null;
    }

    return { year, month, day };
}

function parseIsoDateTime(value: string): {
    year: number;
    month: number;
    day: number;
    hour: string;
    minute: string;
} | null {
    const datePart = parseIsoDate(value);
    if (!datePart) return null;
    const timeMatch = /T(\d{2}):(\d{2})/.exec(value);
    return {
        ...datePart,
        hour: timeMatch ? timeMatch[1] : '09',
        minute: timeMatch ? timeMatch[2] : '00',
    };
}

function formatDisplayDate(value: string): string {
    const parsed = parseIsoDate(value);
    if (!parsed) return '';
    return `${pad2(parsed.day)} ${SHORT_MONTHS[parsed.month]} ${parsed.year}`;
}

function formatDisplayDateTime(value: string): string {
    const parsed = parseIsoDateTime(value);
    if (!parsed) return '';
    return `${pad2(parsed.day)} ${SHORT_MONTHS[parsed.month]} ${parsed.year} · ${parsed.hour}:${parsed.minute}`;
}

function buildCalendarDays(viewYear: number, viewMonth: number) {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{ year: number; month: number; day: number; outside: boolean }> = [];

    for (let i = startOffset - 1; i >= 0; i--) {
        const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1;
        const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
        cells.push({
            year: prevYear,
            month: prevMonth,
            day: daysInPrevMonth - i,
            outside: true,
        });
    }

    for (let day = 1; day <= daysInMonth; day++) {
        cells.push({ year: viewYear, month: viewMonth, day, outside: false });
    }

    const remainder = 42 - cells.length;
    for (let day = 1; day <= remainder; day++) {
        const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1;
        const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
        cells.push({ year: nextYear, month: nextMonth, day, outside: true });
    }

    return cells;
}

interface CalendarGridProps {
    selectedDate: string;
    onSelectDate: (isoDate: string) => void;
    disableFuture?: boolean;
    minDate?: string;
    maxDate?: string;
    minYear?: number;
    maxYear?: number;
}

function CalendarGrid({
    selectedDate,
    onSelectDate,
    disableFuture = false,
    minDate,
    maxDate,
    minYear = 1920,
    maxYear = new Date().getFullYear() + 5,
}: CalendarGridProps) {
    const today = useMemo(() => {
        const now = new Date();
        return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
    }, []);

    const parsedSelected = parseIsoDate(selectedDate);
    const initialNow = new Date();

    const [viewYear, setViewYear] = useState(parsedSelected?.year ?? initialNow.getFullYear());
    const [viewMonth, setViewMonth] = useState(parsedSelected?.month ?? initialNow.getMonth());

    // Keep grid synchronized whenever selectedDate changes externally (e.g. clicking "Hoy")
    useEffect(() => {
        if (parsedSelected) {
            setViewYear(parsedSelected.year);
            setViewMonth(parsedSelected.month);
        }
    }, [parsedSelected?.year, parsedSelected?.month]);

    const years = useMemo(() => {
        const list: number[] = [];
        const upper = disableFuture ? initialNow.getFullYear() : maxYear;
        for (let y = upper; y >= minYear; y--) {
            list.push(y);
        }
        return list;
    }, [disableFuture, minYear, maxYear]);

    const cells = useMemo(() => buildCalendarDays(viewYear, viewMonth), [viewYear, viewMonth]);

    const goPrevMonth = () => {
        if (viewMonth === 0) {
            setViewMonth(11);
            setViewYear((y) => Math.max(minYear, y - 1));
        } else {
            setViewMonth((m) => m - 1);
        }
    };

    const goNextMonth = () => {
        if (viewMonth === 11) {
            setViewMonth(0);
            setViewYear((y) => Math.min(maxYear, y + 1));
        } else {
            setViewMonth((m) => m + 1);
        }
    };

    return (
        <div className="w-[268px] space-y-3">
            <div className="flex items-center gap-1.5">
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    onClick={goPrevMonth}
                    aria-label="Mes anterior"
                >
                    <ChevronLeft className="h-4 w-4" />
                </Button>

                <Select
                    value={String(viewMonth)}
                    onValueChange={(v) => setViewMonth(Number(v))}
                >
                    <SelectTrigger className="h-8 flex-1 px-2 text-xs font-medium" aria-label="Mes">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {MONTHS.map((label, idx) => (
                            <SelectItem key={label} value={String(idx)} className="text-xs">
                                {label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>

                <Select
                    value={String(viewYear)}
                    onValueChange={(v) => setViewYear(Number(v))}
                >
                    <SelectTrigger className="h-8 w-[76px] px-2 text-xs font-medium" aria-label="Año">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {years.map((y) => (
                            <SelectItem key={y} value={String(y)} className="text-xs">
                                {y}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>

                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    onClick={goNextMonth}
                    aria-label="Mes siguiente"
                >
                    <ChevronRight className="h-4 w-4" />
                </Button>
            </div>

            <div className="grid grid-cols-7 gap-0.5 text-center" aria-hidden="true">
                {WEEKDAYS.map((day) => (
                    <span
                        key={day}
                        className="py-1 text-[11px] font-medium text-muted-foreground"
                    >
                        {day}
                    </span>
                ))}
            </div>

            <div role="grid" aria-label={`${MONTHS[viewMonth]} ${viewYear}`} className="grid grid-cols-7 gap-0.5">
                {cells.map((cell) => {
                    const iso = toIsoDate(cell.year, cell.month, cell.day);
                    const isSelected = iso === selectedDate;
                    const isToday = iso === today;
                    const isDisabled =
                        (disableFuture && iso > today) ||
                        (minDate ? iso < minDate : false) ||
                        (maxDate ? iso > maxDate : false);

                    return (
                        <button
                            key={iso}
                            type="button"
                            disabled={isDisabled}
                            aria-selected={isSelected}
                            aria-label={`${cell.day} de ${MONTHS[cell.month]} de ${cell.year}`}
                            onClick={() => onSelectDate(iso)}
                            className={cn(
                                'flex h-8 w-full items-center justify-center rounded-md text-xs tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer disabled:cursor-not-allowed disabled:opacity-30',
                                cell.outside && !isSelected && 'text-muted-foreground/50',
                                !cell.outside && !isSelected && 'text-foreground hover:bg-secondary',
                                isToday && !isSelected && 'border border-primary/50 font-semibold text-primary',
                                isSelected && 'bg-primary font-semibold text-primary-foreground shadow-xs',
                            )}
                        >
                            {cell.day}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

interface DatePickerProps {
    id?: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    disableFuture?: boolean;
    minDate?: string;
    maxDate?: string;
    clearable?: boolean;
    disabled?: boolean;
    className?: string;
    ariaLabel?: string;
}

export function DatePicker({
    id,
    value,
    onChange,
    placeholder = 'Seleccionar fecha...',
    disableFuture = false,
    minDate,
    maxDate,
    clearable = true,
    disabled = false,
    className,
    ariaLabel,
}: DatePickerProps) {
    const [open, setOpen] = useState(false);

    const handleSelect = (isoDate: string) => {
        onChange(isoDate);
        setOpen(false);
    };

    const handleToday = () => {
        const now = new Date();
        onChange(toIsoDate(now.getFullYear(), now.getMonth(), now.getDate()));
        setOpen(false);
    };

    return (
        <div className={cn('relative flex w-full items-center', className)}>
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <button
                        id={id}
                        type="button"
                        disabled={disabled}
                        aria-label={ariaLabel}
                        className={cn(
                            'flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-card px-3 py-1.5 text-left text-sm shadow-xs transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer',
                            clearable && value && 'pr-8',
                            !value && 'text-muted-foreground',
                        )}
                    >
                        <span className="flex min-w-0 items-center gap-2 truncate">
                            <CalendarDays className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                            <span className="truncate tabular-nums">
                                {value ? formatDisplayDate(value) : placeholder}
                            </span>
                        </span>
                    </button>
                </PopoverTrigger>
                <PopoverContent className="w-auto space-y-2.5 p-3">
                    <CalendarGrid
                        selectedDate={value}
                        onSelectDate={handleSelect}
                        disableFuture={disableFuture}
                        minDate={minDate}
                        maxDate={maxDate}
                    />
                    <div className="flex items-center justify-between border-t border-border pt-2">
                        <Button type="button" size="sm" variant="ghost" className="h-8 text-xs" onClick={handleToday}>
                            Hoy
                        </Button>
                        {clearable && value && (
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-8 text-xs text-muted-foreground"
                                onClick={() => {
                                    onChange('');
                                    setOpen(false);
                                }}
                            >
                                Limpiar
                            </Button>
                        )}
                    </div>
                </PopoverContent>
            </Popover>

            {/* Sibling clear button — avoids invalid nested interactive button inside button */}
            {clearable && value && !disabled && (
                <button
                    type="button"
                    aria-label="Limpiar fecha"
                    onClick={() => onChange('')}
                    className="absolute right-1.5 inline-flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                    <X className="h-3.5 w-3.5" />
                </button>
            )}
        </div>
    );
}

interface DateTimePickerProps {
    id?: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    minuteStep?: number;
    disabled?: boolean;
    className?: string;
}

export function DateTimePicker({
    id,
    value,
    onChange,
    placeholder = 'Seleccionar fecha y hora...',
    minuteStep = 5,
    disabled = false,
    className,
}: DateTimePickerProps) {
    const [open, setOpen] = useState(false);

    const parsed = parseIsoDateTime(value);
    const selectedDate = parsed ? toIsoDate(parsed.year, parsed.month, parsed.day) : '';
    const selectedHour = parsed?.hour ?? '09';
    const selectedMinute = parsed?.minute ?? '00';

    const minutes = useMemo(() => {
        const list: string[] = [];
        for (let m = 0; m < 60; m += minuteStep) {
            list.push(pad2(m));
        }
        if (!list.includes(selectedMinute)) {
            list.push(selectedMinute);
            list.sort();
        }
        return list;
    }, [minuteStep, selectedMinute]);

    const updateValue = (dateIso: string, hour: string, minute: string) => {
        onChange(`${dateIso}T${hour}:${minute}`);
    };

    const ensureDate = () => {
        if (selectedDate) return selectedDate;
        const now = new Date();
        return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
    };

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <button
                    id={id}
                    type="button"
                    disabled={disabled}
                    className={cn(
                        'flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-card px-3 py-1.5 text-left text-sm shadow-xs transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer',
                        !value && 'text-muted-foreground',
                        className,
                    )}
                >
                    <span className="flex min-w-0 items-center gap-2 truncate">
                        <CalendarDays className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                        <span className="truncate tabular-nums">
                            {value ? formatDisplayDateTime(value) : placeholder}
                        </span>
                    </span>
                </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto space-y-3 p-3">
                <CalendarGrid
                    selectedDate={selectedDate}
                    onSelectDate={(iso) => updateValue(iso, selectedHour, selectedMinute)}
                    minYear={new Date().getFullYear() - 1}
                    maxYear={new Date().getFullYear() + 3}
                />

                <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
                    <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        Hora
                    </span>
                    <div className="flex items-center gap-1">
                        <Select
                            value={selectedHour}
                            onValueChange={(h) => updateValue(ensureDate(), h, selectedMinute)}
                        >
                            <SelectTrigger className="h-8 w-[64px] px-2 text-xs font-medium tabular-nums" aria-label="Hora">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {HOURS.map((h) => (
                                    <SelectItem key={h} value={h} className="text-xs tabular-nums">
                                        {h}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <span className="text-xs font-semibold text-muted-foreground">:</span>
                        <Select
                            value={selectedMinute}
                            onValueChange={(m) => updateValue(ensureDate(), selectedHour, m)}
                        >
                            <SelectTrigger className="h-8 w-[64px] px-2 text-xs font-medium tabular-nums" aria-label="Minutos">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {minutes.map((m) => (
                                    <SelectItem key={m} value={m} className="text-xs tabular-nums">
                                        {m}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <div className="flex items-center justify-between border-t border-border pt-2">
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-8 text-xs"
                        onClick={() => {
                            const now = new Date();
                            updateValue(
                                toIsoDate(now.getFullYear(), now.getMonth(), now.getDate()),
                                selectedHour,
                                selectedMinute,
                            );
                        }}
                    >
                        Hoy
                    </Button>
                    <Button type="button" size="sm" className="h-8 text-xs" onClick={() => setOpen(false)}>
                        Listo
                    </Button>
                </div>
            </PopoverContent>
        </Popover>
    );
}
