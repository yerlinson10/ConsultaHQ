import type { AgendaAppointment } from '@/types';

export const HOUR_HEIGHT = 64; // px per hour — generous readability and crisp 15-min drag snaps
export const MIN_SLOT_MINUTES = 15;

export function pad2(n: number): string {
    return String(n).padStart(2, '0');
}

export function getDateKey(isoString: string): string {
    const date = new Date(isoString);
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayKey(): string {
    return getDateKey(new Date().toISOString());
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
 * Compute visible hour range [startHour, endHour] (inclusive start, exclusive end)
 * defaulting to 07:00–20:00 and expanding smoothly if appointments fall outside.
 */
export function computeVisibleHours(appointments: AgendaAppointment[]): { startHour: number; endHour: number } {
    let startHour = 7;
    let endHour = 20;

    for (const appt of appointments) {
        const startMin = getMinutesFromMidnight(appt.scheduled_at);
        const endMin = startMin + Math.max(15, appt.duration_minutes || 30);
        startHour = Math.min(startHour, Math.floor(startMin / 60));
        endHour = Math.max(endHour, Math.ceil(endMin / 60));
    }

    return {
        startHour: Math.max(0, startHour),
        endHour: Math.min(24, Math.max(startHour + 8, endHour)),
    };
}
