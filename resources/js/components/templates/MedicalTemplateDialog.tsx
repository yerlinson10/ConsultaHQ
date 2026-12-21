import { useEffect, useState, type FormEvent } from 'react';
import { router } from '@inertiajs/react';
import { Plus, Trash2 } from 'lucide-react';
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

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setErrorMsg(null);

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
            <DialogContent className="max-w-2xl">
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
                        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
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
                        <div className="space-y-3 rounded-lg border border-border bg-background/60 p-4">
                            <div className="space-y-1">
                                <Label>Motivo sugerido</Label>
                                <Input
                                    value={chiefComplaint}
                                    onChange={(e) => setChiefComplaint(e.target.value)}
                                    placeholder="Ej. Control rutinario"
                                />
                            </div>
                            <div className="space-y-1">
                                <Label>Síntomas / Hallazgos</Label>
                                <Textarea
                                    value={symptoms}
                                    onChange={(e) => setSymptoms(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1">
                                <Label>Diagnóstico</Label>
                                <Input
                                    value={diagnosis}
                                    onChange={(e) => setDiagnosis(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1">
                                <Label>Informe / Observaciones</Label>
                                <Textarea
                                    value={observations}
                                    onChange={(e) => setObservations(e.target.value)}
                                />
                            </div>
                        </div>
                    )}

                    {type === 'prescription_combo' && (
                        <div className="space-y-3 rounded-lg border border-border bg-background/60 p-4">
                            <div className="flex items-center justify-between">
                                <Label>Medicamentos del combo</Label>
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
                                <div key={`tpl-rx-${idx}`} className="space-y-2 rounded-md border border-border bg-card p-3">
                                    <div className="grid gap-2 sm:grid-cols-12">
                                        <Input
                                            className="sm:col-span-5"
                                            value={item.medication}
                                            onChange={(e) =>
                                                updateRxItem(idx, 'medication', e.target.value)
                                            }
                                            placeholder="Medicamento *"
                                        />
                                        <Input
                                            className="sm:col-span-2"
                                            value={item.dosage}
                                            onChange={(e) =>
                                                updateRxItem(idx, 'dosage', e.target.value)
                                            }
                                            placeholder="Dosis"
                                        />
                                        <Input
                                            className="sm:col-span-2"
                                            value={item.frequency}
                                            onChange={(e) =>
                                                updateRxItem(idx, 'frequency', e.target.value)
                                            }
                                            placeholder="Frecuencia"
                                        />
                                        <Input
                                            className="sm:col-span-2"
                                            value={item.duration}
                                            onChange={(e) =>
                                                updateRxItem(idx, 'duration', e.target.value)
                                            }
                                            placeholder="Duración"
                                        />
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="ghost"
                                            className="h-9 w-9 text-destructive sm:col-span-1"
                                            disabled={rxItems.length === 1}
                                            onClick={() =>
                                                setRxItems((prev) =>
                                                    prev.filter((_, i) => i !== idx),
                                                )
                                            }
                                            aria-label="Quitar medicamento"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                    <Input
                                        value={item.instructions}
                                        onChange={(e) =>
                                            updateRxItem(idx, 'instructions', e.target.value)
                                        }
                                        placeholder="Indicaciones"
                                    />
                                </div>
                            ))}
                            <div className="space-y-1">
                                <Label>Notas generales</Label>
                                <Textarea
                                    value={rxNotes}
                                    onChange={(e) => setRxNotes(e.target.value)}
                                    className="min-h-[64px]"
                                />
                            </div>
                        </div>
                    )}

                    {type === 'lab_order' && (
                        <div className="space-y-3 rounded-lg border border-border bg-background/60 p-4">
                            <div className="space-y-1">
                                <Label>Estudios solicitados (uno por línea) *</Label>
                                <Textarea
                                    value={studiesText}
                                    onChange={(e) => setStudiesText(e.target.value)}
                                    placeholder={'Hemograma completo\nGlucemia en ayunas\nPerfil lipídico'}
                                />
                            </div>
                            <div className="space-y-1">
                                <Label>Indicaciones</Label>
                                <Textarea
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
                        <Button type="submit" disabled={processing}>
                            {processing ? 'Guardando...' : isEditing ? 'Actualizar' : 'Crear plantilla'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
