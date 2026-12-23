import { useMemo, useState } from 'react';
import { AlertTriangle, Copy, Pill, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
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
    detectAllergyConflicts,
    POSOLOGY_DURATION_CHIPS,
    POSOLOGY_FREQUENCY_CHIPS,
} from '@/lib/clinicalData';
import type {
    MedicalTemplateItem,
    PrescriptionItemDraft,
    RecentMedicationOption,
} from '@/types';

interface PrescriptionBuilderProps {
    patientId: number;
    patientAllergies?: string[];
    excludeConsultationId?: number | null;
    items: PrescriptionItemDraft[];
    notes: string;
    onItemsChange: (items: PrescriptionItemDraft[]) => void;
    onNotesChange: (notes: string) => void;
    templates: MedicalTemplateItem[];
    recentMedications?: RecentMedicationOption[];
    hasPreviousPrescription: boolean;
    disabled?: boolean;
    errors?: Record<string, string>;
    allergyOverrideAccepted?: boolean;
    onAllergyOverrideChange?: (accepted: boolean) => void;
}

let rowKeyCounter = 0;
function nextRowKey(): string {
    rowKeyCounter += 1;
    return `rx-row-${Date.now()}-${rowKeyCounter}`;
}

function createEmptyItem(): PrescriptionItemDraft {
    return {
        _key: nextRowKey(),
        medication: '',
        dosage: '',
        frequency: '',
        duration: '',
        instructions: '',
    };
}

function getCsrfToken(): string {
    const meta = document.querySelector('meta[name="csrf-token"]');
    return meta?.getAttribute('content') ?? '';
}

export function PrescriptionBuilder({
    patientId,
    patientAllergies = [],
    excludeConsultationId,
    items,
    notes,
    onItemsChange,
    onNotesChange,
    templates,
    recentMedications = [],
    hasPreviousPrescription,
    disabled = false,
    errors = {},
    allergyOverrideAccepted = false,
    onAllergyOverrideChange,
}: PrescriptionBuilderProps) {
    const [duplicating, setDuplicating] = useState(false);
    const [confirmDuplicateOpen, setConfirmDuplicateOpen] = useState(false);
    const [feedback, setFeedback] = useState<string | null>(null);
    const [selectedTemplateId, setSelectedTemplateId] = useState('');
    const [activeChipRow, setActiveChipRow] = useState<number | null>(null);

    const allergyConflicts = useMemo(
        () =>
            detectAllergyConflicts(
                patientAllergies,
                items.map((i) => i.medication).filter(Boolean),
            ),
        [patientAllergies, items],
    );

    const recentByName = useMemo(() => {
        const map = new Map<string, RecentMedicationOption>();
        for (const med of recentMedications) {
            map.set(med.medication.toLowerCase(), med);
        }
        return map;
    }, [recentMedications]);

    const addItem = () => {
        if (disabled) return;
        const nextIdx = items.length;
        onItemsChange([...items, createEmptyItem()]);
        setActiveChipRow(nextIdx);
    };

    const removeItem = (index: number) => {
        if (disabled) return;
        onItemsChange(items.filter((_, idx) => idx !== index));
        if (activeChipRow === index) {
            setActiveChipRow(null);
        }
    };

    const updateItem = (index: number, field: keyof PrescriptionItemDraft, value: string) => {
        if (disabled) return;
        onItemsChange(
            items.map((item, idx) => {
                if (idx !== index) return item;
                const updated: PrescriptionItemDraft = { ...item, [field]: value };
                if (field === 'medication') {
                    const preset = recentByName.get(value.trim().toLowerCase());
                    if (preset) {
                        if (!updated.dosage && preset.dosage) updated.dosage = preset.dosage;
                        if (!updated.frequency && preset.frequency) updated.frequency = preset.frequency;
                        if (!updated.duration && preset.duration) updated.duration = preset.duration;
                    }
                }
                return updated;
            }),
        );
    };

    const applyTemplate = (templateId: string) => {
        if (disabled) return;
        setSelectedTemplateId(templateId);
        const template = templates.find((t) => String(t.id) === templateId);
        if (!template) return;

        const templateItems = (template.content.items ?? []).map((item) => ({
            _key: nextRowKey(),
            medication: item.medication ?? '',
            dosage: item.dosage ?? '',
            frequency: item.frequency ?? '',
            duration: item.duration ?? '',
            instructions: item.instructions ?? '',
        }));

        if (templateItems.length > 0) {
            onItemsChange([...items, ...templateItems]);
        }

        if (template.content.notes) {
            onNotesChange(notes ? `${notes}\n${template.content.notes}` : template.content.notes);
        }

        setFeedback(`Combo «${template.name}» aplicado.`);
        setSelectedTemplateId('');
    };

    const executeDuplicateLatest = async () => {
        if (disabled) return;
        setConfirmDuplicateOpen(false);
        setDuplicating(true);
        setFeedback(null);

        try {
            const response = await fetch(`/patients/${patientId}/prescriptions/duplicate-latest`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({
                    exclude_consultation_id: excludeConsultationId ?? undefined,
                }),
            });

            if (!response.ok) {
                setFeedback('No se pudo recuperar la última receta.');
                return;
            }

            const payload = (await response.json()) as {
                found: boolean;
                notes: string | null;
                items: PrescriptionItemDraft[];
            };

            if (!payload.found || payload.items.length === 0) {
                setFeedback('El paciente no tiene una receta previa con medicamentos.');
                return;
            }

            onItemsChange(payload.items.map((item) => ({ ...item, _key: nextRowKey() })));
            if (payload.notes) {
                onNotesChange(payload.notes);
            }
            setFeedback(`Se cargaron ${payload.items.length} medicamento(s) de la última receta.`);
        } catch {
            setFeedback('Error de conexión al repetir la última receta.');
        } finally {
            setDuplicating(false);
        }
    };

    const handleDuplicateClick = () => {
        if (items.some((i) => i.medication.trim() !== '')) {
            setConfirmDuplicateOpen(true);
        } else {
            void executeDuplicateLatest();
        }
    };

    return (
        <Card>
            <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary">
                            <Pill className="h-4 w-4" />
                        </span>
                        Receta
                        {items.length > 0 && (
                            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                                {items.length}
                            </span>
                        )}
                    </CardTitle>
                </div>

                {!disabled && (
                    <div className="flex flex-wrap items-center gap-2">
                        {templates.length > 0 && (
                            <Select
                                value={selectedTemplateId || ''}
                                onValueChange={(value) => applyTemplate(value)}
                            >
                                <SelectTrigger
                                    aria-label="Aplicar combo de receta"
                                    className="h-8 w-52 text-xs font-medium"
                                >
                                    <SelectValue placeholder="Aplicar combo de receta..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {templates.map((t) => (
                                        <SelectItem key={t.id} value={String(t.id)}>
                                            {t.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}

                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={duplicating || !hasPreviousPrescription}
                            loading={duplicating}
                            onClick={handleDuplicateClick}
                        >
                            <Copy className="h-3.5 w-3.5" />
                            Repetir última
                        </Button>

                        <Button type="button" size="sm" onClick={addItem}>
                            <Plus className="h-3.5 w-3.5" />
                            Medicamento
                        </Button>
                    </div>
                )}
            </CardHeader>

            <CardContent className="space-y-4">
                {recentMedications.length > 0 && (
                    <datalist id="recent-medications-list">
                        {recentMedications.map((med) => (
                            <option key={med.medication} value={med.medication} />
                        ))}
                    </datalist>
                )}

                {allergyConflicts.length > 0 && (
                    <div
                        role="alert"
                        className="space-y-2.5 rounded-lg border-2 p-3.5"
                        style={{
                            borderColor: 'var(--status-void-border)',
                            backgroundColor: 'var(--status-void-bg)',
                            color: 'var(--status-void-fg)',
                        }}
                    >
                        <div className="flex items-start gap-2.5">
                            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                            <div className="space-y-1 text-xs">
                                <p className="font-semibold text-sm">
                                    Alerta de posible conflicto con alergia registrada
                                </p>
                                <ul className="list-disc space-y-0.5 pl-4">
                                    {allergyConflicts.map((conflict, idx) => (
                                        <li key={`${conflict.medication}-${conflict.allergy}-${idx}`}>
                                            <span className="font-semibold">{conflict.medication}</span>:{' '}
                                            {conflict.reason}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>

                        {!disabled && onAllergyOverrideChange && (
                            <label className="flex cursor-pointer items-center gap-2 rounded-md border border-current/25 bg-background/70 px-2.5 py-2 text-xs font-medium text-foreground">
                                <input
                                    type="checkbox"
                                    checked={allergyOverrideAccepted}
                                    onChange={(e) => onAllergyOverrideChange(e.target.checked)}
                                    className="h-4 w-4 rounded border-input text-primary"
                                />
                                <span>
                                    He evaluado el riesgo clínico de alergia/reactividad cruzada y confirmo mantener esta prescripción.
                                </span>
                            </label>
                        )}
                    </div>
                )}

                {feedback && (
                    <div className="rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-xs text-primary">
                        {feedback}
                    </div>
                )}

                {errors.prescription_items && (
                    <p className="text-xs text-destructive">{errors.prescription_items}</p>
                )}

                {items.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/15 px-4 py-8 text-center">
                        <span className="mb-2.5 inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                            <Pill className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <p className="text-sm font-medium text-foreground">
                            Sin medicamentos
                        </p>
                        {!disabled && (
                            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                                <Button type="button" size="sm" onClick={addItem}>
                                    <Plus className="h-3.5 w-3.5" />
                                    Agregar medicamento
                                </Button>
                                {hasPreviousPrescription && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={duplicating}
                                        loading={duplicating}
                                        onClick={handleDuplicateClick}
                                    >
                                        <Copy className="h-3.5 w-3.5" />
                                        Repetir última
                                    </Button>
                                )}
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="space-y-3">
                        {items.map((item, idx) => {
                            const rowId = item._key ?? `rx-fallback-${idx}`;
                            const hasRowConflict = allergyConflicts.some(
                                (c) => c.medication === item.medication,
                            );
                            const medError = errors[`prescription_items.${idx}.medication`];
                            const posologySummary = [item.dosage, item.frequency, item.duration]
                                .map((part) => part.trim())
                                .filter(Boolean)
                                .join(' · ');

                            return (
                                <div
                                    key={rowId}
                                    className={`overflow-hidden rounded-xl border transition-colors ${
                                        hasRowConflict
                                            ? 'border-destructive/60 bg-destructive/5'
                                            : activeChipRow === idx
                                              ? 'border-primary/40 bg-card shadow-xs'
                                              : 'border-border bg-muted/20'
                                    }`}
                                >
                                    {/* Cabecera numerada para escaneo rápido */}
                                    <div className="flex items-center justify-between gap-2 border-b border-border/60 bg-muted/35 px-3 py-1.5">
                                        <div className="flex min-w-0 items-center gap-2">
                                            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold tabular-nums text-primary">
                                                {idx + 1}
                                            </span>
                                            <span className="truncate text-xs font-semibold text-foreground">
                                                {item.medication.trim() || 'Nuevo medicamento'}
                                            </span>
                                            {posologySummary && (
                                                <span className="hidden truncate text-[11px] text-muted-foreground sm:inline">
                                                    — {posologySummary}
                                                </span>
                                            )}
                                        </div>
                                        {!disabled && (
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="ghost"
                                                className="h-7 w-7 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                                onClick={() => removeItem(idx)}
                                                aria-label={`Quitar medicamento ${item.medication || idx + 1}`}
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        )}
                                    </div>

                                    <div className="space-y-2.5 p-3">
                                        <div className="grid gap-2.5 sm:grid-cols-12">
                                            <div className="space-y-1 sm:col-span-5">
                                                <Label htmlFor={`rx-med-${rowId}`} className="text-xs">
                                                    Medicamento <span className="text-destructive">*</span>
                                                </Label>
                                                <Input
                                                    id={`rx-med-${rowId}`}
                                                    list="recent-medications-list"
                                                    disabled={disabled}
                                                    value={item.medication}
                                                    onFocus={() => setActiveChipRow(idx)}
                                                    onChange={(e) =>
                                                        updateItem(idx, 'medication', e.target.value)
                                                    }
                                                    placeholder="Ej. Amoxicilina 500 mg"
                                                    className="bg-card"
                                                />
                                                {medError && (
                                                    <p role="alert" className="text-[11px] text-destructive">
                                                        {medError}
                                                    </p>
                                                )}
                                            </div>
                                            <div className="space-y-1 sm:col-span-2">
                                                <Label htmlFor={`rx-dosage-${rowId}`} className="text-xs">
                                                    Dosis
                                                </Label>
                                                <Input
                                                    id={`rx-dosage-${rowId}`}
                                                    disabled={disabled}
                                                    value={item.dosage}
                                                    onFocus={() => setActiveChipRow(idx)}
                                                    onChange={(e) =>
                                                        updateItem(idx, 'dosage', e.target.value)
                                                    }
                                                    placeholder="1 cápsula"
                                                    className="bg-card"
                                                />
                                            </div>
                                            <div className="space-y-1 sm:col-span-3">
                                                <Label htmlFor={`rx-freq-${rowId}`} className="text-xs">
                                                    Frecuencia
                                                </Label>
                                                <Input
                                                    id={`rx-freq-${rowId}`}
                                                    disabled={disabled}
                                                    value={item.frequency}
                                                    onFocus={() => setActiveChipRow(idx)}
                                                    onChange={(e) =>
                                                        updateItem(idx, 'frequency', e.target.value)
                                                    }
                                                    placeholder="Cada 8 horas"
                                                    className="bg-card"
                                                />
                                            </div>
                                            <div className="space-y-1 sm:col-span-2">
                                                <Label htmlFor={`rx-dur-${rowId}`} className="text-xs">
                                                    Duración
                                                </Label>
                                                <Input
                                                    id={`rx-dur-${rowId}`}
                                                    disabled={disabled}
                                                    value={item.duration}
                                                    onFocus={() => setActiveChipRow(idx)}
                                                    onChange={(e) =>
                                                        updateItem(idx, 'duration', e.target.value)
                                                    }
                                                    placeholder="7 días"
                                                    className="bg-card"
                                                />
                                            </div>
                                        </div>

                                        {!disabled && activeChipRow === idx && (
                                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-border/70 bg-muted/30 px-2.5 py-2 text-[11px]">
                                                <div className="flex flex-wrap items-center gap-1">
                                                    <span className="font-medium text-muted-foreground">Frec.:</span>
                                                    {POSOLOGY_FREQUENCY_CHIPS.map((chip) => (
                                                        <button
                                                            key={chip}
                                                            type="button"
                                                            onClick={() =>
                                                                updateItem(idx, 'frequency', chip)
                                                            }
                                                            className={`cursor-pointer rounded-md border px-2 py-1 transition-colors ${
                                                                item.frequency === chip
                                                                    ? 'border-primary bg-primary/10 font-medium text-primary'
                                                                    : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground'
                                                            }`}
                                                        >
                                                            {chip}
                                                        </button>
                                                    ))}
                                                </div>
                                                <div className="flex flex-wrap items-center gap-1">
                                                    <span className="font-medium text-muted-foreground">Dur.:</span>
                                                    {POSOLOGY_DURATION_CHIPS.map((chip) => (
                                                        <button
                                                            key={chip}
                                                            type="button"
                                                            onClick={() =>
                                                                updateItem(idx, 'duration', chip)
                                                            }
                                                            className={`cursor-pointer rounded-md border px-2 py-1 transition-colors ${
                                                                item.duration === chip
                                                                    ? 'border-primary bg-primary/10 font-medium text-primary'
                                                                    : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground'
                                                            }`}
                                                        >
                                                            {chip}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        <div className="space-y-1">
                                            <Label htmlFor={`rx-inst-${rowId}`} className="sr-only">
                                                Indicaciones adicionales del medicamento {idx + 1}
                                            </Label>
                                            <Input
                                                id={`rx-inst-${rowId}`}
                                                disabled={disabled}
                                                value={item.instructions}
                                                onChange={(e) =>
                                                    updateItem(idx, 'instructions', e.target.value)
                                                }
                                                placeholder="Indicaciones adicionales..."
                                                className="bg-card"
                                            />
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                <div className="space-y-1.5">
                    <Label htmlFor="prescription_notes" className="text-xs">
                        Indicaciones generales
                    </Label>
                    <Textarea
                        id="prescription_notes"
                        disabled={disabled}
                        value={notes}
                        onChange={(e) => onNotesChange(e.target.value)}
                        placeholder="Recomendaciones, signos de alarma, control..."
                        className="min-h-[68px]"
                    />
                </div>
            </CardContent>

            <ConfirmDialog
                open={confirmDuplicateOpen}
                onOpenChange={setConfirmDuplicateOpen}
                title="Reemplazar medicamentos actuales"
                description="Al repetir la última receta se reemplazarán los medicamentos actualmente escritos en este recetario. ¿Deseas continuar?"
                confirmLabel="Sí, cargar última receta"
                onConfirm={() => void executeDuplicateLatest()}
            />
        </Card>
    );
}
