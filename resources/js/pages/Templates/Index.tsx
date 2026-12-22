import { useMemo, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import {
    Copy,
    Eye,
    FileText,
    Pencil,
    Pill,
    Plus,
    Search,
    TestTube2,
    Trash2,
} from 'lucide-react';
import { MedicalTemplateDialog } from '@/components/templates/MedicalTemplateDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { AppLayout } from '@/layouts/AppLayout';
import { sanitizeHtml, stripHtml } from '@/lib/richText';
import type {
    MedicalTemplateItem,
    MedicalTemplateTypeOption,
    MedicalTemplateTypeValue,
} from '@/types';

interface TemplatesIndexProps {
    templates: MedicalTemplateItem[];
    templateTypes: MedicalTemplateTypeOption[];
}

function getTypeIcon(type: MedicalTemplateTypeValue) {
    switch (type) {
        case 'prescription_combo':
            return Pill;
        case 'lab_order':
            return TestTube2;
        default:
            return FileText;
    }
}

export default function TemplatesIndex({ templates, templateTypes }: TemplatesIndexProps) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<MedicalTemplateItem | null>(null);
    const [previewing, setPreviewing] = useState<MedicalTemplateItem | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<MedicalTemplateItem | null>(null);
    const [filterType, setFilterType] = useState<'all' | MedicalTemplateTypeValue>('all');
    const [search, setSearch] = useState('');

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return templates.filter((t) => {
            if (filterType !== 'all' && t.type !== filterType) return false;
            if (!q) return true;
            const summary = [
                t.name,
                t.type_label,
                stripHtml(t.content.diagnosis),
                stripHtml(t.content.observations),
                t.content.chief_complaint,
                ...(t.content.studies ?? []),
                ...(t.content.items ?? []).map((i) => i.medication),
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            return summary.includes(q);
        });
    }, [templates, filterType, search]);

    const handleConfirmDelete = () => {
        if (!deleteTarget) return;
        router.delete(`/templates/${deleteTarget.id}`, {
            preserveScroll: true,
            onFinish: () => setDeleteTarget(null),
        });
    };

    const handleDuplicate = (tpl: MedicalTemplateItem) => {
        router.post(`/templates/${tpl.id}/duplicate`, {}, { preserveScroll: true });
    };

    const getSummary = (tpl: MedicalTemplateItem): string => {
        if (tpl.type === 'prescription_combo') {
            const count = tpl.content.items?.length ?? 0;
            return `${count} medicamento(s) configurado(s)`;
        }
        if (tpl.type === 'lab_order') {
            const count = tpl.content.studies?.length ?? 0;
            return `${count} estudio(s) incluido(s)`;
        }
        return (
            stripHtml(tpl.content.diagnosis) ||
            stripHtml(tpl.content.observations) ||
            'Plantilla de informe médico'
        );
    };

    return (
        <AppLayout
            title="Plantillas"
            subtitle="Informes médicos con variables dinámicas, combos de receta y órdenes de laboratorio"
            actions={
                <Button
                    size="sm"
                    onClick={() => {
                        setEditing(null);
                        setDialogOpen(true);
                    }}
                >
                    <Plus className="h-4 w-4" />
                    Nueva plantilla
                </Button>
            }
        >
            <Head title="Plantillas" />

            <div className="space-y-4">
                <Card>
                    <CardHeader>
                        <CardTitle>Plantillas médicas</CardTitle>
                        <CardDescription>
                            Aplicables directamente durante la consulta. Admite variables como{' '}
                            <code className="rounded bg-muted px-1 py-0.5 text-[11px]">
                                {'{{paciente_nombre}}'}
                            </code>{' '}
                            o{' '}
                            <code className="rounded bg-muted px-1 py-0.5 text-[11px]">
                                {'{{fecha}}'}
                            </code>
                            .
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex flex-wrap gap-1.5">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={filterType === 'all' ? 'default' : 'outline'}
                                    onClick={() => setFilterType('all')}
                                >
                                    Todas ({templates.length})
                                </Button>
                                {templateTypes.map((opt) => {
                                    const count = templates.filter((t) => t.type === opt.value).length;
                                    return (
                                        <Button
                                            key={opt.value}
                                            type="button"
                                            size="sm"
                                            variant={filterType === opt.value ? 'default' : 'outline'}
                                            onClick={() => setFilterType(opt.value)}
                                        >
                                            {opt.label} ({count})
                                        </Button>
                                    );
                                })}
                            </div>
                            <div className="relative w-full sm:w-64">
                                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Buscar plantilla..."
                                    aria-label="Buscar plantilla médica"
                                    className="pl-9"
                                />
                            </div>
                        </div>

                        {filtered.length === 0 ? (
                            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 text-center">
                                <FileText className="h-8 w-8 text-muted-foreground" />
                                <p className="mt-3 text-sm font-medium text-foreground">
                                    {search.trim()
                                        ? 'No se encontraron plantillas con ese criterio'
                                        : 'No hay plantillas en esta categoría'}
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    Crea informes base, combos de receta o perfiles de laboratorio.
                                </p>
                            </div>
                        ) : (
                            <div className="grid gap-3 md:grid-cols-2">
                                {filtered.map((tpl) => {
                                    const Icon = getTypeIcon(tpl.type);
                                    return (
                                        <div
                                            key={tpl.id}
                                            className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-card p-4"
                                        >
                                            <div className="flex items-start gap-3">
                                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                                                    <Icon className="h-4 w-4" />
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <p className="font-semibold text-foreground">
                                                            {tpl.name}
                                                        </p>
                                                        <Badge variant="outline">
                                                            {tpl.type_label}
                                                        </Badge>
                                                    </div>
                                                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                                                        {getSummary(tpl)}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-border pt-2.5">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => setPreviewing(tpl)}
                                                >
                                                    <Eye className="h-3.5 w-3.5" />
                                                    Ver
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => handleDuplicate(tpl)}
                                                    title="Duplicar plantilla"
                                                >
                                                    <Copy className="h-3.5 w-3.5" />
                                                    Duplicar
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => {
                                                        setEditing(tpl);
                                                        setDialogOpen(true);
                                                    }}
                                                >
                                                    <Pencil className="h-3.5 w-3.5" />
                                                    Editar
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                                    onClick={() => setDeleteTarget(tpl)}
                                                    aria-label={`Eliminar ${tpl.name}`}
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            <MedicalTemplateDialog
                open={dialogOpen}
                onOpenChange={setDialogOpen}
                template={editing}
                templateTypes={templateTypes}
            />

            {/* Preview Dialog */}
            <Dialog open={Boolean(previewing)} onOpenChange={(open) => !open && setPreviewing(null)}>
                <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
                    {previewing && (
                        <>
                            <DialogHeader>
                                <DialogTitle className="flex items-center gap-2">
                                    {previewing.name}
                                    <Badge variant="outline">{previewing.type_label}</Badge>
                                </DialogTitle>
                                <DialogDescription>
                                    Vista previa de solo lectura de la plantilla.
                                </DialogDescription>
                            </DialogHeader>

                            <div className="space-y-4 text-sm">
                                {previewing.type === 'consultation_note' && (
                                    <>
                                        {previewing.content.chief_complaint && (
                                            <div>
                                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                                    Motivo sugerido
                                                </p>
                                                <p className="mt-1 text-foreground">
                                                    {previewing.content.chief_complaint}
                                                </p>
                                            </div>
                                        )}
                                        {previewing.content.symptoms && (
                                            <div>
                                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                                    Síntomas / Hallazgos
                                                </p>
                                                <p className="mt-1 whitespace-pre-wrap text-foreground">
                                                    {previewing.content.symptoms}
                                                </p>
                                            </div>
                                        )}
                                        {previewing.content.diagnosis && (
                                            <div>
                                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                                    Diagnóstico
                                                </p>
                                                <div
                                                    className="rich-text-content mt-1 rounded-lg border border-border bg-muted/30 p-3"
                                                    dangerouslySetInnerHTML={{
                                                        __html: sanitizeHtml(previewing.content.diagnosis),
                                                    }}
                                                />
                                            </div>
                                        )}
                                        {previewing.content.observations && (
                                            <div>
                                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                                    Informe / Observaciones
                                                </p>
                                                <div
                                                    className="rich-text-content mt-1 rounded-lg border border-border bg-muted/30 p-3"
                                                    dangerouslySetInnerHTML={{
                                                        __html: sanitizeHtml(previewing.content.observations),
                                                    }}
                                                />
                                            </div>
                                        )}
                                    </>
                                )}

                                {previewing.type === 'prescription_combo' && (
                                    <>
                                        <div className="space-y-2">
                                            {(previewing.content.items ?? []).map((item, idx) => (
                                                <div
                                                    key={idx}
                                                    className="rounded-lg border border-border bg-muted/30 p-3"
                                                >
                                                    <p className="font-semibold text-foreground">
                                                        {item.medication}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {[item.dosage, item.frequency, item.duration]
                                                            .filter(Boolean)
                                                            .join(' · ') || 'Sin posología predefinida'}
                                                    </p>
                                                    {item.instructions && (
                                                        <p className="mt-1 text-xs text-foreground">
                                                            {item.instructions}
                                                        </p>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                        {previewing.content.notes && (
                                            <div>
                                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                                    Indicaciones generales
                                                </p>
                                                <p className="mt-1 whitespace-pre-wrap text-foreground">
                                                    {previewing.content.notes}
                                                </p>
                                            </div>
                                        )}
                                    </>
                                )}

                                {previewing.type === 'lab_order' && (
                                    <>
                                        <div>
                                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                                Estudios incluidos
                                            </p>
                                            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-foreground">
                                                {(previewing.content.studies ?? []).map((study, idx) => (
                                                    <li key={idx}>{study}</li>
                                                ))}
                                            </ul>
                                        </div>
                                        {previewing.content.instructions && (
                                            <div>
                                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                                    Indicaciones
                                                </p>
                                                <p className="mt-1 whitespace-pre-wrap text-foreground">
                                                    {previewing.content.instructions}
                                                </p>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>

            <ConfirmDialog
                open={Boolean(deleteTarget)}
                onOpenChange={(open) => !open && setDeleteTarget(null)}
                title="Eliminar plantilla médica"
                description={`¿Seguro que deseas eliminar la plantilla «${deleteTarget?.name ?? ''}»? Esta acción no afecta consultas anteriores.`}
                confirmLabel="Eliminar plantilla"
                destructive
                onConfirm={handleConfirmDelete}
            />
        </AppLayout>
    );
}
