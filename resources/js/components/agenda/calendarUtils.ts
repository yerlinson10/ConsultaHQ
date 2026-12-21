import type { AgendaAppointment, ConsultationSchedule, DayScheduleConfig } from '@/types';

export const HOUR_HEIGHT = 64; // px per hour — generous readability and crisp 15-min drag snaps
export const MIN_SLOT_MINUTES = 15;

export function pad2(n: number): string {
    return String(n).padStart(2, '0');
}

export function getDateKey(isoString: string): string {
    const match = /^(\d{4}-\d{2}-\d{2})/.exec(isoString);
    if (match && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(isoString)) {
        return match[1];
    }
    const date = new Date(isoString);
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayKey(): string {
    const now = new Date();
    return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function addDays(isoDate: string, delta: number): string {
    const date = new Date(`${isoDate}T12:00:00`);
    date.setDate(date.getDate() + delta);
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function addMonths(isoDate: string, delta: number): string {
    const date = new Date(`${isoDate}T12:00:00`);
    date.setDate(1);
    date.setMonth(date.getMonth() + delta);
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getStartOfWeek(isoDate: string): string {
    const date = new Date(`${isoDate}T12:00:00`);
    const day = date.getDay(); // 0=Sun..6=Sat
    const diff = day === 0 ? -6 : 1 - day; // Monday start
    date.setDate(date.getDate() + diff);
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getMonthGridDays(isoDate: string): string[] {
    const date = new Date(`${isoDate}T12:00:00`);
    const firstOfMonth = new Date(date.getFullYear(), date.getMonth(), 1, 12);
    const firstIso = `${firstOfMonth.getFullYear()}-${pad2(firstOfMonth.getMonth() + 1)}-01`;
    const gridStart = getStartOfWeek(firstIso);

    const lastOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0, 12);
    const lastIso = `${lastOfMonth.getFullYear()}-${pad2(lastOfMonth.getMonth() + 1)}-${pad2(lastOfMonth.getDate())}`;
    const lastWeekStart = getStartOfWeek(lastIso);
    const gridEnd = addDays(lastWeekStart, 6);

    const days: string[] = [];
    let current = gridStart;
    while (current <= gridEnd && days.length < 42) {
        days.push(current);
        current = addDays(current, 1);
    }
    return days;
}

export function formatTime(isoString: string): string {
    if (!/(?:Z|[+-]\d{2}:?\d{2})$/i.test(isoString)) {
        const match = /[T ](\d{2}):(\d{2})/.exec(isoString);
        if (match) {
            return `${match[1]}:${match[2]}`;
        }
    }
    return new Date(isoString).toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    });
}

export function formatHourLabel(hour: number): string {
    return `${pad2(hour)}:00`;
}

export function formatDayHeading(isoDate: string): string {
    return new Date(`${isoDate}T12:00:00`).toLocaleDateString('es-ES', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

export function formatMonthHeading(isoDate: string): string {
    return new Date(`${isoDate}T12:00:00`).toLocaleDateString('es-ES', {
        month: 'long',
        year: 'numeric',
    });
}

export function formatWeekRangeHeading(rangeStart: string, rangeEnd: string): string {
    const start = new Date(`${rangeStart}T12:00:00`);
    const end = new Date(`${rangeEnd}T12:00:00`);
    const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();

    if (sameMonth) {
        const monthYear = start.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
        return `${start.getDate()} – ${end.getDate()} de ${monthYear}`;
    }

    const startStr = start.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
    const endStr = end.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
    return `${startStr} – ${endStr}`;
}

export function formatShortDay(isoDate: string): string {
    return new Date(`${isoDate}T12:00:00`).toLocaleDateString('es-ES', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
    });
}

export function formatWeekdayShort(isoDate: string): string {
    return new Date(`${isoDate}T12:00:00`).toLocaleDateString('es-ES', {
        weekday: 'short',
    });
}

export function getDayNumber(isoDate: string): number {
    return new Date(`${isoDate}T12:00:00`).getDate();
}

export function getMinutesFromMidnight(isoString: string): number {
    if (!/(?:Z|[+-]\d{2}:?\d{2})$/i.test(isoString)) {
        const match = /[T ](\d{2}):(\d{2})/.exec(isoString);
        if (match) {
            return Number(match[1]) * 60 + Number(match[2]);
        }
    }
    const date = new Date(isoString);
    return date.getHours() * 60 + date.getMinutes();
}

export function minutesToDateTimeLocal(dateKey: string, totalMinutes: number): string {
    const clamped = Math.max(0, Math.min(23 * 60 + 45, totalMinutes));
    const hours = Math.floor(clamped / 60);
    const minutes = clamped % 60;
    return `${dateKey}T${pad2(hours)}:${pad2(minutes)}`;
}

export function buildGoogleCalendarUrl(appointment: AgendaAppointment): string {
    const start = new Date(appointment.scheduled_at);
    const end = new Date(start.getTime() + (appointment.duration_minutes || 30) * 60000);

    const toGoogleUtc = (d: Date) =>
        `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`;

    const title = `Cita: ${appointment.patient_name}${appointment.reason ? ` — ${appointment.reason}` : ''}`;
    const details = [
        `Paciente: ${appointment.patient_name}`,
        `Médico: ${appointment.doctor_name}`,
        `Estado: ${appointment.status_label}`,
        appointment.reason ? `Motivo: ${appointment.reason}` : null,
        appointment.notes ? `Notas: ${appointment.notes}` : null,
    ]
        .filter(Boolean)
        .join('\n');

    const params = new URLSearchParams({
        action: 'TEMPLATE',
        text: title,
        dates: `${toGoogleUtc(start)}/${toGoogleUtc(end)}`,
        details,
    });

    return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export interface PositionedAppointment {
    appointment: AgendaAppointment;
    startMinutes: number;
    endMinutes: number;
    column: number;
    totalColumns: number;
}

/**
 * Compute side-by-side layout lanes for overlapping appointments within a single day.
 */
export function layoutDayAppointments(appointments: AgendaAppointment[]): PositionedAppointment[] {
    if (appointments.length === 0) return [];

    const items = appointments
        .map((appointment) => {
            const startMinutes = getMinutesFromMidnight(appointment.scheduled_at);
            const duration = Math.max(15, appointment.duration_minutes || 30);
            return {
                appointment,
                startMinutes,
                endMinutes: Math.min(24 * 60, startMinutes + duration),
            };
        })
        .sort((a, b) => a.startMinutes - b.startMinutes || b.endMinutes - a.endMinutes);

    const clusters: (typeof items)[] = [];
    let currentCluster: typeof items = [];
    let clusterEnd = -1;

    for (const item of items) {
        if (currentCluster.length === 0 || item.startMinutes < clusterEnd) {
            currentCluster.push(item);
            clusterEnd = Math.max(clusterEnd, item.endMinutes);
        } else {
            clusters.push(currentCluster);
            currentCluster = [item];
            clusterEnd = item.endMinutes;
        }
    }
    if (currentCluster.length > 0) {
        clusters.push(currentCluster);
    }

    const result: PositionedAppointment[] = [];

    for (const cluster of clusters) {
        const laneEnds: number[] = [];
        const assigned: { item: (typeof items)[number]; column: number }[] = [];

        for (const item of cluster) {
            let laneIndex = laneEnds.findIndex((end) => end <= item.startMinutes);
            if (laneIndex === -1) {
                laneIndex = laneEnds.length;
                laneEnds.push(item.endMinutes);
            } else {
                laneEnds[laneIndex] = item.endMinutes;
            }
            assigned.push({ item, column: laneIndex });
        }

        const totalColumns = Math.max(1, laneEnds.length);
        for (const { item, column } of assigned) {
            result.push({
                appointment: item.appointment,
                startMinutes: item.startMinutes,
                endMinutes: item.endMinutes,
                column,
                totalColumns,
            });
        }
    }

    return result;
}

/**
 * ISO weekday: '1' (Monday) .. '7' (Sunday)
 */
export function getIsoWeekday(isoDate: string): string {
    const jsDay = new Date(`${isoDate}T12:00:00`).getDay(); // 0=Sun..6=Sat
    return String(jsDay === 0 ? 7 : jsDay);
}

export function timeToMinutes(hhmm: string): number {
    const [h, m] = hhmm.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
}

export function getDaySchedule(
    schedule: ConsultationSchedule | undefined,
    isoDate: string,
): DayScheduleConfig | null {
    if (!schedule) return null;
    return schedule.days[getIsoWeekday(isoDate)] ?? null;
}

export function isDayEnabledInSchedule(
    schedule: ConsultationSchedule | undefined,
    isoDate: string,
): boolean {
    if (!schedule) return true;
    return Boolean(schedule.days[getIsoWeekday(isoDate)]?.enabled);
}

export function getVisibleWeekDays(
    weekDays: string[],
    schedule: ConsultationSchedule | undefined,
): string[] {
    if (!schedule) return weekDays;
    const filtered = weekDays.filter((d) => isDayEnabledInSchedule(schedule, d));
    return filtered.length > 0 ? filtered : weekDays;
}

export function findNextEnabledDate(
    fromIsoDate: string,
    schedule: ConsultationSchedule | undefined,
): string {
    if (!schedule) return fromIsoDate;
    let candidate = fromIsoDate;
    for (let i = 0; i < 14; i++) {
        if (isDayEnabledInSchedule(schedule, candidate)) {
            return candidate;
        }
        candidate = addDays(candidate, 1);
    }
    return fromIsoDate;
}

export function generateDayTimeSlots(
    dayConfig: DayScheduleConfig,
    slotMinutes: number,
    durationMinutes: number,
): string[] {
    if (!dayConfig.enabled) return [];
    const startMin = timeToMinutes(dayConfig.start);
    const endMin = timeToMinutes(dayConfig.end);
    const step = Math.max(15, slotMinutes || 30);
    const dur = Math.max(5, durationMinutes || step);
    const slots: string[] = [];

    for (let m = startMin; m + dur <= endMin; m += step) {
        slots.push(`${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`);
    }
    return slots;
}

/**
 * Compute visible hour range [startHour, endHour] (inclusive start, exclusive end).
 * When the doctor has configured a consultation schedule, limits the grid strictly to those hours
 * (expanding only if an existing appointment falls outside).
 */
export function computeVisibleHours(
    appointments: AgendaAppointment[],
    schedule?: ConsultationSchedule,
    visibleDays?: string[],
): { startHour: number; endHour: number } {
    let startHour = 7;
    let endHour = 20;

    if (schedule) {
        const relevantConfigs: DayScheduleConfig[] = visibleDays?.length
            ? visibleDays
                  .map((d) => schedule.days[getIsoWeekday(d)])
                  .filter((cfg): cfg is DayScheduleConfig => Boolean(cfg?.enabled))
            : Object.values(schedule.days).filter((cfg) => cfg.enabled);

        if (relevantConfigs.length > 0) {
            startHour = Math.min(
                ...relevantConfigs.map((cfg) => Math.floor(timeToMinutes(cfg.start) / 60)),
            );
            endHour = Math.max(
                ...relevantConfigs.map((cfg) => Math.ceil(timeToMinutes(cfg.end) / 60)),
            );
        }
    }

    for (const appt of appointments) {
        const startMin = getMinutesFromMidnight(appt.scheduled_at);
        const endMin = startMin + Math.max(15, appt.duration_minutes || 30);
        startHour = Math.min(startHour, Math.floor(startMin / 60));
        endHour = Math.max(endHour, Math.ceil(endMin / 60));
    }

    return {
        startHour: Math.max(0, startHour),
        endHour: Math.min(24, Math.max(startHour + 1, endHour)),
    };
}
