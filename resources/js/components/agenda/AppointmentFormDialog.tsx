import { useEffect, type FormEvent } from 'react';
import { useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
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
import type { AgendaAppointment, DoctorOption, PatientOption } from '@/types';

interface AppointmentFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    appointment?: AgendaAppointment | null;
    defaultDate: string;
    doctors: DoctorOption[];
    patients: PatientOption[];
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

    const { data, setData, post, put, processing, errors, clearErrors } = useForm({
        patient_id: '',
        doctor_id: '',
        scheduled_at: '',
        duration_minutes: 30,
        reason: '',
        notes: '',
    });

    useEffect(() => {
        if (!open) return;
        clearErrors();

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
                            : 'Se validará automáticamente que no exista solapamiento de horario con el médico.'}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {!isRescheduling && (
                        <div className="space-y-1.5">
                            <Label htmlFor="appt_patient">Paciente *</Label>
                            <Select
                                value={data.patient_id || ''}
                                onValueChange={(value) => setData('patient_id', value)}
                            >
                                <SelectTrigger id="appt_patient">
                                    <SelectValue placeholder="Selecciona un paciente..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {patients.map((p) => (
                                        <SelectItem key={p.id} value={String(p.id)}>
                                            {p.name}
                                            {p.document_id ? ` (${p.document_id})` : ''}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {errors.patient_id && (
                                <p className="text-xs text-destructive">{errors.patient_id}</p>
                            )}
                        </div>
                    )}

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

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="appt_scheduled_at">Fecha y hora *</Label>
                            <Input
                                id="appt_scheduled_at"
                                type="datetime-local"
                                required
                                value={data.scheduled_at}
                                onChange={(e) => setData('scheduled_at', e.target.value)}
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
                        <Button type="submit" disabled={processing}>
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
