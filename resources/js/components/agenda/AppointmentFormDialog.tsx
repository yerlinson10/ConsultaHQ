import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useForm } from '@inertiajs/react';
import {
    AlertCircle,
    CalendarDays,
    Check,
    Clock,
    Search,
    Sparkles,
    UserPlus,
    X,
} from 'lucide-react';
import {
    addDays,
    formatDayHeading,
    generateDayTimeSlots,
    getDateKey,
    getDaySchedule,
    getMinutesFromMidnight,
    getTodayKey,
    pad2,
    timeToMinutes,
} from '@/components/agenda/calendarUtils';
import { toDateTimeLocalValue } from '@/components/agenda/statusStyles';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
    CEDULA_MAX_LENGTH,
    PHONE_MAX_LENGTH,
    formatCedula,
    formatPhone,
    isCompleteCedula,
    isCompletePhone,
} from '@/lib/formatters';
import { cn } from '@/lib/utils';
import type { AgendaAppointment, DoctorOption, PatientOption } from '@/types';

interface AppointmentFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    appointment?: AgendaAppointment | null;
    defaultDate: string;
    defaultScheduledAt?: string | null;
    doctors: DoctorOption[];
    patients: PatientOption[];
    existingAppointments?: AgendaAppointment[];
}

const DURATION_PRESETS = [15, 20, 30, 45, 60];

const REASON_PRESETS = [
    'Primera consulta',
    'Control mensual',
    'Seguimiento',
    'Resultados de estudios',
    'Urgencia',
];

const QUICK_HOURS = [
    '08:00',
    '08:30',
    '09:00',
    '09:30',
    '10:00',
    '10:30',
    '11:00',
    '11:30',
    '12:00',
    '14:00',
    '14:30',
    '15:00',
    '15:30',
    '16:00',
    '16:30',
    '17:00',
    '17:30',
    '18:00',
];

const ALL_HOURS = Array.from({ length: 24 }, (_, i) => pad2(i));
const ALL_MINUTES = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

function getCsrfToken(): string {
    return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';
}

function getInitials(name: string): string {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join('');
}

function parseDateTimeParts(value: string): { date: string; hour: string; minute: string } {
    const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec(value);
    if (!match) {
        return { date: getTodayKey(), hour: '09', minute: '00' };
    }
    return { date: match[1], hour: match[2], minute: match[3] };
}

function formatEndTime(hour: string, minute: string, durationMinutes: number): string {
    const total = Number(hour) * 60 + Number(minute) + durationMinutes;
    const clamped = ((total % (24 * 60)) + 24 * 60) % (24 * 60);
    return `${pad2(Math.floor(clamped / 60))}:${pad2(clamped % 60)}`;
}

export function AppointmentFormDialog({
    open,
    onOpenChange,
    appointment,
    defaultDate,
    defaultScheduledAt,
    doctors,
    patients,
    existingAppointments = [],
}: AppointmentFormDialogProps) {
    const isRescheduling = Boolean(appointment);
    const hasMultipleDoctors = doctors.length > 1;
    const todayKey = useMemo(() => getTodayKey(), []);
    const tomorrowKey = useMemo(() => addDays(todayKey, 1), [todayKey]);

    const [availablePatients, setAvailablePatients] = useState<PatientOption[]>(patients);
    const [patientSearch, setPatientSearch] = useState('');
    const [showPatientList, setShowPatientList] = useState(false);
    const [showQuickPatient, setShowQuickPatient] = useState(false);
    const [quickSaving, setQuickSaving] = useState(false);
    const [quickError, setQuickError] = useState<string | null>(null);
    const [quickPatient, setQuickPatient] = useState({
        first_name: '',
        last_name: '',
        document_id: '',
        phone: '',
    });

    const { data, setData, post, put, processing, errors, clearErrors } = useForm({
        patient_id: '',
        doctor_id: '',
        scheduled_at: '',
        duration_minutes: 30,
        reason: '',
        notes: '',
    });

    useEffect(() => {
        setAvailablePatients(patients);
    }, [patients]);

    useEffect(() => {
        if (!open) return;
        clearErrors();
        setShowQuickPatient(false);
        setShowPatientList(false);
        setPatientSearch('');
        setQuickError(null);
        setQuickPatient({ first_name: '', last_name: '', document_id: '', phone: '' });

        if (appointment) {
            setData({
                patient_id: String(appointment.patient_id),
                doctor_id: String(appointment.doctor_id),
                scheduled_at: toDateTimeLocalValue(appointment.scheduled_at),
                duration_minutes: appointment.duration_minutes,
                reason: appointment.reason ?? '',
                notes: appointment.notes ?? '',
            });
        } else {
            const defaultDoc = doctors[0];
            const defaultSlot = defaultDoc?.schedule?.slot_minutes || 30;
            setData({
                patient_id: patients.length === 1 ? String(patients[0].id) : '',
                doctor_id: defaultDoc ? String(defaultDoc.id) : '',
                scheduled_at: defaultScheduledAt || `${defaultDate}T09:00`,
                duration_minutes: defaultSlot,
                reason: '',
                notes: '',
            });
        }
    }, [open, appointment, defaultDate, defaultScheduledAt, doctors, patients]);

    const { date: selectedDate, hour: selectedHour, minute: selectedMinute } = useMemo(
        () => parseDateTimeParts(data.scheduled_at),
        [data.scheduled_at],
    );

    const selectedTime = `${selectedHour}:${selectedMinute}`;
    const endTime = formatEndTime(selectedHour, selectedMinute, data.duration_minutes || 30);

    const updateDateTime = (nextDate: string, nextHour: string, nextMinute: string) => {
        setData('scheduled_at', `${nextDate}T${nextHour}:${nextMinute}`);
    };

    const selectedPatient = useMemo(
        () => availablePatients.find((p) => String(p.id) === data.patient_id) ?? null,
        [availablePatients, data.patient_id],
    );

    const filteredPatients = useMemo(() => {
        const q = patientSearch.trim().toLowerCase();
        if (!q) return availablePatients.slice(0, 30);
        return availablePatients
            .filter(
                (p) =>
                    p.name.toLowerCase().includes(q) ||
                    (p.document_id?.toLowerCase().includes(q) ?? false),
            )
            .slice(0, 30);
    }, [availablePatients, patientSearch]);

    // Check overlap & consultation schedule against the chosen doctor + date
    const activeDoctorId = Number(data.doctor_id || doctors[0]?.id || 0);
    const activeDoctorSchedule = useMemo(
        () => doctors.find((d) => d.id === activeDoctorId)?.schedule,
        [doctors, activeDoctorId],
    );

    const activeDayConfig = useMemo(
        () => getDaySchedule(activeDoctorSchedule, selectedDate),
        [activeDoctorSchedule, selectedDate],
    );

    const scheduleViolation = useMemo(() => {
        if (!activeDoctorSchedule) return null;
        if (!activeDayConfig || !activeDayConfig.enabled) {
            return 'No hay consulta este día según el horario configurado.';
        }
        const startMin = Number(selectedHour) * 60 + Number(selectedMinute);
        const endMin = startMin + (data.duration_minutes || 30);
        if (
            startMin < timeToMinutes(activeDayConfig.start) ||
            endMin > timeToMinutes(activeDayConfig.end)
        ) {
            return `Horario de consulta disponible: ${activeDayConfig.start} a ${activeDayConfig.end}.`;
        }
        return null;
    }, [activeDoctorSchedule, activeDayConfig, selectedHour, selectedMinute, data.duration_minutes]);

    const availableQuickHours = useMemo(() => {
        if (activeDoctorSchedule && activeDayConfig) {
            return generateDayTimeSlots(
                activeDayConfig,
                activeDoctorSchedule.slot_minutes,
                data.duration_minutes || activeDoctorSchedule.slot_minutes,
            );
        }
        return QUICK_HOURS;
    }, [activeDoctorSchedule, activeDayConfig, data.duration_minutes]);

    const blockingSameDayAppointments = useMemo(() => {
        return existingAppointments.filter((appt) => {
            if (appointment && appt.id === appointment.id) return false;
            if (activeDoctorId && appt.doctor_id !== activeDoctorId) return false;
            if (appt.status === 'cancelled' || appt.status === 'no_show') return false;
            return getDateKey(appt.scheduled_at) === selectedDate;
        });
    }, [existingAppointments, appointment, activeDoctorId, selectedDate]);

    const hasSlotConflict = (startMin: number, duration: number): AgendaAppointment | null => {
        const endMin = startMin + duration;
        for (const appt of blockingSameDayAppointments) {
            const existingStart = getMinutesFromMidnight(appt.scheduled_at);
            const existingEnd = existingStart + Math.max(15, appt.duration_minutes || 30);
            if (existingStart < endMin && existingEnd > startMin) {
                return appt;
            }
        }
        return null;
    };

    const currentStartMinutes = Number(selectedHour) * 60 + Number(selectedMinute);
    const conflictingAppointment = useMemo(
        () => hasSlotConflict(currentStartMinutes, data.duration_minutes || 30),
        [blockingSameDayAppointments, currentStartMinutes, data.duration_minutes],
    );

    const handleQuickCreatePatient = async () => {
        setQuickError(null);

        if (
            !quickPatient.first_name.trim() ||
            !quickPatient.last_name.trim() ||
            !quickPatient.document_id.trim() ||
            !quickPatient.phone.trim()
        ) {
            setQuickError('Completa nombre, apellido, cédula / ID y teléfono.');
            return;
        }

        if (!isCompleteCedula(quickPatient.document_id)) {
            setQuickError('La cédula debe tener 11 dígitos (000-0000000-0).');
            return;
        }

        if (!isCompletePhone(quickPatient.phone)) {
            setQuickError('El teléfono debe tener 10 dígitos (000-000-0000).');
            return;
        }

        setQuickSaving(true);
        try {
            const response = await fetch('/patients/quick', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({
                    first_name: quickPatient.first_name.trim(),
                    last_name: quickPatient.last_name.trim(),
                    document_id: quickPatient.document_id.trim(),
                    phone: quickPatient.phone.trim(),
                }),
            });

            if (!response.ok) {
                const payload = (await response.json().catch(() => null)) as {
                    message?: string;
                    errors?: Record<string, string[]>;
                } | null;
                const firstError = payload?.errors
                    ? Object.values(payload.errors)[0]?.[0]
                    : null;
                setQuickError(firstError || payload?.message || 'No se pudo crear el paciente.');
                return;
            }

            const created = (await response.json()) as PatientOption;
            setAvailablePatients((prev) =>
                prev.some((p) => p.id === created.id) ? prev : [created, ...prev],
            );
            setData('patient_id', String(created.id));
            setQuickPatient({ first_name: '', last_name: '', document_id: '', phone: '' });
            setShowQuickPatient(false);
            setShowPatientList(false);
        } catch {
            setQuickError('Error de conexión al crear el paciente.');
        } finally {
            setQuickSaving(false);
        }
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (isRescheduling && appointment) {
            put(`/appointments/${appointment.id}/reschedule`, options);
        } else {
            post('/appointments', options);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto p-0">
                {/* Header with live slot summary */}
                <div className="border-b border-border bg-card px-6 pt-5 pb-4">
                    <DialogHeader>
                        <DialogTitle className="text-lg">
                            {isRescheduling ? 'Reprogramar cita' : 'Agendar nueva cita'}
                        </DialogTitle>
                        <DialogDescription>
                            {isRescheduling
                                ? `Ajusta fecha, horario o duración para ${appointment?.patient_name}.`
                                : 'Selecciona paciente, horario disponible y motivo en segundos.'}
                        </DialogDescription>
                    </DialogHeader>

                    {/* Live Slot Summary Banner */}
                    <div
                        className={cn(
                            'mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors',
                            scheduleViolation || conflictingAppointment
                                ? 'border-amber-300 bg-amber-50 text-amber-950'
                                : 'border-teal-200/80 bg-accent/70 text-accent-foreground',
                        )}
                    >
                        <div className="flex items-center gap-2">
                            {scheduleViolation || conflictingAppointment ? (
                                <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
                            ) : (
                                <CalendarDays className="h-4 w-4 shrink-0 text-primary" />
                            )}
                            <span className="font-medium capitalize">
                                {formatDayHeading(selectedDate)}
                            </span>
                        </div>
                        <span className="font-semibold tabular-nums">
                            {selectedTime} – {endTime} ({data.duration_minutes} min)
                        </span>
                    </div>

                    {scheduleViolation && (
                        <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-700">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            {scheduleViolation}
                        </p>
                    )}

                    {!scheduleViolation && conflictingAppointment && (
                        <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-700">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            Se solapa con la cita de {conflictingAppointment.patient_name}. Elige otro horario libre.
                        </p>
                    )}
                </div>

                <form onSubmit={handleSubmit} className="space-y-5 px-6 py-5">
                    {/* 1. Patient Searchable Selector */}
                    {!isRescheduling && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <Label htmlFor="appt_patient_search" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    1. Paciente *
                                </Label>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 px-2 text-xs text-primary hover:bg-accent hover:text-primary"
                                    onClick={() => {
                                        setQuickError(null);
                                        setShowQuickPatient((prev) => !prev);
                                    }}
                                >
                                    {showQuickPatient ? (
                                        <>
                                            <X className="h-3.5 w-3.5" />
                                            Volver a búsqueda
                                        </>
                                    ) : (
                                        <>
                                            <UserPlus className="h-3.5 w-3.5" />
                                            Nuevo paciente
                                        </>
                                    )}
                                </Button>
                            </div>

                            {showQuickPatient ? (
                                <div className="space-y-3 rounded-xl border border-teal-200 bg-accent/50 p-4">
                                    <p className="text-xs font-semibold text-foreground">
                                        Registro rápido de paciente
                                    </p>
                                    {quickError && (
                                        <p className="text-xs font-medium text-destructive">{quickError}</p>
                                    )}
                                    <div className="grid gap-2.5 sm:grid-cols-2">
                                        <div className="space-y-1">
                                            <Label htmlFor="qp_first_name" className="text-xs">
                                                Nombre *
                                            </Label>
                                            <Input
                                                id="qp_first_name"
                                                value={quickPatient.first_name}
                                                onChange={(e) =>
                                                    setQuickPatient((prev) => ({
                                                        ...prev,
                                                        first_name: e.target.value,
                                                    }))
                                                }
                                                placeholder="Ej. María"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label htmlFor="qp_last_name" className="text-xs">
                                                Apellido *
                                            </Label>
                                            <Input
                                                id="qp_last_name"
                                                value={quickPatient.last_name}
                                                onChange={(e) =>
                                                    setQuickPatient((prev) => ({
                                                        ...prev,
                                                        last_name: e.target.value,
                                                    }))
                                                }
                                                placeholder="Ej. González"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label htmlFor="qp_document_id" className="text-xs">
                                                Cédula / ID *
                                            </Label>
                                            <Input
                                                id="qp_document_id"
                                                required
                                                inputMode="numeric"
                                                maxLength={CEDULA_MAX_LENGTH}
                                                value={quickPatient.document_id}
                                                onChange={(e) =>
                                                    setQuickPatient((prev) => ({
                                                        ...prev,
                                                        document_id: formatCedula(e.target.value),
                                                    }))
                                                }
                                                placeholder="001-1234567-8"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label htmlFor="qp_phone" className="text-xs">
                                                Teléfono *
                                            </Label>
                                            <Input
                                                id="qp_phone"
                                                required
                                                type="tel"
                                                inputMode="numeric"
                                                maxLength={PHONE_MAX_LENGTH}
                                                value={quickPatient.phone}
                                                onChange={(e) =>
                                                    setQuickPatient((prev) => ({
                                                        ...prev,
                                                        phone: formatPhone(e.target.value),
                                                    }))
                                                }
                                                placeholder="809-555-0199"
                                            />
                                        </div>
                                    </div>
                                    <div className="flex justify-end">
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={quickSaving}
                                            onClick={handleQuickCreatePatient}
                                        >
                                            <UserPlus className="h-3.5 w-3.5" />
                                            {quickSaving ? 'Creando...' : 'Crear y seleccionar'}
                                        </Button>
                                    </div>
                                </div>
                            ) : selectedPatient && !showPatientList ? (
                                <div className="flex items-center justify-between gap-3 rounded-xl border border-teal-200 bg-accent/50 px-3.5 py-2.5">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                                            {getInitials(selectedPatient.name)}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-semibold text-foreground">
                                                {selectedPatient.name}
                                            </p>
                                            <p className="truncate text-xs text-muted-foreground tabular-nums">
                                                {selectedPatient.document_id || 'Sin documento'}
                                            </p>
                                        </div>
                                    </div>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-7 shrink-0 text-xs"
                                        onClick={() => {
                                            setShowPatientList(true);
                                            setPatientSearch('');
                                        }}
                                    >
                                        Cambiar
                                    </Button>
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    <div className="relative">
                                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                        <Input
                                            id="appt_patient_search"
                                            value={patientSearch}
                                            onChange={(e) => setPatientSearch(e.target.value)}
                                            placeholder="Buscar paciente por nombre o cédula..."
                                            className="pl-9"
                                            autoFocus={open && !selectedPatient}
                                        />
                                    </div>
                                    <div className="max-h-44 overflow-y-auto rounded-xl border border-border bg-card divide-y divide-border/70">
                                        {filteredPatients.length === 0 ? (
                                            <div className="flex flex-col items-center gap-2 py-5 text-center">
                                                <p className="text-xs text-muted-foreground">
                                                    No se encontró ningún paciente con "{patientSearch}".
                                                </p>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    className="h-7 text-xs"
                                                    onClick={() => setShowQuickPatient(true)}
                                                >
                                                    <UserPlus className="h-3.5 w-3.5" />
                                                    Registrar nuevo paciente
                                                </Button>
                                            </div>
                                        ) : (
                                            filteredPatients.map((p) => {
                                                const isChosen = String(p.id) === data.patient_id;
                                                return (
                                                    <button
                                                        key={p.id}
                                                        type="button"
                                                        onClick={() => {
                                                            setData('patient_id', String(p.id));
                                                            setShowPatientList(false);
                                                            setPatientSearch('');
                                                        }}
                                                        className={cn(
                                                            'flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-secondary/70 cursor-pointer',
                                                            isChosen && 'bg-accent/70',
                                                        )}
                                                    >
                                                        <div className="flex min-w-0 items-center gap-2.5">
                                                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-semibold text-foreground">
                                                                {getInitials(p.name)}
                                                            </span>
                                                            <div className="min-w-0">
                                                                <p className="truncate text-sm font-medium text-foreground">
                                                                    {p.name}
                                                                </p>
                                                                {p.document_id && (
                                                                    <p className="text-[11px] text-muted-foreground tabular-nums">
                                                                        {p.document_id}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>
                                                        {isChosen && (
                                                            <Check className="h-4 w-4 shrink-0 text-primary" />
                                                        )}
                                                    </button>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                            )}

                            {errors.patient_id && (
                                <p className="text-xs font-medium text-destructive">{errors.patient_id}</p>
                            )}
                        </div>
                    )}

                    {/* Doctor selector (only when multiple doctors exist) */}
                    {hasMultipleDoctors && (
                        <div className="space-y-1.5">
                            <Label htmlFor="appt_doctor" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                Médico *
                            </Label>
                            <Select
                                value={data.doctor_id || ''}
                                onValueChange={(value) => setData('doctor_id', value)}
                            >
                                <SelectTrigger id="appt_doctor">
                                    <SelectValue placeholder="Selecciona un médico..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {doctors.map((d) => (
                                        <SelectItem key={d.id} value={String(d.id)}>
                                            {d.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {errors.doctor_id && (
                                <p className="text-xs font-medium text-destructive">{errors.doctor_id}</p>
                            )}
                        </div>
                    )}

                    {/* 2. Date, Duration & Visual Time Slot Picker */}
                    <div className="space-y-3">
                        <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            {isRescheduling ? '1. Fecha, hora y duración *' : '2. Fecha, hora y duración *'}
                        </Label>

                        {/* Date + Quick Day Pills */}
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="min-w-[180px] flex-1">
                                <DatePicker
                                    id="appt_date"
                                    value={selectedDate}
                                    clearable={false}
                                    onChange={(nextDate) =>
                                        nextDate && updateDateTime(nextDate, selectedHour, selectedMinute)
                                    }
                                />
                            </div>
                            <Button
                                type="button"
                                size="sm"
                                variant={selectedDate === todayKey ? 'default' : 'outline'}
                                className="h-9 text-xs"
                                onClick={() => updateDateTime(todayKey, selectedHour, selectedMinute)}
                            >
                                Hoy
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={selectedDate === tomorrowKey ? 'default' : 'outline'}
                                className="h-9 text-xs"
                                onClick={() => updateDateTime(tomorrowKey, selectedHour, selectedMinute)}
                            >
                                Mañana
                            </Button>
                        </div>

                        {/* Duration Pills + Custom */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                                <Clock className="h-3.5 w-3.5" />
                                Duración
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                                {DURATION_PRESETS.map((mins) => {
                                    const active = data.duration_minutes === mins;
                                    return (
                                        <button
                                            key={mins}
                                            type="button"
                                            onClick={() => setData('duration_minutes', mins)}
                                            className={cn(
                                                'rounded-md border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors cursor-pointer',
                                                active
                                                    ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                                                    : 'border-border bg-card text-foreground hover:bg-secondary',
                                            )}
                                        >
                                            {mins} min
                                        </button>
                                    );
                                })}
                                <Input
                                    id="appt_duration"
                                    type="number"
                                    min={5}
                                    max={240}
                                    step={5}
                                    aria-label="Duración personalizada en minutos"
                                    value={data.duration_minutes}
                                    onChange={(e) =>
                                        setData('duration_minutes', Number(e.target.value) || 30)
                                    }
                                    className="h-7 w-16 px-2 text-center text-xs tabular-nums"
                                />
                            </div>
                        </div>

                        {/* Quick Available Time Slots Grid */}
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-medium text-muted-foreground">
                                    Horarios rápidos
                                </span>
                                <div className="flex items-center gap-1">
                                    <Select
                                        value={selectedHour}
                                        onValueChange={(h) => updateDateTime(selectedDate, h, selectedMinute)}
                                    >
                                        <SelectTrigger
                                            aria-label="Hora exacta"
                                            className="h-7 w-[60px] px-2 text-xs tabular-nums"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {ALL_HOURS.map((h) => (
                                                <SelectItem key={h} value={h} className="text-xs tabular-nums">
                                                    {h}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <span className="text-xs font-semibold text-muted-foreground">:</span>
                                    <Select
                                        value={selectedMinute}
                                        onValueChange={(m) => updateDateTime(selectedDate, selectedHour, m)}
                                    >
                                        <SelectTrigger
                                            aria-label="Minutos exactos"
                                            className="h-7 w-[60px] px-2 text-xs tabular-nums"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {ALL_MINUTES.map((m) => (
                                                <SelectItem key={m} value={m} className="text-xs tabular-nums">
                                                    {m}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            {availableQuickHours.length === 0 ? (
                                <div className="rounded-lg border border-dashed border-border bg-muted/35 px-3 py-4 text-center text-xs text-muted-foreground">
                                    Sin horarios de consulta disponibles para este día. Selecciona otra fecha.
                                </div>
                            ) : (
                                <div className="grid grid-cols-6 gap-1.5">
                                    {availableQuickHours.map((slot) => {
                                        const [h, m] = slot.split(':');
                                        const slotMin = Number(h) * 60 + Number(m);
                                        const busy = Boolean(hasSlotConflict(slotMin, data.duration_minutes || 30));
                                        const isSelected = selectedTime === slot;

                                        return (
                                            <button
                                                key={slot}
                                                type="button"
                                                onClick={() => updateDateTime(selectedDate, h, m)}
                                                title={busy ? 'Horario ocupado' : `Seleccionar ${slot}`}
                                                className={cn(
                                                    'rounded-md border py-1.5 text-xs font-medium tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                                    isSelected
                                                        ? busy
                                                            ? 'border-amber-500 bg-amber-500 text-white'
                                                            : 'border-primary bg-primary text-primary-foreground shadow-xs'
                                                        : busy
                                                          ? 'border-border/60 bg-muted/60 text-muted-foreground/60 line-through hover:bg-muted'
                                                          : 'border-border bg-card text-foreground hover:border-primary/50 hover:bg-accent/60',
                                                )}
                                            >
                                                {slot}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {(errors.scheduled_at || errors.duration_minutes) && (
                            <p className="text-xs font-medium text-destructive">
                                {errors.scheduled_at || errors.duration_minutes}
                            </p>
                        )}
                    </div>

                    {/* 3. Reason + Quick Clinical Presets */}
                    <div className="space-y-2">
                        <Label htmlFor="appt_reason" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            {isRescheduling ? '2. Motivo y notas' : '3. Motivo y notas'}
                        </Label>

                        <div className="flex flex-wrap gap-1.5">
                            {REASON_PRESETS.map((preset) => {
                                const isActive = data.reason === preset;
                                return (
                                    <button
                                        key={preset}
                                        type="button"
                                        onClick={() => setData('reason', preset)}
                                        className={cn(
                                            'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer',
                                            isActive
                                                ? 'border-primary bg-accent text-accent-foreground'
                                                : 'border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground',
                                        )}
                                    >
                                        <Sparkles className="h-2.5 w-2.5 text-primary/70" />
                                        {preset}
                                    </button>
                                );
                            })}
                        </div>

                        <Input
                            id="appt_reason"
                            value={data.reason}
                            onChange={(e) => setData('reason', e.target.value)}
                            placeholder="Ej. Control mensual, primera consulta..."
                        />

                        <Textarea
                            id="appt_notes"
                            rows={2}
                            value={data.notes}
                            onChange={(e) => setData('notes', e.target.value)}
                            placeholder="Notas administrativas opcionales (ej. traer estudios previos, confirmar por WhatsApp)..."
                            className="resize-none text-sm"
                        />
                    </div>

                    <DialogFooter className="border-t border-border pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={processing}
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            disabled={processing || !data.patient_id || Boolean(scheduleViolation)}
                        >
                            {processing
                                ? 'Guardando...'
                                : isRescheduling
                                  ? 'Guardar nuevo horario'
                                  : 'Confirmar cita'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
