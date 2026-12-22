import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import {
    Download,
    Eye,
    FileCheck2,
    FileText,
    Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import type { GeneratedDocumentItem } from '@/types';

interface GeneratedDocumentsTabProps {
    patientId: number;
    documents: GeneratedDocumentItem[];
}

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatMetadataSummary(doc: GeneratedDocumentItem): string | null {
    const meta = doc.metadata ?? {};
    if (doc.type === 'medical_certificate' && meta.rest_days) {
        return `${String(meta.rest_days)} día(s) de reposo`;
    }
    if (doc.type === 'referral' && meta.referred_to) {
        return `Dirigido a: ${String(meta.referred_to)}`;
    }
    if (meta.channel === 'email' && meta.recipient_email) {
        return `Enviado a: ${String(meta.recipient_email)}`;
    }
    return null;
}

export function GeneratedDocumentsTab({ patientId, documents }: GeneratedDocumentsTabProps) {
    const [previewDoc, setPreviewDoc] = useState<GeneratedDocumentItem | null>(null);
    const [typeFilter, setTypeFilter] = useState<'all' | GeneratedDocumentItem['type']>('all');
    const [docToDelete, setDocToDelete] = useState<GeneratedDocumentItem | null>(null);
    const [deleting, setDeleting] = useState(false);

    const filtered =
        typeFilter === 'all' ? documents : documents.filter((d) => d.type === typeFilter);

    const handleDelete = (doc: GeneratedDocumentItem) => {
        setDocToDelete(doc);
    };

    const confirmDelete = () => {
        if (!docToDelete) return;
        setDeleting(true);
        router.delete(`/patients/${patientId}/generated-documents/${docToDelete.id}`, {
            preserveScroll: true,
            onFinish: () => {
                setDeleting(false);
                setDocToDelete(null);
            },
        });
    };

    const filterOptions: Array<{ value: 'all' | GeneratedDocumentItem['type']; label: string }> = [
        { value: 'all', label: 'Todos' },
        { value: 'prescription', label: 'Recetas' },
        { value: 'medical_report', label: 'Informes' },
        { value: 'lab_order', label: 'Analíticas' },
        { value: 'medical_certificate', label: 'Licencias' },
        { value: 'referral', label: 'Referencias' },
    ];

    return (
        <>
            <Card>
                <CardHeader>
                    <CardTitle>Documentos emitidos</CardTitle>
                    <CardDescription>
                        Historial permanente de recetas, órdenes de estudios, licencias y referencias generadas en PDF para este paciente.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex flex-wrap gap-1.5">
                        {filterOptions.map((opt) => {
                            const count =
                                opt.value === 'all'
                                    ? documents.length
                                    : documents.filter((d) => d.type === opt.value).length;
                            return (
                                <Button
                                    key={opt.value}
                                    type="button"
                                    size="sm"
                                    variant={typeFilter === opt.value ? 'default' : 'outline'}
                                    onClick={() => setTypeFilter(opt.value)}
                                >
                                    {opt.label} ({count})
                                </Button>
                            );
                        })}
                    </div>

                    {filtered.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 text-center">
                            <FileCheck2 className="h-8 w-8 text-muted-foreground" />
                            <p className="mt-3 text-sm font-medium text-foreground">
                                No hay documentos emitidos
                            </p>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Cada receta, licencia, orden o referencia generada quedará guardada automáticamente aquí.
                            </p>
                        </div>
                    ) : (
                        <div className="divide-y divide-border rounded-lg border border-border">
                            {filtered.map((doc) => {
                                const summary = formatMetadataSummary(doc);
                                return (
                                    <div
                                        key={doc.id}
                                        className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                                    >
                                        <div className="flex min-w-0 items-start gap-3">
                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                                                <FileText className="h-5 w-5" />
                                            </div>
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <p className="truncate text-sm font-medium text-foreground">
                                                        {doc.title}
                                                    </p>
                                                    <Badge variant="outline">{doc.type_label}</Badge>
                                                </div>
                                                <p className="mt-0.5 text-xs text-muted-foreground">
                                                    {doc.emitted_at
                                                        ? new Date(doc.emitted_at).toLocaleString('es-ES')
                                                        : '—'}{' '}
                                                    · {formatBytes(doc.file_size)} · Por {doc.generator_name}
                                                </p>
                                                {summary && (
                                                    <p className="mt-1 text-xs text-slate-600">{summary}</p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                                            {doc.consultation_id && (
                                                <Button asChild size="sm" variant="ghost">
                                                    <Link href={`/consultations/${doc.consultation_id}`}>
                                                        Ver consulta
                                                    </Link>
                                                </Button>
                                            )}
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() => setPreviewDoc(doc)}
                                            >
                                                <Eye className="h-3.5 w-3.5" />
                                                Ver
                                            </Button>
                                            <Button asChild size="sm" variant="outline">
                                                <a href={doc.download_url}>
                                                    <Download className="h-3.5 w-3.5" />
                                                    Descargar
                                                </a>
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="ghost"
                                                className="text-destructive hover:bg-red-50 hover:text-destructive"
                                                onClick={() => handleDelete(doc)}
                                                aria-label={`Eliminar ${doc.title}`}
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

            <Dialog open={Boolean(previewDoc)} onOpenChange={(open) => !open && setPreviewDoc(null)}>
                <DialogContent className="max-w-4xl">
                    {previewDoc && (
                        <>
                            <DialogHeader>
                                <DialogTitle>{previewDoc.title}</DialogTitle>
                                <DialogDescription>
                                    {previewDoc.type_label} · {formatBytes(previewDoc.file_size)}
                                </DialogDescription>
                            </DialogHeader>
                            <div className="overflow-hidden rounded-lg border border-border bg-slate-100">
                                <iframe
                                    src={previewDoc.preview_url}
                                    title={previewDoc.title}
                                    className="h-[65vh] w-full bg-white"
                                />
                            </div>
                            <DialogFooter>
                                <Button asChild>
                                    <a href={previewDoc.download_url}>
                                        <Download className="h-4 w-4" />
                                        Descargar PDF
                                    </a>
                                </Button>
                            </DialogFooter>
                            <ConfirmDialog
                open={docToDelete !== null}
                onOpenChange={(isOpen) => {
                    if (!isOpen) setDocToDelete(null);
                }}
                title="Eliminar documento emitido"
                description={`¿Deseas eliminar "${docToDelete?.title ?? ''}" del historial del paciente?`}
                confirmLabel="Eliminar"
                loading={deleting}
                onConfirm={confirmDelete}
            />
        </>
                    )}
                </DialogContent>
            </Dialog>
            <ConfirmDialog
                open={docToDelete !== null}
                onOpenChange={(isOpen) => {
                    if (!isOpen) setDocToDelete(null);
                }}
                title="Eliminar documento emitido"
                description={`¿Deseas eliminar "${docToDelete?.title ?? ''}" del historial del paciente?`}
                confirmLabel="Eliminar"
                loading={deleting}
                onConfirm={confirmDelete}
            />
        </>
    );
}
