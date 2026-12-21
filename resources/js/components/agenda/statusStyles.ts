import type { AppointmentStatusValue } from '@/types';

export const APPOINTMENT_STATUS_STYLES: Record<
    AppointmentStatusValue,
    {
        label: string;
        badgeClass: string;
        borderClass: string;
        dotClass: string;
        eventBgClass: string;
        eventTextClass: string;
    }
> = {
    scheduled: {
        label: 'Programada',
        badgeClass: 'border-slate-200 bg-slate-100 text-slate-700',
        borderClass: 'border-l-slate-400',
        dotClass: 'bg-slate-400',
        eventBgClass: 'bg-slate-50 border-slate-200 hover:bg-slate-100/90',
        eventTextClass: 'text-slate-800',
    },
    confirmed: {
        label: 'Confirmada',
        badgeClass: 'border-sky-200 bg-sky-50 text-sky-800',
        borderClass: 'border-l-sky-500',
        dotClass: 'bg-sky-500',
        eventBgClass: 'bg-sky-50/90 border-sky-200 hover:bg-sky-100/80',
        eventTextClass: 'text-sky-950',
    },
    waiting_room: {
        label: 'Sala de espera',
        badgeClass: 'border-amber-300 bg-amber-50 text-amber-900',
        borderClass: 'border-l-amber-500',
        dotClass: 'bg-amber-500',
        eventBgClass: 'bg-amber-50/95 border-amber-300 hover:bg-amber-100/90',
        eventTextClass: 'text-amber-950',
    },
    in_consultation: {
        label: 'En consulta',
        badgeClass: 'border-teal-300 bg-teal-50 text-teal-800',
        borderClass: 'border-l-teal-600',
        dotClass: 'bg-teal-600',
        eventBgClass: 'bg-teal-50 border-teal-300 hover:bg-teal-100/80',
        eventTextClass: 'text-teal-950',
    },
    completed: {
        label: 'Finalizada',
        badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
        borderClass: 'border-l-emerald-500',
        dotClass: 'bg-emerald-500',
        eventBgClass: 'bg-emerald-50/90 border-emerald-200 hover:bg-emerald-100/80',
        eventTextClass: 'text-emerald-950',
    },
    no_show: {
        label: 'No asistió',
        badgeClass: 'border-orange-200 bg-orange-50 text-orange-800',
        borderClass: 'border-l-orange-500',
        dotClass: 'bg-orange-500',
        eventBgClass: 'bg-orange-50/90 border-orange-200 hover:bg-orange-100/80',
        eventTextClass: 'text-orange-950',
    },
    cancelled: {
        label: 'Cancelada',
        badgeClass: 'border-red-200 bg-red-50 text-red-700',
        borderClass: 'border-l-red-400',
        dotClass: 'bg-red-400',
        eventBgClass: 'bg-red-50/75 border-red-200/90 hover:bg-red-50',
        eventTextClass: 'text-red-800 line-through decoration-red-400/70',
    },
};

export function toDateTimeLocalValue(isoString: string | null | undefined): string {
    const date = isoString ? new Date(isoString) : new Date();
    if (Number.isNaN(date.getTime())) return '';

    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
