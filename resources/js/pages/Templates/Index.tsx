import { useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import { FileText, Pencil, Pill, Plus, TestTube2, Trash2 } from 'lucide-react';
import { MedicalTemplateDialog } from '@/components/templates/MedicalTemplateDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AppLayout } from '@/layouts/AppLayout';
import type {
    MedicalTemplateItem,
    MedicalTemplateTypeOption,
    MedicalTemplateTypeValue,
    SharedPageProps,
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
    const { flash } = usePage<SharedPageProps>().props;
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<MedicalTemplateItem | null>(null);
    const [filterType, setFilterType] = useState<'all' | MedicalTemplateTypeValue>('all');

    const filtered =
        filterType === 'all'
            ? templates
            : templates.filter((t) => t.type === filterType);

    const handleDelete = (template: MedicalTemplateItem) => {
        if (!window.confirm(`¿Eliminar la plantilla "${template.name}"?`)) {
            return;
        }
        router.delete(`/templates/${template.id}`, { preserveScroll: true });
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
        return tpl.content.diagnosis || tpl.content.observations || 'Plantilla de informe médico';
    };

    return (
        <AppLayout
            title="Plantillas"
            subtitle="Informes médicos, combos de receta y órdenes de laboratorio"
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
                {flash.success && (
                    <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800">
                        {flash.success}
                    </div>
                )}

                <Card>
                    <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <CardTitle>Plantillas médicas</CardTitle>
                            <CardDescription>
                                Exclusivo del rol médico. Aplicables directamente durante la consulta.
                            </CardDescription>
                        </div>
                        <Badge variant="clinical">Exclusivo médico</Badge>
                    </CardHeader>
                    <CardContent className="space-y-4">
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

                        {filtered.length === 0 ? (
                            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 text-center">
                                <FileText className="h-8 w-8 text-muted-foreground" />
                                <p className="mt-3 text-sm font-medium text-foreground">
                                    No hay plantillas en esta categoría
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
                                            <div className="flex items-center justify-end gap-1.5 border-t border-border pt-2.5">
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
                                                    className="text-destructive hover:bg-red-50 hover:text-destructive"
                                                    onClick={() => handleDelete(tpl)}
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
        </AppLayout>
    );
}
