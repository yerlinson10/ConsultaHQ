import type { AppointmentStatusValue } from '@/types';

export const APPOINTMENT_STATUS_STYLES: Record<
    AppointmentStatusValue,
    { label: string; badgeClass: string; borderClass: string }
> = {
    scheduled: {
        label: 'Programada',
        badgeClass: 'border-slate-200 bg-slate-100 text-slate-700',
        borderClass: 'border-l-slate-400',
    },
    confirmed: {
        label: 'Confirmada',
        badgeClass: 'border-sky-200 bg-sky-50 text-sky-800',
        borderClass: 'border-l-sky-500',
    },
    waiting_room: {
        label: 'Sala de espera',
        badgeClass: 'border-amber-300 bg-amber-50 text-amber-900',
        borderClass: 'border-l-amber-500',
    },
    in_consultation: {
        label: 'En consulta',
        badgeClass: 'border-teal-300 bg-teal-50 text-teal-800',
        borderClass: 'border-l-teal-600',
    },
    completed: {
        label: 'Finalizada',
        badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
        borderClass: 'border-l-emerald-500',
    },
    no_show: {
        label: 'No asistió',
        badgeClass: 'border-orange-200 bg-orange-50 text-orange-800',
        borderClass: 'border-l-orange-500',
    },
    cancelled: {
        label: 'Cancelada',
        badgeClass: 'border-red-200 bg-red-50 text-red-700',
        borderClass: 'border-l-red-400',
    },
};

export function toDateTimeLocalValue(isoString: string | null | undefined): string {
    const date = isoString ? new Date(isoString) : new Date();
    if (Number.isNaN(date.getTime())) return '';

    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
