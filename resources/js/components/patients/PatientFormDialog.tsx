import { useEffect, useMemo, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useForm } from '@inertiajs/react';
import { AlertTriangle, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { SearchableSelect } from '@/components/ui/searchable-select';
import {
    CEDULA_MAX_LENGTH,
    PHONE_MAX_LENGTH,
    formatCedula,
    formatPhone,
} from '@/lib/formatters';
import { quickCreateInsurer, resolvePatientInsurerId } from '@/lib/insurers';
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
import type { InsurerItem, PatientDetail } from '@/types';

interface PatientFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    patient?: PatientDetail | null;
    insurers?: InsurerItem[];
    canViewClinical: boolean;
}

interface PatientFormData {
    first_name: string;
    last_name: string;
    document_id: string;
    birth_date: string;
    sex: string;
    blood_type: string;
    phone: string;
    email: string;
    address: string;
    insurer_id: string;
    insurance_provider: string;
    insurance_number: string;
    emergency_contact_name: string;
    emergency_contact_phone: string;
    allergies: string[];
    chronic_conditions: string[];
    habitual_medications: string[];
    background_notes: string;
}

function buildInitialData(patient?: PatientDetail | null, insurers: InsurerItem[] = []): PatientFormData {
    const resolvedInsurerId = resolvePatientInsurerId(
        insurers,
        patient?.insurer_id,
        patient?.insurance_provider,
    );
    return {
        first_name: patient?.first_name ?? '',
        last_name: patient?.last_name ?? '',
        document_id: formatCedula(patient?.document_id ?? ''),
        birth_date: patient?.birth_date ?? '',
        sex: patient?.sex ?? '',
        blood_type: patient?.blood_type ?? '',
        phone: formatPhone(patient?.phone ?? ''),
        email: patient?.email ?? '',
        address: patient?.address ?? '',
        insurer_id: resolvedInsurerId,
        insurance_provider: patient?.insurance_provider ?? '',
        insurance_number: patient?.insurance_number ?? '',
        emergency_contact_name: patient?.emergency_contact_name ?? '',
        emergency_contact_phone: formatPhone(patient?.emergency_contact_phone ?? ''),
        allergies: patient?.allergies ?? [],
        chronic_conditions: patient?.chronic_conditions ?? [],
        habitual_medications: patient?.habitual_medications ?? [],
        background_notes: patient?.background_notes ?? '',
    };
}

export function PatientFormDialog({
    open,
    onOpenChange,
    patient,
    insurers = [],
    canViewClinical,
}: PatientFormDialogProps) {
    const isEditing = Boolean(patient);
    const [allergyInput, setAllergyInput] = useState('');
    const [chronicInput, setChronicInput] = useState('');
    const [medInput, setMedInput] = useState('');
    const [availableInsurers, setAvailableInsurers] = useState<InsurerItem[]>(insurers);

    const { data, setData, post, put, transform, processing, errors, reset, clearErrors } =
        useForm<PatientFormData>(buildInitialData(patient, insurers));

    useEffect(() => {
        setAvailableInsurers(insurers);
    }, [insurers]);

    useEffect(() => {
        if (open) {
            setData(buildInitialData(patient, insurers));
            setAllergyInput('');
            setChronicInput('');
            setMedInput('');
            clearErrors();
        }
    }, [open, patient, insurers]);

    const insurerOptions = useMemo(
        () =>
            availableInsurers
                .filter((i) => i.is_active !== false)
                .map((i) => ({
                    value: String(i.id),
                    label: i.name,
                    description: i.code || undefined,
                    keywords: i.code || '',
                })),
        [availableInsurers],
    );

    const handleQuickCreateInsurer = async (name: string): Promise<string | null> => {
        const created = await quickCreateInsurer(name);
        setAvailableInsurers((prev) =>
            prev.some((i) => i.id === created.id) ? prev : [...prev, created],
        );
        setData((prev) => ({
            ...prev,
            insurer_id: String(created.id),
            insurance_provider: created.name,
        }));
        return String(created.id);
    };

    const addAllergy = () => {
        const trimmed = allergyInput.trim();
        if (!trimmed) return;
        const exists = data.allergies.some((a) => a.toLowerCase() === trimmed.toLowerCase());
        if (!exists) {
            setData('allergies', [...data.allergies, trimmed]);
        }
        setAllergyInput('');
    };

    const removeAllergy = (target: string) => {
        setData(
            'allergies',
            data.allergies.filter((item) => item !== target),
        );
    };

    const handleAllergyKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            addAllergy();
        }
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        transform((current) => ({
            ...current,
            sex: current.sex || null,
            blood_type: current.blood_type || null,
            insurer_id: current.insurer_id ? Number(current.insurer_id) : null,
        }));

        const options = {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                onOpenChange(false);
            },
        };

        if (isEditing && patient) {
            put(`/patients/${patient.id}`, options);
        } else {
            post('/patients', options);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-3xl">
                <DialogHeader>
                    <DialogTitle>
                        {isEditing ? 'Editar paciente' : 'Nuevo paciente'}
                    </DialogTitle>
                    <DialogDescription>
                        {isEditing
                            ? 'Actualiza la información demográfica, seguro y alertas críticas.'
                            : 'Completa los datos básicos para registrar al paciente en el consultorio.'}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-5">
                    {/* Identificación */}
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="first_name">Nombre *</Label>
                            <Input
                                id="first_name"
                                required
                                value={data.first_name}
                                onChange={(e) => setData('first_name', e.target.value)}
                                placeholder="Ej. María"
                            />
                            {errors.first_name && (
                                <p className="text-xs text-destructive">{errors.first_name}</p>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="last_name">Apellido *</Label>
                            <Input
                                id="last_name"
                                required
                                value={data.last_name}
                                onChange={(e) => setData('last_name', e.target.value)}
                                placeholder="Ej. González"
                            />
                            {errors.last_name && (
                                <p className="text-xs text-destructive">{errors.last_name}</p>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="document_id">Cédula / ID *</Label>
                            <Input
                                id="document_id"
                                required
                                inputMode="numeric"
                                maxLength={CEDULA_MAX_LENGTH}
                                value={data.document_id}
                                onChange={(e) => setData('document_id', formatCedula(e.target.value))}
                                placeholder="001-1234567-8"
                            />
                            {errors.document_id && (
                                <p className="text-xs text-destructive">{errors.document_id}</p>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="birth_date">Fecha de nacimiento</Label>
                            <DatePicker
                                id="birth_date"
                                value={data.birth_date}
                                onChange={(value) => setData('birth_date', value)}
                                disableFuture
                                placeholder="Seleccionar fecha..."
                            />
                            {errors.birth_date && (
                                <p className="text-xs text-destructive">{errors.birth_date}</p>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="patient_sex">Sexo</Label>
                            <Select
                                value={data.sex || 'none'}
                                onValueChange={(v) => setData('sex', v === 'none' ? '' : v)}
                            >
                                <SelectTrigger id="patient_sex">
                                    <SelectValue placeholder="No especificado" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="none">No especificado</SelectItem>
                                    <SelectItem value="F">Femenino</SelectItem>
                                    <SelectItem value="M">Masculino</SelectItem>
                                    <SelectItem value="O">Otro</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="patient_blood_type">Tipo de sangre</Label>
                            <Select
                                value={data.blood_type || 'none'}
                                onValueChange={(v) => setData('blood_type', v === 'none' ? '' : v)}
                            >
                                <SelectTrigger id="patient_blood_type">
                                    <SelectValue placeholder="Desconocido" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="none">Desconocido</SelectItem>
                                    {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bt) => (
                                        <SelectItem key={bt} value={bt}>
                                            {bt}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {/* Contacto */}
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="phone">Teléfono *</Label>
                            <Input
                                id="phone"
                                required
                                type="tel"
                                inputMode="numeric"
                                maxLength={PHONE_MAX_LENGTH}
                                value={data.phone}
                                onChange={(e) => setData('phone', formatPhone(e.target.value))}
                                placeholder="809-555-0199"
                            />
                            {errors.phone && (
                                <p className="text-xs text-destructive">{errors.phone}</p>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="email">Correo electrónico</Label>
                            <Input
                                id="email"
                                type="email"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                placeholder="paciente@correo.com"
                            />
                            {errors.email && (
                                <p className="text-xs text-destructive">{errors.email}</p>
                            )}
                        </div>
                        <div className="space-y-1.5 sm:col-span-2">
                            <Label htmlFor="address">Dirección</Label>
                            <Input
                                id="address"
                                value={data.address}
                                onChange={(e) => setData('address', e.target.value)}
                                placeholder="Calle, sector, ciudad"
                            />
                        </div>
                    </div>

                    {/* Seguro / ARS y Contacto de emergencia */}
                    <div className="grid gap-4 rounded-lg border border-border bg-background/60 p-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="insurance_provider">ARS / Seguro médico</Label>
                            <SearchableSelect
                                id="insurance_provider"
                                value={data.insurer_id}
                                onValueChange={(insurerId) => {
                                    const matched = availableInsurers.find(
                                        (i) => String(i.id) === insurerId,
                                    );
                                    setData((prev) => ({
                                        ...prev,
                                        insurer_id: insurerId,
                                        insurance_provider: matched?.name ?? '',
                                    }));
                                }}
                                options={insurerOptions}
                                placeholder="Privado / Sin seguro"
                                searchPlaceholder="Buscar o crear aseguradora..."
                                clearLabel="Privado (sin seguro)"
                                quickCreateLabel="Crear aseguradora"
                                onQuickCreate={handleQuickCreateInsurer}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="insurance_number">Número de afiliado / póliza</Label>
                            <Input
                                id="insurance_number"
                                value={data.insurance_number}
                                onChange={(e) => setData('insurance_number', e.target.value)}
                                placeholder="Ej. POL-982341"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="emergency_contact_name">Contacto de emergencia</Label>
                            <Input
                                id="emergency_contact_name"
                                value={data.emergency_contact_name}
                                onChange={(e) => setData('emergency_contact_name', e.target.value)}
                                placeholder="Nombre y parentesco"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="emergency_contact_phone">Teléfono de emergencia</Label>
                            <Input
                                id="emergency_contact_phone"
                                type="tel"
                                inputMode="numeric"
                                maxLength={PHONE_MAX_LENGTH}
                                value={data.emergency_contact_phone}
                                onChange={(e) =>
                                    setData('emergency_contact_phone', formatPhone(e.target.value))
                                }
                                placeholder="809-555-0100"
                            />
                        </div>
                    </div>

                    {/* Alergias críticas */}
                    <div className="space-y-2 rounded-lg border border-status-pending-border bg-status-pending-bg p-4">
                        <Label htmlFor="allergy_input" className="flex items-center gap-1.5 text-status-pending-fg">
                            <AlertTriangle className="h-4 w-4 text-status-void-fg" />
                            Alergias críticas
                        </Label>
                        <div className="flex gap-2">
                            <Input
                                id="allergy_input"
                                value={allergyInput}
                                onChange={(e) => setAllergyInput(e.target.value)}
                                onKeyDown={handleAllergyKeyDown}
                                placeholder="Ej. Penicilina, Látex, AINEs (presiona Enter)"
                            />
                            <Button
                                type="button"
                                variant="outline"
                                onClick={addAllergy}
                                className="shrink-0"
                            >
                                <Plus className="h-4 w-4" />
                                Agregar
                            </Button>
                        </div>
                        {data.allergies.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                                {data.allergies.map((allergy) => (
                                    <span
                                        key={allergy}
                                        className="inline-flex items-center gap-1 rounded-full border border-status-void-border bg-status-void-bg px-2.5 py-0.5 text-xs font-medium text-status-void-fg"
                                    >
                                        {allergy}
                                        <button
                                            type="button"
                                            onClick={() => removeAllergy(allergy)}
                                            className="rounded-full p-0.5 hover:bg-destructive/20 cursor-pointer"
                                            aria-label={`Quitar alergia ${allergy}`}
                                        >
                                            <X className="h-3 w-3" />
                                        </button>
                                    </span>
                                ))}
                            </div>
                        )}
                        {errors.allergies && (
                            <p className="text-xs text-destructive">{errors.allergies}</p>
                        )}
                    </div>

                    {/* Antecedentes y lista de problemas (solo médico) */}
                    {canViewClinical && (
                        <div className="space-y-4">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label htmlFor="chronic_input">Condiciones crónicas</Label>
                                    <div className="flex gap-1.5">
                                        <Input
                                            id="chronic_input"
                                            value={chronicInput}
                                            onChange={(e) => setChronicInput(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    const t = chronicInput.trim();
                                                    if (t && !data.chronic_conditions.includes(t)) {
                                                        setData('chronic_conditions', [...data.chronic_conditions, t]);
                                                    }
                                                    setChronicInput('');
                                                }
                                            }}
                                            placeholder="Ej. HTA, Diabetes tipo 2"
                                        />
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="outline"
                                            aria-label="Agregar condición crónica"
                                            onClick={() => {
                                                const t = chronicInput.trim();
                                                if (t && !data.chronic_conditions.includes(t)) {
                                                    setData('chronic_conditions', [...data.chronic_conditions, t]);
                                                }
                                                setChronicInput('');
                                            }}
                                        >
                                            <Plus className="h-4 w-4" />
                                        </Button>
                                    </div>
                                    {data.chronic_conditions.length > 0 && (
                                        <div className="flex flex-wrap gap-1 pt-1">
                                            {data.chronic_conditions.map((item) => (
                                                <span
                                                    key={item}
                                                    className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2 py-0.5 text-xs text-foreground"
                                                >
                                                    {item}
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setData(
                                                                'chronic_conditions',
                                                                data.chronic_conditions.filter((x) => x !== item),
                                                            )
                                                        }
                                                        aria-label={`Quitar ${item}`}
                                                        className="rounded-full p-0.5 hover:bg-muted-foreground/20 cursor-pointer"
                                                    >
                                                        <X className="h-3 w-3" />
                                                    </button>
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="habitual_med_input">Medicación habitual</Label>
                                    <div className="flex gap-1.5">
                                        <Input
                                            id="habitual_med_input"
                                            value={medInput}
                                            onChange={(e) => setMedInput(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    const t = medInput.trim();
                                                    if (t && !data.habitual_medications.includes(t)) {
                                                        setData('habitual_medications', [...data.habitual_medications, t]);
                                                    }
                                                    setMedInput('');
                                                }
                                            }}
                                            placeholder="Ej. Losartán 50mg"
                                        />
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="outline"
                                            aria-label="Agregar medicación habitual"
                                            onClick={() => {
                                                const t = medInput.trim();
                                                if (t && !data.habitual_medications.includes(t)) {
                                                    setData('habitual_medications', [...data.habitual_medications, t]);
                                                }
                                                setMedInput('');
                                            }}
                                        >
                                            <Plus className="h-4 w-4" />
                                        </Button>
                                    </div>
                                    {data.habitual_medications.length > 0 && (
                                        <div className="flex flex-wrap gap-1 pt-1">
                                            {data.habitual_medications.map((item) => (
                                                <span
                                                    key={item}
                                                    className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2 py-0.5 text-xs text-foreground"
                                                >
                                                    {item}
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setData(
                                                                'habitual_medications',
                                                                data.habitual_medications.filter((x) => x !== item),
                                                            )
                                                        }
                                                        aria-label={`Quitar ${item}`}
                                                        className="rounded-full p-0.5 hover:bg-muted-foreground/20 cursor-pointer"
                                                    >
                                                        <X className="h-3 w-3" />
                                                    </button>
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="background_notes">
                                    Antecedentes rápidos
                                </Label>
                                <Textarea
                                    id="background_notes"
                                    value={data.background_notes}
                                    onChange={(e) => setData('background_notes', e.target.value)}
                                    placeholder="Cirugías previas, antecedentes familiares, hábitos..."
                                />
                                {errors.background_notes && (
                                    <p className="text-xs text-destructive">{errors.background_notes}</p>
                                )}
                            </div>
                        </div>
                    )}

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
                                : isEditing
                                  ? 'Guardar cambios'
                                  : 'Registrar paciente'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
