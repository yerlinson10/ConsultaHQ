import { useEffect, useState, type FormEvent } from 'react';
import { router } from '@inertiajs/react';
import { Plus, Sparkles, Trash2 } from 'lucide-react';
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
import { RichTextEditor } from '@/components/ui/rich-text-editor';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { TEMPLATE_PLACEHOLDERS } from '@/lib/clinicalData';
import { appendRichText } from '@/lib/richText';
import type {
    MedicalTemplateContent,
    MedicalTemplateItem,
    MedicalTemplateTypeOption,
    MedicalTemplateTypeValue,
    PrescriptionItemDraft,
} from '@/types';

interface MedicalTemplateDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    template?: MedicalTemplateItem | null;
    templateTypes: MedicalTemplateTypeOption[];
}

const EMPTY_RX_ITEM: PrescriptionItemDraft = {
    medication: '',
    dosage: '',
    frequency: '',
    duration: '',
    instructions: '',
};

export function MedicalTemplateDialog({
    open,
    onOpenChange,
    template,
    templateTypes,
}: MedicalTemplateDialogProps) {
    const isEditing = Boolean(template);
    const [type, setType] = useState<MedicalTemplateTypeValue>('consultation_note');
    const [name, setName] = useState('');
    const [processing, setProcessing] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

    // consultation_note fields
    const [chiefComplaint, setChiefComplaint] = useState('');
    const [symptoms, setSymptoms] = useState('');
    const [diagnosis, setDiagnosis] = useState('');
    const [observations, setObservations] = useState('');

    // prescription_combo fields
    const [rxNotes, setRxNotes] = useState('');
    const [rxItems, setRxItems] = useState<PrescriptionItemDraft[]>([{ ...EMPTY_RX_ITEM }]);

    // lab_order fields
    const [studiesText, setStudiesText] = useState('');
    const [labInstructions, setLabInstructions] = useState('');

    useEffect(() => {
        if (!open) return;
        setErrorMsg(null);
        setFieldErrors({});

        if (template) {
            const c = template.content ?? {};
            setType(template.type);
            setName(template.name);
            setChiefComplaint(c.chief_complaint ?? '');
            setSymptoms(c.symptoms ?? '');
            setDiagnosis(c.diagnosis ?? '');
            setObservations(c.observations ?? '');
            setRxNotes(c.notes ?? '');
            setRxItems(
                c.items && c.items.length > 0
                    ? c.items.map((item) => ({
                          medication: item.medication ?? '',
                          dosage: item.dosage ?? '',
                          frequency: item.frequency ?? '',
                          duration: item.duration ?? '',
                          instructions: item.instructions ?? '',
                      }))
                    : [{ ...EMPTY_RX_ITEM }],
            );
            setStudiesText((c.studies ?? []).join('\n'));
            setLabInstructions(c.instructions ?? '');
        } else {
            setType('consultation_note');
            setName('');
            setChiefComplaint('');
            setSymptoms('');
            setDiagnosis('');
            setObservations('');
            setRxNotes('');
            setRxItems([{ ...EMPTY_RX_ITEM }]);
            setStudiesText('');
            setLabInstructions('');
        }
    }, [open, template]);

    const updateRxItem = (idx: number, field: keyof PrescriptionItemDraft, value: string) => {
        setRxItems((prev) =>
            prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item)),
        );
    };

    const insertPlaceholder = (token: string) => {
        setObservations((prev) => appendRichText(prev, token));
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setErrorMsg(null);
        setFieldErrors({});

        let content: MedicalTemplateContent = {};

        if (type === 'consultation_note') {
            content = {
                chief_complaint: chiefComplaint.trim(),
                symptoms: symptoms.trim(),
                diagnosis: diagnosis.trim(),
                observations: observations.trim(),
            };
        } else if (type === 'prescription_combo') {
            const validItems = rxItems.filter((item) => item.medication.trim() !== '');
            if (validItems.length === 0) {
                setErrorMsg('Agrega al menos un medicamento al combo de receta.');
                return;
            }
            content = {
                notes: rxNotes.trim(),
                items: validItems,
            };
        } else if (type === 'lab_order') {
            const studies = studiesText
                .split('\n')
                .map((s) => s.trim())
                .filter(Boolean);
            if (studies.length === 0) {
                setErrorMsg('Indica al menos un estudio de laboratorio (uno por línea).');
                return;
            }
            content = {
                studies,
                instructions: labInstructions.trim(),
            };
        }

        const payload = { type, name: name.trim(), content };
        setProcessing(true);

        const options = {
            preserveScroll: true,
            onFinish: () => setProcessing(false),
            onSuccess: () => onOpenChange(false),
            onError: (errors: Record<string, string>) => {
                setFieldErrors(errors);
                setErrorMsg(Object.values(errors)[0] ?? 'No se pudo guardar la plantilla.');
            },
        };

        if (isEditing && template) {
            router.put(`/templates/${template.id}`, payload as never, options);
        } else {
            router.post('/templates', payload as never, options);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>
                        {isEditing ? 'Editar plantilla médica' : 'Nueva plantilla médica'}
                    </DialogTitle>
                    <DialogDescription>
                        Configura textos reutilizables de informe, combos de receta u órdenes de laboratorio.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {errorMsg && (
                        <div
                            role="alert"
                            className="rounded-lg border px-3 py-2 text-xs font-medium"
                            style={{
                                borderColor: 'var(--status-void-border)',
                                backgroundColor: 'var(--status-void-bg)',
                                color: 'var(--status-void-fg)',
                            }}
                        >
                            {errorMsg}
                        </div>
                    )}

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="tpl_name">Nombre *</Label>
                            <Input
                                id="tpl_name"
                                required
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Ej. Infección respiratoria leve"
                            />
                            {fieldErrors.name && (
                                <p className="text-xs text-destructive">{fieldErrors.name}</p>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="tpl_type">Tipo *</Label>
                            <Select
                                value={type}
                                onValueChange={(value) =>
                                    setType(value as MedicalTemplateTypeValue)
                                }
                            >
                                <SelectTrigger id="tpl_type">
                                    <SelectValue placeholder="Selecciona un tipo..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {templateTypes.map((opt) => (
                                        <SelectItem key={opt.value} value={opt.value}>
                                            {opt.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {type === 'consultation_note' && (
                        <div className="space-y-3.5 rounded-lg border border-border bg-muted/30 p-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="tpl_chief_complaint">Motivo sugerido</Label>
                                <Input
                                    id="tpl_chief_complaint"
                                    value={chiefComplaint}
                                    onChange={(e) => setChiefComplaint(e.target.value)}
                                    placeholder="Ej. Control rutinario de {{paciente_nombre}}"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="tpl_symptoms">Síntomas / Hallazgos</Label>
                                <Textarea
                                    id="tpl_symptoms"
                                    value={symptoms}
                                    onChange={(e) => setSymptoms(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="tpl_diagnosis">Diagnóstico</Label>
                                <RichTextEditor
                                    id="tpl_diagnosis"
                                    value={diagnosis}
                                    onChange={setDiagnosis}
                                    placeholder="Diagnóstico predefinido..."
                                    editorClassName="min-h-[84px]"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <Label htmlFor="tpl_observations">Informe / Observaciones</Label>
                                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                                        <Sparkles className="h-3 w-3 text-primary" />
                                        Insertar variable dinámica:
                                    </span>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {TEMPLATE_PLACEHOLDERS.map((ph) => (
                                        <button
                                            key={ph.token}
                                            type="button"
                                            onClick={() => insertPlaceholder(ph.token)}
                                            className="rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[11px] text-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary"
                                            title={ph.label}
                                        >
                                            {ph.token}
                                        </button>
                                    ))}
                                </div>
                                <RichTextEditor
                                    id="tpl_observations"
                                    value={observations}
                                    onChange={setObservations}
                                    placeholder="Texto del informe, recomendaciones o plan de seguimiento..."
                                    editorClassName="min-h-[120px]"
                                />
                            </div>
                        </div>
                    )}

                    {type === 'prescription_combo' && (
                        <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-4">
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-medium text-foreground">
                                    Medicamentos del combo
                                </span>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                        setRxItems((prev) => [...prev, { ...EMPTY_RX_ITEM }])
                                    }
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                    Agregar
                                </Button>
                            </div>
                            {rxItems.map((item, idx) => (
                                <div
                                    key={`tpl-rx-${idx}`}
                                    className="space-y-2 rounded-md border border-border bg-card p-3"
                                >
                                    <div className="grid gap-2 sm:grid-cols-12">
                                        <div className="sm:col-span-5">
                                            <Label htmlFor={`tpl-rx-med-${idx}`} className="sr-only">
                                                Medicamento {idx + 1}
                                            </Label>
                                            <Input
                                                id={`tpl-rx-med-${idx}`}
                                                value={item.medication}
                                                onChange={(e) =>
                                                    updateRxItem(idx, 'medication', e.target.value)
                                                }
                                                placeholder="Medicamento *"
                                            />
                                        </div>
                                        <div className="sm:col-span-2">
                                            <Label htmlFor={`tpl-rx-dos-${idx}`} className="sr-only">
                                                Dosis {idx + 1}
                                            </Label>
                                            <Input
                                                id={`tpl-rx-dos-${idx}`}
                                                value={item.dosage}
                                                onChange={(e) =>
                                                    updateRxItem(idx, 'dosage', e.target.value)
                                                }
                                                placeholder="Dosis"
                                            />
                                        </div>
                                        <div className="sm:col-span-2">
                                            <Label htmlFor={`tpl-rx-freq-${idx}`} className="sr-only">
                                                Frecuencia {idx + 1}
                                            </Label>
                                            <Input
                                                id={`tpl-rx-freq-${idx}`}
                                                value={item.frequency}
                                                onChange={(e) =>
                                                    updateRxItem(idx, 'frequency', e.target.value)
                                                }
                                                placeholder="Frecuencia"
                                            />
                                        </div>
                                        <div className="sm:col-span-2">
                                            <Label htmlFor={`tpl-rx-dur-${idx}`} className="sr-only">
                                                Duración {idx + 1}
                                            </Label>
                                            <Input
                                                id={`tpl-rx-dur-${idx}`}
                                                value={item.duration}
                                                onChange={(e) =>
                                                    updateRxItem(idx, 'duration', e.target.value)
                                                }
                                                placeholder="Duración"
                                            />
                                        </div>
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="ghost"
                                            className="h-9 w-9 text-destructive hover:bg-destructive/10 sm:col-span-1"
                                            disabled={rxItems.length === 1}
                                            onClick={() =>
                                                setRxItems((prev) =>
                                                    prev.filter((_, i) => i !== idx),
                                                )
                                            }
                                            aria-label={`Quitar medicamento ${idx + 1}`}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                    <Label htmlFor={`tpl-rx-inst-${idx}`} className="sr-only">
                                        Indicaciones medicamento {idx + 1}
                                    </Label>
                                    <Input
                                        id={`tpl-rx-inst-${idx}`}
                                        value={item.instructions}
                                        onChange={(e) =>
                                            updateRxItem(idx, 'instructions', e.target.value)
                                        }
                                        placeholder="Indicaciones"
                                    />
                                </div>
                            ))}
                            <div className="space-y-1.5">
                                <Label htmlFor="tpl_rx_notes">Notas generales</Label>
                                <Textarea
                                    id="tpl_rx_notes"
                                    value={rxNotes}
                                    onChange={(e) => setRxNotes(e.target.value)}
                                    className="min-h-[64px]"
                                />
                            </div>
                        </div>
                    )}

                    {type === 'lab_order' && (
                        <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="tpl_studies">
                                    Estudios solicitados (uno por línea) *
                                </Label>
                                <Textarea
                                    id="tpl_studies"
                                    value={studiesText}
                                    onChange={(e) => setStudiesText(e.target.value)}
                                    placeholder={'Hemograma completo\nGlucemia en ayunas\nPerfil lipídico'}
                                    className="min-h-[100px]"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="tpl_lab_instructions">Indicaciones</Label>
                                <Textarea
                                    id="tpl_lab_instructions"
                                    value={labInstructions}
                                    onChange={(e) => setLabInstructions(e.target.value)}
                                    placeholder="Ej. Acudir con 10 horas de ayuno."
                                    className="min-h-[64px]"
                                />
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
                        <Button type="submit" loading={processing}>
                            {isEditing ? 'Actualizar' : 'Crear plantilla'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
