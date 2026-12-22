import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useForm } from '@inertiajs/react';
import {
    AlertCircle,
    CalendarDays,
    Check,
    ChevronDown,
    Plus,
    Search,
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
import { SearchableSelect } from '@/components/ui/searchable-select';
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
import {
    centsToInputValue,
    formatMoney,
    getCurrencySymbol,
    parseMoneyInputToCents,
} from '@/lib/currency';
import {
    getServiceCoverageCents,
    quickCreateInsurer,
    resolvePatientInsurerId,
} from '@/lib/insurers';
import { cn } from '@/lib/utils';
import type {
    AgendaAppointment,
    DoctorOption,
    InsurerItem,
    MedicalServiceItem,
    PatientOption,
} from '@/types';

interface AppointmentFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    appointment?: AgendaAppointment | null;
    defaultDate: string;
    defaultScheduledAt?: string | null;
    doctors: DoctorOption[];
    patients: PatientOption[];
    services?: MedicalServiceItem[];
    insurers?: InsurerItem[];
    defaultCurrency?: string;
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
    services = [],
    insurers = [],
    defaultCurrency = 'DOP',
    existingAppointments = [],
}: AppointmentFormDialogProps) {
    const isRescheduling = Boolean(appointment);
    const hasMultipleDoctors = doctors.length > 1;
    const todayKey = useMemo(() => getTodayKey(), []);
    const tomorrowKey = useMemo(() => addDays(todayKey, 1), [todayKey]);

    const [availablePatients, setAvailablePatients] = useState<PatientOption[]>(patients);
    const [availableInsurers, setAvailableInsurers] = useState<InsurerItem[]>(insurers);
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

    const [feeInput, setFeeInput] = useState('');
    const [discountInput, setDiscountInput] = useState('');
    const [insuranceInput, setInsuranceInput] = useState('');

    const [showExactTime, setShowExactTime] = useState(false);
    const [showCustomDuration, setShowCustomDuration] = useState(false);
    const [showNotes, setShowNotes] = useState(false);
    const [showPricing, setShowPricing] = useState(false);

    const { data, setData, post, put, transform, processing, errors, clearErrors } = useForm({
        patient_id: '',
        doctor_id: '',
        scheduled_at: '',
        duration_minutes: 30,
        reason: '',
        medical_service_id: '',
        fee_cents: null as number | null,
        discount_cents: 0,
        insurance_coverage_cents: 0,
        insurer_id: '',
        currency: defaultCurrency,
        notes: '',
    });

    useEffect(() => {
        setAvailablePatients(patients);
    }, [patients]);

    useEffect(() => {
        setAvailableInsurers(insurers);
    }, [insurers]);

    useEffect(() => {
        if (!open) return;
        clearErrors();
        setShowQuickPatient(false);
        setShowPatientList(false);
        setPatientSearch('');
        setQuickError(null);
        setQuickPatient({ first_name: '', last_name: '', document_id: '', phone: '' });

        if (appointment) {
            const matchedPatient = patients.find((p) => p.id === appointment.patient_id);
            const resolvedInsurerId = resolvePatientInsurerId(
                insurers,
                appointment.insurer_id ?? matchedPatient?.insurer_id,
                matchedPatient?.insurance_provider,
            );
            setFeeInput(centsToInputValue(appointment.fee_cents));
            setDiscountInput(appointment.discount_cents ? centsToInputValue(appointment.discount_cents) : '');
            setInsuranceInput(
                appointment.insurance_coverage_cents
                    ? centsToInputValue(appointment.insurance_coverage_cents)
                    : '',
            );
            setShowExactTime(false);
            setShowCustomDuration(!DURATION_PRESETS.includes(appointment.duration_minutes));
            setShowNotes(Boolean(appointment.notes?.trim()));
            setShowPricing(
                Boolean(
                    appointment.medical_service_id ||
                        appointment.fee_cents !== null ||
                        appointment.discount_cents ||
                        appointment.insurance_coverage_cents,
                ),
            );
            setData({
                patient_id: String(appointment.patient_id),
                doctor_id: String(appointment.doctor_id),
                scheduled_at: toDateTimeLocalValue(appointment.scheduled_at),
                duration_minutes: appointment.duration_minutes,
                reason: appointment.reason ?? '',
                medical_service_id: appointment.medical_service_id ? String(appointment.medical_service_id) : '',
                fee_cents: appointment.fee_cents ?? null,
                discount_cents: appointment.discount_cents ?? 0,
                insurance_coverage_cents: appointment.insurance_coverage_cents ?? 0,
                insurer_id: resolvedInsurerId,
                currency: appointment.currency || defaultCurrency,
                notes: appointment.notes ?? '',
            });
        } else {
            const defaultDoc = doctors[0];
            const defaultSlot = defaultDoc?.schedule?.slot_minutes || 30;
            const singlePatient = patients.length === 1 ? patients[0] : null;
            const resolvedInsurerId = singlePatient
                ? resolvePatientInsurerId(
                      insurers,
                      singlePatient.insurer_id,
                      singlePatient.insurance_provider,
                  )
                : '';
            setFeeInput('');
            setDiscountInput('');
            setInsuranceInput('');
            setShowExactTime(false);
            setShowCustomDuration(!DURATION_PRESETS.includes(defaultSlot));
            setShowNotes(false);
            setShowPricing(false);
            setData({
                patient_id: singlePatient ? String(singlePatient.id) : '',
                doctor_id: defaultDoc ? String(defaultDoc.id) : '',
                scheduled_at: defaultScheduledAt || `${defaultDate}T09:00`,
                duration_minutes: defaultSlot,
                reason: '',
                medical_service_id: '',
                fee_cents: null,
                discount_cents: 0,
                insurance_coverage_cents: 0,
                insurer_id: resolvedInsurerId,
                currency: defaultCurrency,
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

    const [remoteDaySlots, setRemoteDaySlots] = useState<AgendaAppointment[] | null>(null);
    const [remotePatients, setRemotePatients] = useState<PatientOption[] | null>(null);

    const activeDoctorId = Number(data.doctor_id || doctors[0]?.id || 0);

    // Fetch live day slots for cross-day conflict accuracy
    useEffect(() => {
        if (!open || !selectedDate || !activeDoctorId) {
            setRemoteDaySlots(null);
            return;
        }
        const controller = new AbortController();
        fetch(`/agenda/day-slots?date=${encodeURIComponent(selectedDate)}&doctor_id=${activeDoctorId}`, {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then((r) => (r.ok ? r.json() : null))
            .then((payload: { slots?: AgendaAppointment[] } | null) => {
                if (payload?.slots) setRemoteDaySlots(payload.slots);
            })
            .catch(() => {});
        return () => controller.abort();
    }, [open, selectedDate, activeDoctorId]);

    // Async patient search so clinics with >250 patients can book anyone
    useEffect(() => {
        if (!open || !patientSearch.trim()) {
            setRemotePatients(null);
            return;
        }
        const controller = new AbortController();
        const timer = window.setTimeout(() => {
            fetch(`/patients/search?q=${encodeURIComponent(patientSearch.trim())}&limit=30`, {
                headers: { Accept: 'application/json' },
                signal: controller.signal,
            })
                .then((r) => (r.ok ? r.json() : null))
                .then((payload: { patients?: PatientOption[] } | null) => {
                    if (payload?.patients) {
                        setRemotePatients(payload.patients);
                    }
                })
                .catch(() => {});
        }, 200);
        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [open, patientSearch]);

    const selectedPatient = useMemo(
        () =>
            availablePatients.find((p) => String(p.id) === data.patient_id) ??
            remotePatients?.find((p) => String(p.id) === data.patient_id) ??
            null,
        [availablePatients, remotePatients, data.patient_id],
    );

    const filteredPatients = useMemo(() => {
        if (remotePatients) return remotePatients;
        const q = patientSearch.trim().toLowerCase();
        if (!q) return availablePatients.slice(0, 30);
        return availablePatients
            .filter(
                (p) =>
                    p.name.toLowerCase().includes(q) ||
                    (p.document_id?.toLowerCase().includes(q) ?? false),
            )
            .slice(0, 30);
    }, [availablePatients, remotePatients, patientSearch]);

    // Check overlap & consultation schedule against the chosen doctor + date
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
        const blocked = activeDoctorSchedule.blocked_dates?.find((b) => b.date === selectedDate);
        if (blocked) {
            return blocked.reason
                ? `Fecha bloqueada (${blocked.reason}). Selecciona otro día.`
                : 'La fecha seleccionada está bloqueada en el horario de consulta.';
        }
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
        if (activeDayConfig.break_start && activeDayConfig.break_end) {
            const bStart = timeToMinutes(activeDayConfig.break_start);
            const bEnd = timeToMinutes(activeDayConfig.break_end);
            if (startMin < bEnd && endMin > bStart) {
                return `El horario coincide con el receso (${activeDayConfig.break_start} a ${activeDayConfig.break_end}).`;
            }
        }
        return null;
    }, [activeDoctorSchedule, activeDayConfig, selectedDate, selectedHour, selectedMinute, data.duration_minutes]);

    const availableQuickHours = useMemo(() => {
        if (activeDoctorSchedule && activeDayConfig) {
            const base = generateDayTimeSlots(
                activeDayConfig,
                activeDoctorSchedule.slot_minutes,
                data.duration_minutes || activeDoctorSchedule.slot_minutes,
            );
            if (activeDayConfig.break_start && activeDayConfig.break_end) {
                const bStart = timeToMinutes(activeDayConfig.break_start);
                const bEnd = timeToMinutes(activeDayConfig.break_end);
                const dur = data.duration_minutes || activeDoctorSchedule.slot_minutes;
                return base.filter((slot) => {
                    const s = timeToMinutes(slot);
                    return !(s < bEnd && s + dur > bStart);
                });
            }
            return base;
        }
        return QUICK_HOURS;
    }, [activeDoctorSchedule, activeDayConfig, data.duration_minutes]);

    const blockingSameDayAppointments = useMemo(() => {
        const source = remoteDaySlots ?? existingAppointments;
        return source.filter((appt) => {
            if (appointment && appt.id === appointment.id) return false;
            if (activeDoctorId && appt.doctor_id !== activeDoctorId) return false;
            if (appt.status === 'cancelled' || appt.status === 'no_show') return false;
            return getDateKey(appt.scheduled_at) === selectedDate;
        });
    }, [remoteDaySlots, existingAppointments, appointment, activeDoctorId, selectedDate]);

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

    const selectedService = useMemo(
        () => services.find((s) => String(s.id) === data.medical_service_id) ?? null,
        [services, data.medical_service_id],
    );

    const serviceOptions = useMemo(
        () =>
            services.map((svc) => {
                const cov = getServiceCoverageCents(svc, data.insurer_id);
                return {
                    value: String(svc.id),
                    label: svc.name,
                    description:
                        cov !== null
                            ? `Cubre ARS: ${formatMoney(cov, svc.currency)}`
                            : svc.code || undefined,
                    meta: formatMoney(svc.default_price_cents, svc.currency),
                    keywords: svc.code || '',
                };
            }),
        [services, data.insurer_id],
    );

    const insurerOptions = useMemo(
        () =>
            availableInsurers
                .filter((ins) => ins.is_active !== false)
                .map((ins) => {
                    const cov = getServiceCoverageCents(selectedService, ins.id);
                    return {
                        value: String(ins.id),
                        label: ins.name,
                        description: ins.code || undefined,
                        meta:
                            cov !== null
                                ? `Cubre ${formatMoney(cov, selectedService?.currency || data.currency)}`
                                : undefined,
                        keywords: ins.code || '',
                    };
                }),
        [availableInsurers, selectedService, data.currency],
    );

    const handleServiceChange = (serviceId: string) => {
        if (!serviceId) {
            setData('medical_service_id', '');
            return;
        }
        const selected = services.find((s) => String(s.id) === serviceId);
        if (!selected) return;

        setFeeInput(centsToInputValue(selected.default_price_cents));
        const cov = getServiceCoverageCents(selected, data.insurer_id);
        if (cov !== null) {
            setInsuranceInput(centsToInputValue(cov));
        }
        setData((prev) => ({
            ...prev,
            medical_service_id: String(selected.id),
            reason: prev.reason || selected.name,
            duration_minutes: selected.default_duration_minutes || prev.duration_minutes,
            fee_cents: selected.default_price_cents,
            currency: selected.currency || prev.currency,
        }));
    };

    const handleInsurerChange = (insurerId: string) => {
        setData('insurer_id', insurerId);
        if (!insurerId) {
            setInsuranceInput('');
            return;
        }
        const cov = getServiceCoverageCents(selectedService, insurerId);
        if (cov !== null) {
            setInsuranceInput(centsToInputValue(cov));
        }
    };

    const handleQuickCreateInsurer = async (name: string): Promise<string | null> => {
        const created = await quickCreateInsurer(name);
        setAvailableInsurers((prev) =>
            prev.some((i) => i.id === created.id) ? prev : [...prev, created],
        );
        return String(created.id);
    };

    const computedFeeCents = feeInput.trim() === '' ? null : parseMoneyInputToCents(feeInput);
    const computedDiscountCents = parseMoneyInputToCents(discountInput);
    const computedInsuranceCents = parseMoneyInputToCents(insuranceInput);
    const computedNetDueCents =
        computedFeeCents !== null
            ? Math.max(0, computedFeeCents - computedDiscountCents - computedInsuranceCents)
            : null;

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        transform((formData) => ({
            ...formData,
            medical_service_id: formData.medical_service_id ? Number(formData.medical_service_id) : null,
            insurer_id: formData.insurer_id ? Number(formData.insurer_id) : null,
            fee_cents: feeInput.trim() === '' ? null : parseMoneyInputToCents(feeInput),
            discount_cents: parseMoneyInputToCents(discountInput),
            insurance_coverage_cents: parseMoneyInputToCents(insuranceInput),
        }));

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
            <DialogContent
                className="flex max-h-[92vh] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl"
                onOpenAutoFocus={(e) => {
                    if (selectedPatient) {
                        e.preventDefault();
                    }
                }}
            >
                {/* Header */}
                <DialogHeader className="shrink-0 border-b border-border/70 bg-card px-6 py-4 text-left">
                    <DialogTitle className="text-lg font-semibold">
                        {isRescheduling ? 'Reprogramar cita' : 'Agendar nueva cita'}
                    </DialogTitle>
                    <DialogDescription className="text-xs">
                        {isRescheduling
                            ? `Elige un nuevo horario o ajusta los detalles para ${appointment?.patient_name}.`
                            : 'Completa los datos del paciente a la izquierda y elige el horario a la derecha.'}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
                    {/* 2-Column Spacious Body */}
                    <div className="grid min-h-0 flex-1 overflow-y-auto divide-y divide-border/70 md:grid-cols-[1.08fr_1fr] md:divide-x md:divide-y-0">
                        {/* LEFT COLUMN: Patient, Doctor, Reason, Notes, Pricing */}
                        <div className="space-y-5 p-6">
                            {/* Patient */}
                            {!isRescheduling ? (
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <Label
                                            htmlFor="appt_patient_search"
                                            className="text-xs font-medium text-foreground"
                                        >
                                            Paciente <span className="text-destructive">*</span>
                                        </Label>
                                        <button
                                            type="button"
                                            className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary transition-colors hover:underline"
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
                                        </button>
                                    </div>

                                    {showQuickPatient ? (
                                        <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
                                            <p className="text-xs font-semibold text-foreground">
                                                Registro rápido de paciente
                                            </p>
                                            {quickError && (
                                                <p className="text-xs font-medium text-destructive">
                                                    {quickError}
                                                </p>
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
                                        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/25 px-3.5 py-2.5">
                                            <div className="flex min-w-0 items-center gap-3">
                                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                                                    {getInitials(selectedPatient.name)}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="truncate text-sm font-medium text-foreground">
                                                        {selectedPatient.name}
                                                    </p>
                                                    <p className="truncate text-xs text-muted-foreground tabular-nums">
                                                        {selectedPatient.document_id || 'Sin documento'}
                                                    </p>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                className="shrink-0 cursor-pointer text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                                                onClick={() => {
                                                    setShowPatientList(true);
                                                    setPatientSearch('');
                                                }}
                                            >
                                                Cambiar
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="space-y-2">
                                            <div className="relative">
                                                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                                <Input
                                                    id="appt_patient_search"
                                                    value={patientSearch}
                                                    onChange={(e) => setPatientSearch(e.target.value)}
                                                    placeholder="Buscar por nombre o cédula..."
                                                    className="pl-9"
                                                    autoFocus={open && !selectedPatient}
                                                />
                                            </div>
                                            <div className="max-h-44 divide-y divide-border/60 overflow-y-auto rounded-xl border border-border bg-card">
                                                {filteredPatients.length === 0 ? (
                                                    <div className="flex flex-col items-center gap-2 py-5 text-center">
                                                        <p className="text-xs text-muted-foreground">
                                                            Sin resultados para "{patientSearch}".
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
                                                                    const resolvedIns =
                                                                        resolvePatientInsurerId(
                                                                            availableInsurers,
                                                                            p.insurer_id,
                                                                            p.insurance_provider,
                                                                        );
                                                                    setData((prev) => ({
                                                                        ...prev,
                                                                        patient_id: String(p.id),
                                                                        insurer_id: resolvedIns,
                                                                    }));
                                                                    if (resolvedIns && selectedService) {
                                                                        const cov = getServiceCoverageCents(
                                                                            selectedService,
                                                                            resolvedIns,
                                                                        );
                                                                        if (cov !== null) {
                                                                            setInsuranceInput(
                                                                                centsToInputValue(cov),
                                                                            );
                                                                        }
                                                                    }
                                                                    setShowPatientList(false);
                                                                    setPatientSearch('');
                                                                }}
                                                                className={cn(
                                                                    'flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-secondary/70',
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
                                        <p className="text-xs font-medium text-destructive">
                                            {errors.patient_id}
                                        </p>
                                    )}
                                </div>
                            ) : (
                                appointment && (
                                    <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/25 px-3.5 py-2.5">
                                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                                            {getInitials(appointment.patient_name)}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-medium text-foreground">
                                                {appointment.patient_name}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                Paciente asignado
                                            </p>
                                        </div>
                                    </div>
                                )
                            )}

                            {/* Doctor selector (only when multiple doctors exist) */}
                            {hasMultipleDoctors && (
                                <div className="space-y-1.5">
                                    <Label htmlFor="appt_doctor" className="text-xs font-medium text-foreground">
                                        Médico <span className="text-destructive">*</span>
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
                                        <p className="text-xs font-medium text-destructive">
                                            {errors.doctor_id}
                                        </p>
                                    )}
                                </div>
                            )}

                            {/* Reason */}
                            <div className="space-y-2">
                                <Label htmlFor="appt_reason" className="text-xs font-medium text-foreground">
                                    Motivo
                                </Label>

                                <Input
                                    id="appt_reason"
                                    value={data.reason}
                                    onChange={(e) => setData('reason', e.target.value)}
                                    placeholder="Ej. Control mensual, primera consulta..."
                                />

                                <div className="flex flex-wrap gap-1.5">
                                    {REASON_PRESETS.map((preset) => {
                                        const isActive = data.reason === preset;
                                        return (
                                            <button
                                                key={preset}
                                                type="button"
                                                onClick={() => setData('reason', preset)}
                                                className={cn(
                                                    'cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors',
                                                    isActive
                                                        ? 'bg-accent text-accent-foreground ring-1 ring-primary/40'
                                                        : 'bg-muted/70 text-muted-foreground hover:bg-secondary hover:text-foreground',
                                                )}
                                            >
                                                {preset}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Progressive Notes & Pricing */}
                            <div className="space-y-3 pt-1">
                                {showNotes || data.notes ? (
                                    <div className="space-y-1.5">
                                        <Label
                                            htmlFor="appt_notes"
                                            className="text-xs font-medium text-foreground"
                                        >
                                            Notas administrativas
                                        </Label>
                                        <Textarea
                                            id="appt_notes"
                                            rows={2}
                                            value={data.notes}
                                            onChange={(e) => setData('notes', e.target.value)}
                                            placeholder="Ej. traer estudios previos, confirmar por WhatsApp..."
                                            className="resize-none text-sm"
                                        />
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => setShowNotes(true)}
                                        className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
                                    >
                                        <Plus className="h-3.5 w-3.5" />
                                        Agregar notas
                                    </button>
                                )}

                                <div className="border-t border-border/60 pt-3">
                                    <button
                                        type="button"
                                        onClick={() => setShowPricing((prev) => !prev)}
                                        aria-expanded={showPricing}
                                        className="flex w-full cursor-pointer items-center justify-between gap-2 text-left text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                                    >
                                        <span>
                                            Tarifa y monto{' '}
                                            <span className="font-normal text-muted-foreground/75">
                                                (opcional)
                                            </span>
                                        </span>
                                        <div className="flex items-center gap-1.5">
                                            {computedNetDueCents !== null && (
                                                <span className="font-semibold tabular-nums text-primary">
                                                    {formatMoney(computedNetDueCents, data.currency)}
                                                </span>
                                            )}
                                            <ChevronDown
                                                className={cn(
                                                    'h-4 w-4 transition-transform',
                                                    showPricing && 'rotate-180',
                                                )}
                                            />
                                        </div>
                                    </button>

                                    {showPricing && (
                                        <div className="mt-3 space-y-3">
                                            <div className="grid gap-2.5 sm:grid-cols-2">
                                                {services.length > 0 && (
                                                    <div className="space-y-1">
                                                        <Label htmlFor="appt_service" className="text-xs">
                                                            Procedimiento
                                                        </Label>
                                                        <SearchableSelect
                                                            id="appt_service"
                                                            value={data.medical_service_id}
                                                            onValueChange={handleServiceChange}
                                                            options={serviceOptions}
                                                            placeholder="Buscar..."
                                                            searchPlaceholder="Nombre o código..."
                                                            clearLabel="Monto personalizado"
                                                        />
                                                    </div>
                                                )}

                                                <div
                                                    className={cn(
                                                        'space-y-1',
                                                        services.length === 0 && 'sm:col-span-2',
                                                    )}
                                                >
                                                    <Label htmlFor="appt_insurer" className="text-xs">
                                                        Aseguradora / ARS
                                                    </Label>
                                                    <SearchableSelect
                                                        id="appt_insurer"
                                                        value={data.insurer_id}
                                                        onValueChange={handleInsurerChange}
                                                        options={insurerOptions}
                                                        placeholder="Privado"
                                                        searchPlaceholder="Buscar o crear ARS..."
                                                        clearLabel="Privado (sin seguro)"
                                                        quickCreateLabel="Crear aseguradora"
                                                        onQuickCreate={handleQuickCreateInsurer}
                                                    />
                                                </div>
                                            </div>

                                            <div className="grid gap-2.5 grid-cols-3">
                                                <div className="space-y-1">
                                                    <Label htmlFor="appt_fee" className="text-xs">
                                                        Monto ({getCurrencySymbol(data.currency)})
                                                    </Label>
                                                    <Input
                                                        id="appt_fee"
                                                        type="number"
                                                        inputMode="decimal"
                                                        min="0"
                                                        step="0.01"
                                                        value={feeInput}
                                                        onChange={(e) => setFeeInput(e.target.value)}
                                                        placeholder="0.00"
                                                        className="h-9 text-sm tabular-nums"
                                                    />
                                                </div>
                                                <div className="space-y-1">
                                                    <Label htmlFor="appt_discount" className="text-xs">
                                                        Descuento
                                                    </Label>
                                                    <Input
                                                        id="appt_discount"
                                                        type="number"
                                                        inputMode="decimal"
                                                        min="0"
                                                        step="0.01"
                                                        value={discountInput}
                                                        onChange={(e) => setDiscountInput(e.target.value)}
                                                        placeholder="0.00"
                                                        className="h-9 text-sm tabular-nums"
                                                    />
                                                </div>
                                                <div className="space-y-1">
                                                    <Label htmlFor="appt_insurance" className="text-xs">
                                                        Cobertura
                                                    </Label>
                                                    <Input
                                                        id="appt_insurance"
                                                        type="number"
                                                        inputMode="decimal"
                                                        min="0"
                                                        step="0.01"
                                                        value={insuranceInput}
                                                        onChange={(e) => setInsuranceInput(e.target.value)}
                                                        placeholder="0.00"
                                                        className="h-9 text-sm tabular-nums"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* RIGHT COLUMN: Date, Duration & Time Slots */}
                        <div className="space-y-5 bg-muted/15 p-6">
                            {/* Date */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <Label htmlFor="appt_date" className="text-xs font-medium text-foreground">
                                        Fecha <span className="text-destructive">*</span>
                                    </Label>
                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                updateDateTime(todayKey, selectedHour, selectedMinute)
                                            }
                                            className={cn(
                                                'cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors',
                                                selectedDate === todayKey
                                                    ? 'bg-primary text-primary-foreground'
                                                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                                            )}
                                        >
                                            Hoy
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                updateDateTime(tomorrowKey, selectedHour, selectedMinute)
                                            }
                                            className={cn(
                                                'cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors',
                                                selectedDate === tomorrowKey
                                                    ? 'bg-primary text-primary-foreground'
                                                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                                            )}
                                        >
                                            Mañana
                                        </button>
                                    </div>
                                </div>
                                <DatePicker
                                    id="appt_date"
                                    value={selectedDate}
                                    clearable={false}
                                    onChange={(nextDate) =>
                                        nextDate && updateDateTime(nextDate, selectedHour, selectedMinute)
                                    }
                                />
                            </div>

                            {/* Duration */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <Label
                                        htmlFor="appt_duration"
                                        className="text-xs font-medium text-foreground"
                                    >
                                        Duración
                                    </Label>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (showCustomDuration) {
                                                setShowCustomDuration(false);
                                                if (!DURATION_PRESETS.includes(data.duration_minutes)) {
                                                    setData('duration_minutes', 30);
                                                }
                                            } else {
                                                setShowCustomDuration(true);
                                            }
                                        }}
                                        className="cursor-pointer text-[11px] font-medium text-primary hover:underline"
                                    >
                                        {showCustomDuration ? 'Usar opciones' : 'Personalizar'}
                                    </button>
                                </div>

                                {showCustomDuration ? (
                                    <div className="flex items-center gap-2">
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
                                            className="h-9 w-24 text-sm tabular-nums"
                                        />
                                        <span className="text-xs text-muted-foreground">minutos</span>
                                    </div>
                                ) : (
                                    <div
                                        role="group"
                                        aria-label="Duración de la cita"
                                        className="grid grid-cols-5 gap-1 rounded-lg bg-muted/70 p-1"
                                    >
                                        {DURATION_PRESETS.map((mins) => {
                                            const active = data.duration_minutes === mins;
                                            return (
                                                <button
                                                    key={mins}
                                                    type="button"
                                                    onClick={() => setData('duration_minutes', mins)}
                                                    className={cn(
                                                        'cursor-pointer rounded-md py-1.5 text-xs font-medium tabular-nums transition-colors',
                                                        active
                                                            ? 'bg-card text-foreground shadow-xs ring-1 ring-border/80'
                                                            : 'text-muted-foreground hover:text-foreground',
                                                    )}
                                                >
                                                    {mins}m
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* Time Slots */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-medium text-foreground">
                                        Horario disponible
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setShowExactTime((prev) => !prev)}
                                        className="cursor-pointer text-[11px] font-medium text-primary hover:underline"
                                    >
                                        {showExactTime ? 'Ocultar' : `Hora exacta`}
                                    </button>
                                </div>

                                {showExactTime && (
                                    <div className="flex items-center gap-1.5 pb-1">
                                        <Select
                                            value={selectedHour}
                                            onValueChange={(h) =>
                                                updateDateTime(selectedDate, h, selectedMinute)
                                            }
                                        >
                                            <SelectTrigger
                                                aria-label="Hora exacta"
                                                className="h-8 w-[68px] px-2 text-xs tabular-nums"
                                            >
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {ALL_HOURS.map((h) => (
                                                    <SelectItem
                                                        key={h}
                                                        value={h}
                                                        className="text-xs tabular-nums"
                                                    >
                                                        {h}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <span className="text-xs font-semibold text-muted-foreground">
                                            :
                                        </span>
                                        <Select
                                            value={selectedMinute}
                                            onValueChange={(m) =>
                                                updateDateTime(selectedDate, selectedHour, m)
                                            }
                                        >
                                            <SelectTrigger
                                                aria-label="Minutos exactos"
                                                className="h-8 w-[68px] px-2 text-xs tabular-nums"
                                            >
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {ALL_MINUTES.map((m) => (
                                                    <SelectItem
                                                        key={m}
                                                        value={m}
                                                        className="text-xs tabular-nums"
                                                    >
                                                        {m}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                )}

                                {availableQuickHours.length === 0 ? (
                                    <div className="rounded-lg border border-dashed border-border bg-card px-3 py-5 text-center text-xs text-muted-foreground">
                                        Sin horarios disponibles para este día.
                                    </div>
                                ) : (
                                    <div className="grid max-h-[212px] grid-cols-3 gap-2 overflow-y-auto pr-0.5">
                                        {availableQuickHours.map((slot) => {
                                            const [h, m] = slot.split(':');
                                            const slotMin = Number(h) * 60 + Number(m);
                                            const busy = Boolean(
                                                hasSlotConflict(slotMin, data.duration_minutes || 30),
                                            );
                                            const isSelected = selectedTime === slot;

                                            return (
                                                <button
                                                    key={slot}
                                                    type="button"
                                                    onClick={() => updateDateTime(selectedDate, h, m)}
                                                    title={busy ? 'Horario ocupado' : `Seleccionar ${slot}`}
                                                    className={cn(
                                                        'cursor-pointer rounded-lg border py-2 text-xs font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                                        isSelected
                                                            ? busy
                                                                ? 'border-amber-500 bg-amber-500 text-white'
                                                                : 'border-primary bg-primary text-primary-foreground shadow-xs'
                                                            : busy
                                                              ? 'border-border/50 bg-muted/50 text-muted-foreground/50 line-through hover:bg-muted'
                                                              : 'border-border/70 bg-card text-foreground hover:border-primary/50 hover:bg-accent/60',
                                                    )}
                                                >
                                                    {slot}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}

                                {scheduleViolation && (
                                    <p className="flex items-start gap-1.5 pt-1 text-xs font-medium text-amber-700">
                                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                        <span>{scheduleViolation}</span>
                                    </p>
                                )}

                                {!scheduleViolation && conflictingAppointment && (
                                    <p className="flex items-start gap-1.5 pt-1 text-xs font-medium text-amber-700">
                                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                        <span>
                                            Se solapa con {conflictingAppointment.patient_name}.
                                        </span>
                                    </p>
                                )}

                                {(errors.scheduled_at || errors.duration_minutes) && (
                                    <p className="text-xs font-medium text-destructive">
                                        {errors.scheduled_at || errors.duration_minutes}
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Footer with live summary */}
                    <DialogFooter className="shrink-0 flex-col-reverse gap-3 border-t border-border/70 bg-card px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                        <div
                            className={cn(
                                'flex items-center gap-2 text-xs',
                                scheduleViolation || conflictingAppointment
                                    ? 'font-medium text-amber-700'
                                    : 'text-muted-foreground',
                            )}
                        >
                            {scheduleViolation || conflictingAppointment ? (
                                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            ) : (
                                <CalendarDays className="h-3.5 w-3.5 shrink-0 text-primary" />
                            )}
                            <span className="capitalize">{formatDayHeading(selectedDate)}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-foreground tabular-nums">
                                {selectedTime} – {endTime} ({data.duration_minutes} min)
                            </span>
                        </div>

                        <div className="flex items-center justify-end gap-2">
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
                        </div>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
