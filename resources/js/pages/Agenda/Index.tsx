import { useMemo, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    CalendarDays,
    CalendarPlus,
    ChevronLeft,
    ChevronRight,
    Clock,
    ListChecks,
    Plus,
    Stethoscope,
    Trash2,
} from 'lucide-react';
import { AppointmentFormDialog } from '@/components/agenda/AppointmentFormDialog';
import { APPOINTMENT_STATUS_STYLES } from '@/components/agenda/statusStyles';
import { WaitlistDialog, type PrefilledSlot } from '@/components/agenda/WaitlistDialog';
import { WaitingRoomPanel } from '@/components/agenda/WaitingRoomPanel';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { AppLayout } from '@/layouts/AppLayout';
import { cn } from '@/lib/utils';
import type {
    AgendaAppointment,
    AppointmentStatusValue,
    DoctorOption,
    PatientOption,
    SharedPageProps,
    StatusOption,
    WaitlistEntryItem,
} from '@/types';

interface AgendaIndexProps {
    view: 'day' | 'week';
    date: string;
    rangeStart: string;
    rangeEnd: string;
    appointments: AgendaAppointment[];
    waitingRoom: AgendaAppointment[];
    waitlist: WaitlistEntryItem[];
    doctors: DoctorOption[];
    patients: PatientOption[];
    statusOptions: StatusOption[];
    canDelete: boolean;
}

function addDays(isoDate: string, delta: number): string {
    const date = new Date(`${isoDate}T12:00:00`);
    date.setDate(date.getDate() + delta);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatTime(isoString: string): string {
    return new Date(isoString).toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
    });
}

function formatDayHeading(isoDate: string): string {
    return new Date(`${isoDate}T12:00:00`).toLocaleDateString('es-ES', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

function formatShortDay(isoDate: string): string {
    return new Date(`${isoDate}T12:00:00`).toLocaleDateString('es-ES', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
    });
}

function getDateKey(isoString: string): string {
    const date = new Date(isoString);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export default function AgendaIndex({
    view,
    date,
    rangeStart,
    rangeEnd,
    appointments,
    waitingRoom,
    waitlist,
    doctors,
    patients,
    statusOptions,
    canDelete,
}: AgendaIndexProps) {
    const { auth, flash, errors } = usePage<SharedPageProps>().props;
    const canAccessClinical = Boolean(auth.user?.can_access_clinical);
    const [formOpen, setFormOpen] = useState(false);
    const [editingAppointment, setEditingAppointment] = useState<AgendaAppointment | null>(null);
    const [waitlistOpen, setWaitlistOpen] = useState(false);
    const [prefilledSlot, setPrefilledSlot] = useState<PrefilledSlot | null>(null);

    const navigate = (nextView: 'day' | 'week', nextDate: string) => {
        router.get(
            '/agenda',
            { view: nextView, date: nextDate },
            { preserveState: true, preserveScroll: true },
        );
    };

    const weekDays = useMemo(() => {
        if (view !== 'week') return [];
        return Array.from({ length: 7 }, (_, i) => addDays(rangeStart, i));
    }, [view, rangeStart]);

    const appointmentsByDay = useMemo(() => {
        const grouped: Record<string, AgendaAppointment[]> = {};
        for (const appt of appointments) {
            const key = getDateKey(appt.scheduled_at);
            if (!grouped[key]) grouped[key] = [];
            grouped[key].push(appt);
        }
        return grouped;
    }, [appointments]);

    const handleStatusChange = (appointmentId: number, status: AppointmentStatusValue) => {
        router.patch(
            `/appointments/${appointmentId}/status`,
            { status },
            { preserveScroll: true },
        );
    };

    const handleDelete = (appointment: AgendaAppointment) => {
        if (!window.confirm(`¿Eliminar la cita de ${appointment.patient_name}?`)) {
            return;
        }
        router.delete(`/appointments/${appointment.id}`, { preserveScroll: true });
    };

    const openReassignSlot = (appointment: AgendaAppointment) => {
        setPrefilledSlot({
            doctor_id: appointment.doctor_id,
            scheduled_at: appointment.scheduled_at,
            duration_minutes: appointment.duration_minutes,
            label: `${formatShortDay(getDateKey(appointment.scheduled_at))} ${formatTime(appointment.scheduled_at)} (${appointment.doctor_name})`,
        });
        setWaitlistOpen(true);
    };

    return (
        <AppLayout
            title="Agenda"
            subtitle="Citas, sala de espera en vivo y lista de espera"
            actions={
                <div className="flex items-center gap-2">
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                            setPrefilledSlot(null);
                            setWaitlistOpen(true);
                        }}
                    >
                        <ListChecks className="h-4 w-4" />
                        <span className="hidden sm:inline">Lista de espera</span>
                        <span className="rounded-full bg-secondary px-1.5 py-0 text-xs font-semibold">
                            {waitlist.length}
                        </span>
                    </Button>
                    <Button
                        size="sm"
                        onClick={() => {
                            setEditingAppointment(null);
                            setFormOpen(true);
                        }}
                    >
                        <Plus className="h-4 w-4" />
                        <span className="hidden sm:inline">Nueva cita</span>
                    </Button>
                </div>
            }
        >
            <Head title="Agenda" />

            <div className="space-y-4">
                {flash.success && (
                    <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800">
                        {flash.success}
                    </div>
                )}

                {errors.status && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                        {errors.status}
                    </div>
                )}

                {/* Toolbar */}
                <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-1.5">
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => navigate(view, addDays(date, view === 'week' ? -7 : -1))}
                            aria-label="Periodo anterior"
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => navigate(view, getDateKey(new Date().toISOString()))}
                        >
                            Hoy
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => navigate(view, addDays(date, view === 'week' ? 7 : 1))}
                            aria-label="Periodo siguiente"
                        >
                            <ChevronRight className="h-4 w-4" />
                        </Button>
                        <span className="ml-2 text-sm font-medium capitalize text-foreground">
                            {view === 'day'
                                ? formatDayHeading(date)
                                : `${formatShortDay(rangeStart)} — ${formatShortDay(rangeEnd)}`}
                        </span>
                    </div>

                    <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
                        <button
                            type="button"
                            onClick={() => navigate('day', date)}
                            className={cn(
                                'rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer',
                                view === 'day'
                                    ? 'bg-card text-foreground shadow-xs'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            Diaria
                        </button>
                        <button
                            type="button"
                            onClick={() => navigate('week', date)}
                            className={cn(
                                'rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer',
                                view === 'week'
                                    ? 'bg-card text-foreground shadow-xs'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            Semanal
                        </button>
                    </div>
                </div>

                {/* Main Grid: Calendar + Live Waiting Room */}
                <div className="grid gap-5 lg:grid-cols-12">
                    <div className="lg:col-span-8 xl:col-span-9">
                        {view === 'day' ? (
                            <Card>
                                <CardHeader className="pb-3">
                                    <CardTitle className="flex items-center gap-2 text-base">
                                        <CalendarDays className="h-4 w-4 text-primary" />
                                        Citas del día ({appointments.length})
                                    </CardTitle>
                                    <CardDescription>
                                        Control de llegada, estados y reprogramación rápida.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    {appointments.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 text-center">
                                            <CalendarDays className="h-8 w-8 text-muted-foreground" />
                                            <p className="mt-3 text-sm font-medium text-foreground">
                                                No hay citas programadas para este día
                                            </p>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                Agenda una nueva cita o asigna un paciente desde la lista de espera.
                                            </p>
                                        </div>
                                    ) : (
                                        appointments.map((appt) => {
                                            const style = APPOINTMENT_STATUS_STYLES[appt.status];
                                            return (
                                                <div
                                                    key={appt.id}
                                                    className={cn(
                                                        'flex flex-col gap-3 rounded-lg border border-l-4 bg-card p-4 transition-colors sm:flex-row sm:items-center sm:justify-between',
                                                        style.borderClass,
                                                    )}
                                                >
                                                    <div className="flex min-w-0 items-start gap-3">
                                                        <div className="w-16 shrink-0 text-left">
                                                            <p className="text-sm font-semibold tabular-nums text-foreground">
                                                                {formatTime(appt.scheduled_at)}
                                                            </p>
                                                            <p className="text-[11px] text-muted-foreground">
                                                                {appt.duration_minutes} min
                                                            </p>
                                                        </div>
                                                        <div className="min-w-0 space-y-1">
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <Link
                                                                    href={`/patients/${appt.patient_id}`}
                                                                    className="font-semibold text-foreground hover:text-primary hover:underline"
                                                                >
                                                                    {appt.patient_name}
                                                                </Link>
                                                                {appt.patient_has_allergies && (
                                                                    <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
                                                                )}
                                                                <span
                                                                    className={cn(
                                                                        'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium',
                                                                        style.badgeClass,
                                                                    )}
                                                                >
                                                                    {style.label}
                                                                </span>
                                                            </div>
                                                            <p className="text-xs text-muted-foreground">
                                                                {appt.doctor_name}
                                                                {appt.reason ? ` · ${appt.reason}` : ''}
                                                            </p>
                                                            {appt.notes && (
                                                                <p className="text-xs text-slate-600">
                                                                    {appt.notes}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                                                        <Select
                                                            value={appt.status}
                                                            onValueChange={(value) =>
                                                                handleStatusChange(
                                                                    appt.id,
                                                                    value as AppointmentStatusValue,
                                                                )
                                                            }
                                                        >
                                                            <SelectTrigger
                                                                aria-label={`Estado de cita de ${appt.patient_name}`}
                                                                className="h-8 w-[148px] text-xs font-medium"
                                                            >
                                                                <SelectValue />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                {statusOptions.map((opt) => (
                                                                    <SelectItem
                                                                        key={opt.value}
                                                                        value={opt.value}
                                                                    >
                                                                        {opt.label}
                                                                    </SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>

                                                        {canAccessClinical && (
                                                            <Button asChild size="sm">
                                                                <Link href={`/appointments/${appt.id}/consultation`}>
                                                                    <Stethoscope className="h-3.5 w-3.5" />
                                                                    Consulta
                                                                </Link>
                                                            </Button>
                                                        )}

                                                        {appt.status === 'cancelled' && (
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="outline"
                                                                onClick={() => openReassignSlot(appt)}
                                                            >
                                                                <CalendarPlus className="h-3.5 w-3.5" />
                                                                Reasignar
                                                            </Button>
                                                        )}

                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => {
                                                                setEditingAppointment(appt);
                                                                setFormOpen(true);
                                                            }}
                                                        >
                                                            <Clock className="h-3.5 w-3.5" />
                                                            Reprogramar
                                                        </Button>

                                                        {canDelete && (
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="ghost"
                                                                className="text-destructive hover:bg-red-50 hover:text-destructive"
                                                                onClick={() => handleDelete(appt)}
                                                                aria-label="Eliminar cita"
                                                            >
                                                                <Trash2 className="h-4 w-4" />
                                                            </Button>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })
                                    )}
                                </CardContent>
                            </Card>
                        ) : (
                            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-7">
                                {weekDays.map((dayIso) => {
                                    const dayAppointments = appointmentsByDay[dayIso] ?? [];
                                    const isSelected = dayIso === date;
                                    return (
                                        <Card
                                            key={dayIso}
                                            className={cn(
                                                'flex min-h-[220px] flex-col',
                                                isSelected && 'border-primary/60 ring-1 ring-primary/20',
                                            )}
                                        >
                                            <CardHeader className="p-3 pb-2">
                                                <button
                                                    type="button"
                                                    onClick={() => navigate('day', dayIso)}
                                                    className="text-left capitalize hover:text-primary cursor-pointer"
                                                >
                                                    <p className="text-xs font-semibold">
                                                        {formatShortDay(dayIso)}
                                                    </p>
                                                    <p className="text-[11px] text-muted-foreground">
                                                        {dayAppointments.length} cita(s)
                                                    </p>
                                                </button>
                                            </CardHeader>
                                            <CardContent className="flex-1 space-y-2 p-2 pt-0">
                                                {dayAppointments.length === 0 ? (
                                                    <p className="py-4 text-center text-[11px] text-muted-foreground">
                                                        Libre
                                                    </p>
                                                ) : (
                                                    dayAppointments.map((appt) => {
                                                        const style = APPOINTMENT_STATUS_STYLES[appt.status];
                                                        return (
                                                            <button
                                                                key={appt.id}
                                                                type="button"
                                                                onClick={() => {
                                                                    setEditingAppointment(appt);
                                                                    setFormOpen(true);
                                                                }}
                                                                className={cn(
                                                                    'w-full rounded-md border border-l-4 bg-card p-2 text-left transition-colors hover:bg-secondary/50 cursor-pointer',
                                                                    style.borderClass,
                                                                )}
                                                            >
                                                                <p className="text-[11px] font-semibold tabular-nums">
                                                                    {formatTime(appt.scheduled_at)}
                                                                </p>
                                                                <p className="truncate text-xs font-medium text-foreground">
                                                                    {appt.patient_name}
                                                                </p>
                                                                <span
                                                                    className={cn(
                                                                        'mt-1 inline-flex rounded-full border px-1.5 py-0 text-[10px] font-medium',
                                                                        style.badgeClass,
                                                                    )}
                                                                >
                                                                    {style.label}
                                                                </span>
                                                            </button>
                                                        );
                                                    })
                                                )}
                                            </CardContent>
                                        </Card>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Waiting Room Column */}
                    <div className="lg:col-span-4 xl:col-span-3">
                        <WaitingRoomPanel entries={waitingRoom} />
                    </div>
                </div>
            </div>

            <AppointmentFormDialog
                open={formOpen}
                onOpenChange={setFormOpen}
                appointment={editingAppointment}
                defaultDate={date}
                doctors={doctors}
                patients={patients}
            />

            <WaitlistDialog
                open={waitlistOpen}
                onOpenChange={setWaitlistOpen}
                entries={waitlist}
                patients={patients}
                doctors={doctors}
                defaultDate={date}
                prefilledSlot={prefilledSlot}
            />
        </AppLayout>
    );
}
