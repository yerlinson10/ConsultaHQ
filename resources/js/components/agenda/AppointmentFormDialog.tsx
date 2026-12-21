import { useEffect, useState, type FormEvent } from 'react';
import { useForm } from '@inertiajs/react';
import { UserPlus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DateTimePicker } from '@/components/ui/date-picker';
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
import { toDateTimeLocalValue } from '@/components/agenda/statusStyles';
import {
    CEDULA_MAX_LENGTH,
    PHONE_MAX_LENGTH,
    formatCedula,
    formatPhone,
    isCompleteCedula,
    isCompletePhone,
} from '@/lib/formatters';
import type { AgendaAppointment, DoctorOption, PatientOption } from '@/types';

interface AppointmentFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    appointment?: AgendaAppointment | null;
    defaultDate: string;
    doctors: DoctorOption[];
    patients: PatientOption[];
}

function getCsrfToken(): string {
    return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';
}

export function AppointmentFormDialog({
    open,
    onOpenChange,
    appointment,
    defaultDate,
    doctors,
    patients,
}: AppointmentFormDialogProps) {
    const isRescheduling = Boolean(appointment);
    const hasMultipleDoctors = doctors.length > 1;

    const [availablePatients, setAvailablePatients] = useState<PatientOption[]>(patients);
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
            setData({
                patient_id: patients[0] ? String(patients[0].id) : '',
                doctor_id: doctors[0] ? String(doctors[0].id) : '',
                scheduled_at: `${defaultDate}T09:00`,
                duration_minutes: 30,
                reason: '',
                notes: '',
            });
        }
    }, [open, appointment, defaultDate, doctors, patients]);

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
            <DialogContent className="max-w-lg">
                <DialogHeader>
                    <DialogTitle>
                        {isRescheduling ? 'Reprogramar cita' : 'Nueva cita'}
                    </DialogTitle>
                    <DialogDescription>
                        {isRescheduling
                            ? `Cambia la fecha, hora o duración para ${appointment?.patient_name}.`
                            : 'Se validará automáticamente que no exista solapamiento de horario.'}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {!isRescheduling && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <Label htmlFor="appt_patient">Paciente *</Label>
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
                                            Cancelar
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
                                <div className="space-y-3 rounded-lg border border-teal-200 bg-accent/60 p-3.5">
                                    <p className="text-xs font-semibold text-foreground">
                                        Registro rápido de paciente
                                    </p>
                                    {quickError && (
                                        <p className="text-xs text-destructive">{quickError}</p>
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
                                            {quickSaving
                                                ? 'Creando...'
                                                : 'Crear y seleccionar'}
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                <Select
                                    value={data.patient_id || ''}
                                    onValueChange={(value) => setData('patient_id', value)}
                                >
                                    <SelectTrigger id="appt_patient">
                                        <SelectValue placeholder="Selecciona un paciente..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {availablePatients.map((p) => (
                                            <SelectItem key={p.id} value={String(p.id)}>
                                                {p.name}
                                                {p.document_id ? ` (${p.document_id})` : ''}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}

                            {errors.patient_id && (
                                <p className="text-xs text-destructive">{errors.patient_id}</p>
                            )}
                        </div>
                    )}

                    {hasMultipleDoctors && (
                        <div className="space-y-1.5">
                            <Label htmlFor="appt_doctor">Médico *</Label>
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
                                <p className="text-xs text-destructive">{errors.doctor_id}</p>
                            )}
                        </div>
                    )}

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="appt_scheduled_at">Fecha y hora *</Label>
                            <DateTimePicker
                                id="appt_scheduled_at"
                                value={data.scheduled_at}
                                onChange={(value) => setData('scheduled_at', value)}
                            />
                            {errors.scheduled_at && (
                                <p className="text-xs text-destructive">{errors.scheduled_at}</p>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="appt_duration">Duración (min) *</Label>
                            <Input
                                id="appt_duration"
                                type="number"
                                min={5}
                                max={240}
                                step={5}
                                required
                                value={data.duration_minutes}
                                onChange={(e) =>
                                    setData('duration_minutes', Number(e.target.value) || 30)
                                }
                            />
                            {errors.duration_minutes && (
                                <p className="text-xs text-destructive">{errors.duration_minutes}</p>
                            )}
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="appt_reason">Motivo (corto)</Label>
                        <Input
                            id="appt_reason"
                            value={data.reason}
                            onChange={(e) => setData('reason', e.target.value)}
                            placeholder="Ej. Control mensual, primera consulta..."
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="appt_notes">Notas administrativas</Label>
                        <Textarea
                            id="appt_notes"
                            value={data.notes}
                            onChange={(e) => setData('notes', e.target.value)}
                            placeholder="Ej. Traer estudios previos, confirmación por teléfono..."
                        />
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={processing}
                        >
                            Cancelar
                        </Button>
                        <Button type="submit" disabled={processing || !data.patient_id}>
                            {processing
                                ? 'Guardando...'
                                : isRescheduling
                                  ? 'Guardar nuevo horario'
                                  : 'Agendar cita'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
