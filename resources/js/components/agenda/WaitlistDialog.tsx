import { useEffect, useState, type FormEvent } from 'react';
import { router, useForm } from '@inertiajs/react';
import { CalendarPlus, ListPlus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DatePicker, DateTimePicker } from '@/components/ui/date-picker';
import {
    Dialog,
    DialogContent,
    DialogDescription,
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
import { toDateTimeLocalValue } from '@/components/agenda/statusStyles';
import type { DoctorOption, PatientOption, WaitlistEntryItem } from '@/types';

export interface PrefilledSlot {
    doctor_id: number;
    scheduled_at: string;
    duration_minutes: number;
    label: string;
}

interface WaitlistDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    entries: WaitlistEntryItem[];
    patients: PatientOption[];
    doctors: DoctorOption[];
    defaultDate: string;
    prefilledSlot?: PrefilledSlot | null;
}

export function WaitlistDialog({
    open,
    onOpenChange,
    entries,
    patients,
    doctors,
    defaultDate,
    prefilledSlot,
}: WaitlistDialogProps) {
    const [selectedEntry, setSelectedEntry] = useState<WaitlistEntryItem | null>(null);

    const addForm = useForm({
        patient_id: patients[0] ? String(patients[0].id) : '',
        preferred_date: defaultDate,
        notes: '',
    });

    const convertForm = useForm({
        doctor_id: doctors[0] ? String(doctors[0].id) : '',
        scheduled_at: `${defaultDate}T09:00`,
        duration_minutes: 30,
        reason: 'Reasignación desde lista de espera',
        notes: '',
    });

    useEffect(() => {
        if (!open) {
            setSelectedEntry(null);
            return;
        }

        addForm.setData('preferred_date', defaultDate);
        if (prefilledSlot) {
            convertForm.setData({
                doctor_id: String(prefilledSlot.doctor_id),
                scheduled_at: toDateTimeLocalValue(prefilledSlot.scheduled_at),
                duration_minutes: prefilledSlot.duration_minutes,
                reason: 'Reasignación de hueco cancelado',
                notes: '',
            });
        } else {
            convertForm.setData({
                doctor_id: doctors[0] ? String(doctors[0].id) : '',
                scheduled_at: `${defaultDate}T09:00`,
                duration_minutes: 30,
                reason: 'Reasignación desde lista de espera',
                notes: '',
            });
        }
    }, [open, prefilledSlot, defaultDate, doctors]);

    const handleAdd = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        addForm.post('/waitlist', {
            preserveScroll: true,
            onSuccess: () => {
                addForm.setData({
                    patient_id: patients[0] ? String(patients[0].id) : '',
                    preferred_date: defaultDate,
                    notes: '',
                });
            },
        });
    };

    const handleConvert = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!selectedEntry) return;

        convertForm.post(`/waitlist/${selectedEntry.id}/convert`, {
            preserveScroll: true,
            onSuccess: () => {
                setSelectedEntry(null);
                onOpenChange(false);
            },
        });
    };

    const handleRemove = (entry: WaitlistEntryItem) => {
        router.delete(`/waitlist/${entry.id}`, { preserveScroll: true });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-3xl">
                <DialogHeader>
                    <DialogTitle>Lista de espera inteligente</DialogTitle>
                    <DialogDescription>
                        {prefilledSlot
                            ? `Reasignando hueco disponible: ${prefilledSlot.label}`
                            : 'Agrega pacientes en espera y conviértelos en citas reales cuando se libere un espacio.'}
                    </DialogDescription>
                </DialogHeader>

                {prefilledSlot && (
                    <div className="rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-sm text-teal-900">
                        Espacio seleccionado: <strong>{prefilledSlot.label}</strong>. Elige un paciente de la lista para asignarlo en dos clics.
                    </div>
                )}

                {/* Quick Add Form */}
                {!prefilledSlot && (
                    <form
                        onSubmit={handleAdd}
                        className="grid gap-3 rounded-lg border border-border bg-background/70 p-3.5 sm:grid-cols-12 sm:items-end"
                    >
                        <div className="space-y-1 sm:col-span-5">
                            <Label htmlFor="wl_patient">Paciente</Label>
                            <Select
                                value={addForm.data.patient_id || ''}
                                onValueChange={(value) => addForm.setData('patient_id', value)}
                            >
                                <SelectTrigger id="wl_patient">
                                    <SelectValue placeholder="Selecciona..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {patients.map((p) => (
                                        <SelectItem key={p.id} value={String(p.id)}>
                                            {p.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1 sm:col-span-3">
                            <Label htmlFor="wl_date">Fecha preferida</Label>
                            <DatePicker
                                id="wl_date"
                                value={addForm.data.preferred_date}
                                onChange={(value) => addForm.setData('preferred_date', value)}
                            />
                        </div>
                        <div className="space-y-1 sm:col-span-4">
                            <Label htmlFor="wl_notes">Notas</Label>
                            <div className="flex gap-2">
                                <Input
                                    id="wl_notes"
                                    value={addForm.data.notes}
                                    onChange={(e) => addForm.setData('notes', e.target.value)}
                                    placeholder="Ej. Prefiere mañana"
                                />
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={addForm.processing}
                                    className="h-9 shrink-0"
                                >
                                    <ListPlus className="h-4 w-4" />
                                    Agregar
                                </Button>
                            </div>
                        </div>
                    </form>
                )}

                {/* Conversion Panel */}
                {selectedEntry && (
                    <form
                        onSubmit={handleConvert}
                        className="space-y-3 rounded-lg border-2 border-primary/30 bg-accent/60 p-4"
                    >
                        <div className="flex items-center justify-between">
                            <p className="text-sm font-semibold text-foreground">
                                Asignar cita para {selectedEntry.patient_name}
                            </p>
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setSelectedEntry(null)}
                            >
                                Cancelar
                            </Button>
                        </div>
                        <div className={`grid gap-3 ${doctors.length > 1 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
                            {doctors.length > 1 && (
                                <div className="space-y-1">
                                    <Label htmlFor="conv_doctor">Médico</Label>
                                    <Select
                                        value={convertForm.data.doctor_id || ''}
                                        onValueChange={(value) =>
                                            convertForm.setData('doctor_id', value)
                                        }
                                    >
                                        <SelectTrigger id="conv_doctor">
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
                                </div>
                            )}
                            <div className="space-y-1">
                                <Label htmlFor="conv_time">Fecha y hora</Label>
                                <DateTimePicker
                                    id="conv_time"
                                    value={convertForm.data.scheduled_at}
                                    onChange={(value) =>
                                        convertForm.setData('scheduled_at', value)
                                    }
                                />
                                {convertForm.errors.scheduled_at && (
                                    <p className="text-xs text-destructive">
                                        {convertForm.errors.scheduled_at}
                                    </p>
                                )}
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="conv_duration">Duración (min)</Label>
                                <Input
                                    id="conv_duration"
                                    type="number"
                                    min={5}
                                    max={240}
                                    step={5}
                                    required
                                    value={convertForm.data.duration_minutes}
                                    onChange={(e) =>
                                        convertForm.setData(
                                            'duration_minutes',
                                            Number(e.target.value) || 30,
                                        )
                                    }
                                />
                            </div>
                        </div>
                        <div className="flex justify-end">
                            <Button type="submit" size="sm" disabled={convertForm.processing}>
                                <CalendarPlus className="h-4 w-4" />
                                {convertForm.processing ? 'Agendando...' : 'Confirmar cita'}
                            </Button>
                        </div>
                    </form>
                )}

                {/* Waitlist Entries */}
                <div className="max-h-80 space-y-2 overflow-y-auto">
                    {entries.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
                            No hay pacientes en lista de espera actualmente.
                        </div>
                    ) : (
                        entries.map((entry) => (
                            <div
                                key={entry.id}
                                className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
                            >
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <p className="font-medium text-foreground">
                                            {entry.patient_name}
                                        </p>
                                        {entry.preferred_date && (
                                            <Badge variant="outline">
                                                Pref: {entry.preferred_date}
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        {entry.patient_phone ?? 'Sin teléfono'}
                                        {entry.notes ? ` · ${entry.notes}` : ''}
                                    </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-1.5">
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => {
                                            convertForm.clearErrors();
                                            setSelectedEntry(entry);
                                        }}
                                    >
                                        <CalendarPlus className="h-3.5 w-3.5" />
                                        Asignar cita
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        className="text-destructive hover:bg-red-50 hover:text-destructive"
                                        onClick={() => handleRemove(entry)}
                                        aria-label={`Quitar a ${entry.patient_name}`}
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
