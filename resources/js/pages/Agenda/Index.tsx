import { useEffect, useMemo, useState } from 'react';
import { Head, Link, router, usePage, usePoll } from '@inertiajs/react';
import {
    AlertTriangle,
    CalendarClock,
    CalendarDays,
    CalendarPlus,
    CalendarSync,
    ChevronLeft,
    ChevronRight,
    Clock,
    Download,
    ExternalLink,
    ListChecks,
    Plus,
    Stethoscope,
    Trash2,
} from 'lucide-react';
import { AppointmentDetailDialog } from '@/components/agenda/AppointmentDetailDialog';
import { AppointmentFormDialog } from '@/components/agenda/AppointmentFormDialog';
import { CalendarSyncDialog } from '@/components/agenda/CalendarSyncDialog';
import { MiniCalendar } from '@/components/agenda/MiniCalendar';
import { MonthCalendar } from '@/components/agenda/MonthCalendar';
import { TimeGridCalendar } from '@/components/agenda/TimeGridCalendar';
import {
    addDays,
    addMonths,
    buildGoogleCalendarUrl,
    formatDayHeading,
    formatMonthHeading,
    formatShortDay,
    formatTime,
    formatWeekRangeHeading,
    getDateKey,
    getDaySchedule,
    getTodayKey,
    getVisibleWeekDays,
} from '@/components/agenda/calendarUtils';
import { APPOINTMENT_STATUS_STYLES, toDateTimeLocalValue } from '@/components/agenda/statusStyles';
import { WaitlistDialog, type PrefilledSlot } from '@/components/agenda/WaitlistDialog';
import { WaitingRoomPanel } from '@/components/agenda/WaitingRoomPanel';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { toast } from '@/components/ui/toast';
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
    AgendaViewMode,
    AppointmentStatusValue,
    CalendarSyncInfo,
    ConsultationSchedule,
    DoctorOption,
    InsurerItem,
    MedicalServiceItem,
    PatientOption,
    SharedPageProps,
    StatusOption,
    WaitlistEntryItem,
} from '@/types';

interface AgendaIndexProps {
    view: AgendaViewMode;
    date: string;
    rangeStart: string;
    rangeEnd: string;
    appointments: AgendaAppointment[];
    busyDates: string[];
    selectedDoctorId: number | null;
    activeSchedule: ConsultationSchedule;
    waitingRoom: AgendaAppointment[];
    waitlist: WaitlistEntryItem[];
    doctors: DoctorOption[];
    patients: PatientOption[];
    services?: MedicalServiceItem[];
    insurers?: InsurerItem[];
    defaultCurrency?: string;
    statusOptions: StatusOption[];
    canDelete: boolean;
    calendarSync: CalendarSyncInfo;
}

const VIEW_OPTIONS: { value: AgendaViewMode; label: string }[] = [
    { value: 'day', label: 'Día' },
    { value: 'week', label: 'Semana' },
    { value: 'month', label: 'Mes' },
    { value: 'list', label: 'Lista' },
];

export default function AgendaIndex({
    view,
    date,
    rangeStart,
    rangeEnd,
    appointments,
    busyDates,
    selectedDoctorId,
    activeSchedule,
    waitingRoom,
    waitlist,
    doctors,
    patients,
    services = [],
    insurers = [],
    defaultCurrency = 'DOP',
    statusOptions,
    canDelete,
    calendarSync,
}: AgendaIndexProps) {
    const { app, auth } = usePage<SharedPageProps>().props;
    const isDesktop = Boolean(app?.is_desktop);
    const canAccessClinical = Boolean(auth.user?.can_access_clinical);

    const [formOpen, setFormOpen] = useState(false);
    const [editingAppointment, setEditingAppointment] = useState<AgendaAppointment | null>(null);
    const [defaultScheduledAt, setDefaultScheduledAt] = useState<string | null>(null);

    const [detailAppointmentId, setDetailAppointmentId] = useState<number | null>(null);
    const [detailOpen, setDetailOpen] = useState(false);
    const [appointmentToDelete, setAppointmentToDelete] = useState<AgendaAppointment | null>(null);
    const [deleting, setDeleting] = useState(false);

    // Live polling keeps Waiting Room and schedule changes synchronized across devices
    usePoll(15000, { only: ['appointments', 'waitingRoom', 'waitlist'] });

    const detailAppointment = useMemo(
        () => appointments.find((a) => a.id === detailAppointmentId) ?? null,
        [appointments, detailAppointmentId],
    );

    const [waitlistOpen, setWaitlistOpen] = useState(false);
    const [prefilledSlot, setPrefilledSlot] = useState<PrefilledSlot | null>(null);

    const [syncOpen, setSyncOpen] = useState(false);
    const [syncInfo, setSyncInfo] = useState<CalendarSyncInfo>(calendarSync);

    const [statusFilter, setStatusFilter] = useState<AppointmentStatusValue | 'all'>('all');

    const navigate = (
        nextView: AgendaViewMode,
        nextDate: string,
        nextDoctorId: number | null = selectedDoctorId,
    ) => {
        const params: Record<string, string | number> = { view: nextView, date: nextDate };
        if (nextDoctorId !== null) {
            params.doctor_id = nextDoctorId;
        }
        router.get('/agenda', params, { preserveState: true, preserveScroll: true });
    };

    const handleShiftPeriod = (direction: -1 | 1) => {
        if (view === 'month') {
            navigate(view, addMonths(date, direction));
        } else if (view === 'week') {
            navigate(view, addDays(date, direction * 7));
        } else {
            navigate(view, addDays(date, direction));
        }
    };

    const weekDays = useMemo(() => {
        if (view !== 'week') return [];
        const allSeven = Array.from({ length: 7 }, (_, i) => addDays(rangeStart, i));
        return getVisibleWeekDays(allSeven, activeSchedule);
    }, [view, rangeStart, activeSchedule]);

    const defaultNewSlotTime = useMemo(() => {
        const cfg = getDaySchedule(activeSchedule, date);
        return cfg?.enabled ? `${date}T${cfg.start}` : `${date}T09:00`;
    }, [activeSchedule, date]);

    const filteredAppointments = useMemo(() => {
        if (statusFilter === 'all') return appointments;
        return appointments.filter((appt) => appt.status === statusFilter);
    }, [appointments, statusFilter]);

    const statusCounts = useMemo(() => {
        const counts: Partial<Record<AppointmentStatusValue, number>> = {};
        for (const appt of appointments) {
            counts[appt.status] = (counts[appt.status] ?? 0) + 1;
        }
        return counts;
    }, [appointments]);

    const headingText = useMemo(() => {
        if (view === 'month') return formatMonthHeading(date);
        if (view === 'week') return formatWeekRangeHeading(rangeStart, rangeEnd);
        return formatDayHeading(date);
    }, [view, date, rangeStart, rangeEnd]);

    const handleStatusChange = (appointmentId: number, status: AppointmentStatusValue) => {
        router.patch(
            `/appointments/${appointmentId}/status`,
            { status },
            {
                preserveScroll: true,
                onError: (errs) => {
                    const message = errs.status || errs.scheduled_at || Object.values(errs)[0];
                    if (message) toast.error(message);
                },
            },
        );
    };

    const handleMoveAppointment = (appointment: AgendaAppointment, newDateTimeLocal: string) => {
        router.put(
            `/appointments/${appointment.id}/reschedule`,
            {
                scheduled_at: newDateTimeLocal,
                duration_minutes: appointment.duration_minutes,
            },
            {
                preserveScroll: true,
                onError: (errs) => {
                    const message = errs.scheduled_at || errs.duration_minutes || errs.status || Object.values(errs)[0];
                    if (message) toast.error(message);
                },
            },
        );
    };

    const handleResizeAppointment = (appointment: AgendaAppointment, newDurationMinutes: number) => {
        router.put(
            `/appointments/${appointment.id}/reschedule`,
            {
                scheduled_at: toDateTimeLocalValue(appointment.scheduled_at),
                duration_minutes: newDurationMinutes,
            },
            {
                preserveScroll: true,
                onError: (errs) => {
                    const message = errs.duration_minutes || errs.scheduled_at || errs.status || Object.values(errs)[0];
                    if (message) toast.error(message);
                },
            },
        );
    };

    // Keyboard shortcuts for fast clinic navigation
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (formOpen || detailOpen || waitlistOpen || syncOpen) return;
            if (event.metaKey || event.ctrlKey || event.altKey) return;

            const target = event.target as HTMLElement | null;
            if (
                target &&
                (target.tagName === 'INPUT' ||
                    target.tagName === 'TEXTAREA' ||
                    target.tagName === 'SELECT' ||
                    target.isContentEditable)
            ) {
                return;
            }

            const key = event.key.toLowerCase();
            if (key === 'n') {
                event.preventDefault();
                setEditingAppointment(null);
                setDefaultScheduledAt(defaultNewSlotTime);
                setFormOpen(true);
            } else if (key === 't') {
                event.preventDefault();
                navigate(view, getTodayKey());
            } else if (key === '1') {
                navigate('day', date);
            } else if (key === '2') {
                navigate('week', date);
            } else if (key === '3') {
                navigate('month', date);
            } else if (key === '4') {
                navigate('list', date);
            } else if (event.key === 'ArrowLeft') {
                event.preventDefault();
                handleShiftPeriod(-1);
            } else if (event.key === 'ArrowRight') {
                event.preventDefault();
                handleShiftPeriod(1);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [formOpen, detailOpen, waitlistOpen, syncOpen, view, date, selectedDoctorId]);

    const handleDelete = (appointment: AgendaAppointment) => {
        setAppointmentToDelete(appointment);
    };

    const confirmDelete = () => {
        if (!appointmentToDelete) return;
        setDeleting(true);
        router.delete(`/appointments/${appointmentToDelete.id}`, {
            preserveScroll: true,
            onFinish: () => {
                setDeleting(false);
                setAppointmentToDelete(null);
                if (detailAppointmentId === appointmentToDelete.id) {
                    setDetailOpen(false);
                    setDetailAppointmentId(null);
                }
            },
        });
    };

    const openCreateAtSlot = (dateTimeLocal: string) => {
        setEditingAppointment(null);
        setDefaultScheduledAt(dateTimeLocal);
        setFormOpen(true);
    };

    const openReschedule = (appointment: AgendaAppointment) => {
        setEditingAppointment(appointment);
        setDefaultScheduledAt(null);
        setFormOpen(true);
    };

    const openDetail = (appointment: AgendaAppointment) => {
        setDetailAppointmentId(appointment.id);
        setDetailOpen(true);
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

    const activeStatusChips = statusOptions.filter((opt) => (statusCounts[opt.value] ?? 0) > 0);

    return (
        <AppLayout
            title="Agenda"
            subtitle="Calendario interactivo, sala de espera en vivo y sincronización"
            actions={
                <div className="flex items-center gap-2">
                    {canAccessClinical && (
                        <Button asChild size="sm" variant="outline" title="Configurar días y horas de consulta">
                            <Link href="/settings/schedule">
                                <CalendarClock className="h-4 w-4 text-muted-foreground" />
                                <span className="hidden xl:inline">Horario</span>
                            </Link>
                        </Button>
                    )}
                    {!isDesktop && (
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSyncOpen(true)}
                            className="relative"
                        >
                            <CalendarSync className="h-4 w-4 text-primary" />
                            <span className="hidden md:inline">Sincronizar</span>
                            {syncInfo.enabled && (
                                <span
                                    className="h-2 w-2 rounded-full bg-emerald-500"
                                    title="Sincronización activa"
                                />
                            )}
                        </Button>
                    )}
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
                        <span className="rounded-full bg-secondary px-1.5 py-0 text-xs font-semibold tabular-nums">
                            {waitlist.length}
                        </span>
                    </Button>
                    <Button
                        size="sm"
                        onClick={() => {
                            setEditingAppointment(null);
                            setDefaultScheduledAt(defaultNewSlotTime);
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
                {/* Unified Calendar Toolbar */}
                <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 shadow-xs lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1">
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-8 w-8 p-0"
                                onClick={() => handleShiftPeriod(-1)}
                                aria-label="Periodo anterior"
                            >
                                <ChevronLeft className="h-4 w-4" />
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-8 px-3 text-xs font-medium"
                                onClick={() => navigate(view, getTodayKey())}
                            >
                                Hoy
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-8 w-8 p-0"
                                onClick={() => handleShiftPeriod(1)}
                                aria-label="Periodo siguiente"
                            >
                                <ChevronRight className="h-4 w-4" />
                            </Button>
                        </div>

                        <h2 className="ml-1 text-base font-semibold capitalize tracking-tight text-foreground">
                            {headingText}
                        </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {doctors.length > 1 && (
                            <Select
                                value={selectedDoctorId ? String(selectedDoctorId) : 'all'}
                                onValueChange={(val) =>
                                    navigate(view, date, val === 'all' ? null : Number(val))
                                }
                            >
                                <SelectTrigger className="h-8 w-[180px] text-xs font-medium">
                                    <SelectValue placeholder="Todos los médicos" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Todos los médicos</SelectItem>
                                    {doctors.map((doctor) => (
                                        <SelectItem key={doctor.id} value={String(doctor.id)}>
                                            {doctor.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}

                        <div
                            role="tablist"
                            aria-label="Vista del calendario"
                            className="inline-flex items-center gap-0.5 rounded-lg bg-muted p-1"
                        >
                            {VIEW_OPTIONS.map((opt) => (
                                <button
                                    key={opt.value}
                                    type="button"
                                    role="tab"
                                    aria-selected={view === opt.value}
                                    onClick={() => navigate(opt.value, date)}
                                    className={cn(
                                        'rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                        view === opt.value
                                            ? 'bg-card text-foreground shadow-xs'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Compact Interactive Status Filter Bar */}
                {activeStatusChips.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => setStatusFilter('all')}
                            className={cn(
                                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                                statusFilter === 'all'
                                    ? 'border-primary bg-primary text-primary-foreground'
                                    : 'border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground',
                            )}
                        >
                            Todas
                            <span className="tabular-nums opacity-80">{appointments.length}</span>
                        </button>
                        {activeStatusChips.map((opt) => {
                            const style = APPOINTMENT_STATUS_STYLES[opt.value];
                            const isActive = statusFilter === opt.value;
                            return (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() =>
                                        setStatusFilter((prev) =>
                                            prev === opt.value ? 'all' : opt.value,
                                        )
                                    }
                                    className={cn(
                                        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                                        isActive
                                            ? style.badgeClass
                                            : 'border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground',
                                    )}
                                >
                                    <span className={cn('h-2 w-2 rounded-full', style.dotClass)} />
                                    {opt.label}
                                    <span className="tabular-nums opacity-80">
                                        {statusCounts[opt.value]}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                )}

                {/* Main Split Layout: Calendar Canvas + Right Rail */}
                <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
                    <div className="min-w-0 flex-1">
                        {view === 'day' && (
                            <TimeGridCalendar
                                mode="day"
                                days={[date]}
                                appointments={filteredAppointments}
                                schedule={activeSchedule}
                                canEditSchedule={canAccessClinical}
                                onSelectAppointment={openDetail}
                                onCreateAtSlot={openCreateAtSlot}
                                onMoveAppointment={handleMoveAppointment}
                                onResizeAppointment={handleResizeAppointment}
                                onSelectDay={(dayKey) => navigate('day', dayKey)}
                            />
                        )}

                        {view === 'week' && (
                            <TimeGridCalendar
                                mode="week"
                                days={weekDays}
                                appointments={filteredAppointments}
                                schedule={activeSchedule}
                                canEditSchedule={canAccessClinical}
                                onSelectAppointment={openDetail}
                                onCreateAtSlot={openCreateAtSlot}
                                onMoveAppointment={handleMoveAppointment}
                                onResizeAppointment={handleResizeAppointment}
                                onSelectDay={(dayKey) => navigate('day', dayKey)}
                            />
                        )}

                        {view === 'month' && (
                            <MonthCalendar
                                anchorDate={date}
                                appointments={filteredAppointments}
                                schedule={activeSchedule}
                                onSelectAppointment={openDetail}
                                onSelectDay={(dayKey) => navigate('day', dayKey)}
                                onCreateAtSlot={openCreateAtSlot}
                                onMoveAppointment={handleMoveAppointment}
                            />
                        )}

                        {view === 'list' && (
                            <Card>
                                <CardHeader className="pb-3">
                                    <CardTitle className="flex items-center gap-2 text-base">
                                        <CalendarDays className="h-4 w-4 text-primary" />
                                        Citas del día ({filteredAppointments.length})
                                    </CardTitle>
                                    <CardDescription>
                                        Vista de lista con control rápido de llegada, estados y exportación.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    {filteredAppointments.length === 0 ? (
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
                                        filteredAppointments.map((appt) => {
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
                                                            <p className="text-[11px] text-muted-foreground tabular-nums">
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
                                                                    <AlertTriangle
                                                                        className="h-3.5 w-3.5 text-status-void-fg"
                                                                        aria-label="Tiene alergias registradas"
                                                                    />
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
                                                                <p className="text-xs text-muted-foreground">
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
                                                            onClick={() => openReschedule(appt)}
                                                        >
                                                            <Clock className="h-3.5 w-3.5" />
                                                            Reprogramar
                                                        </Button>

                                                        <Button
                                                            asChild
                                                            size="icon"
                                                            variant="ghost"
                                                            className="h-8 w-8 text-muted-foreground"
                                                            title="Añadir a Google Calendar"
                                                        >
                                                            <a
                                                                href={buildGoogleCalendarUrl(appt)}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                aria-label="Añadir a Google Calendar"
                                                            >
                                                                <ExternalLink className="h-4 w-4" />
                                                            </a>
                                                        </Button>

                                                        <Button
                                                            asChild
                                                            size="icon"
                                                            variant="ghost"
                                                            className="h-8 w-8 text-muted-foreground"
                                                            title="Descargar .ics (Apple Calendar)"
                                                        >
                                                            <a
                                                                href={`/appointments/${appt.id}/ics`}
                                                                aria-label="Descargar .ics"
                                                            >
                                                                <Download className="h-4 w-4" />
                                                            </a>
                                                        </Button>

                                                        {canDelete && (
                                                            <Button
                                                                type="button"
                                                                size="icon"
                                                                variant="ghost"
                                                                className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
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
                        )}
                    </div>

                    {/* Right Rail: Mini Calendar + Waiting Room */}
                    <aside className="w-full space-y-4 lg:w-72 xl:w-80 lg:shrink-0">
                        <MiniCalendar
                            selectedDate={date}
                            busyDates={busyDates}
                            schedule={activeSchedule}
                            onSelectDate={(dayKey) => navigate(view === 'month' ? 'day' : view, dayKey)}
                        />

                        <WaitingRoomPanel entries={waitingRoom} />
                    </aside>
                </div>
            </div>

            <AppointmentDetailDialog
                appointment={detailAppointment}
                open={detailOpen}
                onOpenChange={setDetailOpen}
                statusOptions={statusOptions}
                canAccessClinical={canAccessClinical}
                canDelete={canDelete}
                onStatusChange={handleStatusChange}
                onReschedule={openReschedule}
                onReassign={openReassignSlot}
                onDelete={handleDelete}
            />

            <AppointmentFormDialog
                open={formOpen}
                onOpenChange={setFormOpen}
                appointment={editingAppointment}
                defaultDate={date}
                defaultScheduledAt={defaultScheduledAt}
                doctors={doctors}
                patients={patients}
                services={services}
                insurers={insurers}
                defaultCurrency={defaultCurrency}
                existingAppointments={appointments}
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

            {!isDesktop && (
                <CalendarSyncDialog
                    open={syncOpen}
                    onOpenChange={setSyncOpen}
                    syncInfo={syncInfo}
                    onSyncInfoChange={setSyncInfo}
                />
            )}

            <ConfirmDialog
                open={appointmentToDelete !== null}
                onOpenChange={(isOpen) => {
                    if (!isOpen) setAppointmentToDelete(null);
                }}
                title="Eliminar cita"
                description={`¿Seguro que deseas eliminar permanentemente la cita de ${appointmentToDelete?.patient_name ?? 'este paciente'}?`}
                confirmLabel="Eliminar cita"
                loading={deleting}
                onConfirm={confirmDelete}
            />
        </AppLayout>
    );
}
