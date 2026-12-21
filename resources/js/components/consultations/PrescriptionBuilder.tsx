import { useState } from 'react';
import { Copy, Pill, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import type { MedicalTemplateItem, PrescriptionItemDraft } from '@/types';

interface PrescriptionBuilderProps {
    patientId: number;
    excludeConsultationId?: number | null;
    items: PrescriptionItemDraft[];
    notes: string;
    onItemsChange: (items: PrescriptionItemDraft[]) => void;
    onNotesChange: (notes: string) => void;
    templates: MedicalTemplateItem[];
    hasPreviousPrescription: boolean;
}

const EMPTY_ITEM: PrescriptionItemDraft = {
    medication: '',
    dosage: '',
    frequency: '',
    duration: '',
    instructions: '',
};

function getCsrfToken(): string {
    const meta = document.querySelector('meta[name="csrf-token"]');
    return meta?.getAttribute('content') ?? '';
}

export function PrescriptionBuilder({
    patientId,
    excludeConsultationId,
    items,
    notes,
    onItemsChange,
    onNotesChange,
    templates,
    hasPreviousPrescription,
}: PrescriptionBuilderProps) {
    const [duplicating, setDuplicating] = useState(false);
    const [feedback, setFeedback] = useState<string | null>(null);
    const [selectedTemplateId, setSelectedTemplateId] = useState('');

    const addItem = () => {
        onItemsChange([...items, { ...EMPTY_ITEM }]);
    };

    const removeItem = (index: number) => {
        onItemsChange(items.filter((_, idx) => idx !== index));
    };

    const updateItem = (index: number, field: keyof PrescriptionItemDraft, value: string) => {
        onItemsChange(
            items.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)),
        );
    };

    const applyTemplate = (templateId: string) => {
        setSelectedTemplateId(templateId);
        const template = templates.find((t) => String(t.id) === templateId);
        if (!template) return;

        const templateItems = (template.content.items ?? []).map((item) => ({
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

    const handleDuplicateLatest = async () => {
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

            onItemsChange(payload.items);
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

    return (
        <Card>
            <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                        <Pill className="h-4 w-4 text-primary" />
                        Recetario dinámico
                    </CardTitle>
                    <CardDescription>
                        Agrega medicamentos manualmente, aplica un combo o repite la última receta.
                    </CardDescription>
                </div>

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
                        onClick={handleDuplicateLatest}
                    >
                        <Copy className="h-3.5 w-3.5" />
                        {duplicating ? 'Cargando...' : 'Repetir última receta'}
                    </Button>

                    <Button type="button" size="sm" onClick={addItem}>
                        <Plus className="h-3.5 w-3.5" />
                        Medicamento
                    </Button>
                </div>
            </CardHeader>

            <CardContent className="space-y-4">
                {feedback && (
                    <div className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs text-teal-800">
                        {feedback}
                    </div>
                )}

                {items.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border py-8 text-center">
                        <p className="text-sm font-medium text-foreground">
                            Sin medicamentos agregados
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Haz clic en «Medicamento», aplica un combo o repite la última receta.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {items.map((item, idx) => (
                            <div
                                key={`rx-${idx}`}
                                className="space-y-2.5 rounded-lg border border-border bg-background/60 p-3"
                            >
                                <div className="grid gap-2.5 sm:grid-cols-12">
                                    <div className="space-y-1 sm:col-span-4">
                                        <Label className="text-xs">Medicamento *</Label>
                                        <Input
                                            value={item.medication}
                                            onChange={(e) =>
                                                updateItem(idx, 'medication', e.target.value)
                                            }
                                            placeholder="Ej. Amoxicilina 500 mg"
                                        />
                                    </div>
                                    <div className="space-y-1 sm:col-span-2">
                                        <Label className="text-xs">Dosis</Label>
                                        <Input
                                            value={item.dosage}
                                            onChange={(e) =>
                                                updateItem(idx, 'dosage', e.target.value)
                                            }
                                            placeholder="1 cápsula"
                                        />
                                    </div>
                                    <div className="space-y-1 sm:col-span-3">
                                        <Label className="text-xs">Frecuencia</Label>
                                        <Input
                                            value={item.frequency}
                                            onChange={(e) =>
                                                updateItem(idx, 'frequency', e.target.value)
                                            }
                                            placeholder="Cada 8 horas"
                                        />
                                    </div>
                                    <div className="space-y-1 sm:col-span-2">
                                        <Label className="text-xs">Duración</Label>
                                        <Input
                                            value={item.duration}
                                            onChange={(e) =>
                                                updateItem(idx, 'duration', e.target.value)
                                            }
                                            placeholder="7 días"
                                        />
                                    </div>
                                    <div className="flex items-end justify-end sm:col-span-1">
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="ghost"
                                            className="h-9 w-9 text-destructive hover:bg-red-50 hover:text-destructive"
                                            onClick={() => removeItem(idx)}
                                            aria-label="Quitar medicamento"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>
                                <Input
                                    value={item.instructions}
                                    onChange={(e) =>
                                        updateItem(idx, 'instructions', e.target.value)
                                    }
                                    placeholder="Indicaciones adicionales (ej. tomar después de las comidas)"
                                />
                            </div>
                        ))}
                    </div>
                )}

                <div className="space-y-1.5">
                    <Label htmlFor="prescription_notes" className="text-xs">
                        Indicaciones generales de la receta
                    </Label>
                    <Textarea
                        id="prescription_notes"
                        value={notes}
                        onChange={(e) => onNotesChange(e.target.value)}
                        placeholder="Recomendaciones generales, signos de alarma, próximo control..."
                        className="min-h-[68px]"
                    />
                </div>
            </CardContent>
        </Card>
    );
}
