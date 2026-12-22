import { useRef, useState, type FormEvent } from 'react';
import { router, useForm } from '@inertiajs/react';
import {
    Download,
    Eye,
    FileImage,
    FileText,
    Lock,
    LockOpen,
    Trash2,
    Upload,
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
    DocumentCategoryOption,
    DocumentCategoryValue,
    PatientDocumentItem,
} from '@/types';

interface PatientDocumentsTabProps {
    patientId: number;
    documents: PatientDocumentItem[];
    categories: DocumentCategoryOption[];
    canMarkSensitive: boolean;
}

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isImageMime(mime: string): boolean {
    return mime.startsWith('image/');
}

function isPdfMime(mime: string): boolean {
    return mime === 'application/pdf';
}

export function PatientDocumentsTab({
    patientId,
    documents,
    categories,
    canMarkSensitive,
}: PatientDocumentsTabProps) {
    const [uploadOpen, setUploadOpen] = useState(false);
    const [previewDoc, setPreviewDoc] = useState<PatientDocumentItem | null>(null);
    const [categoryFilter, setCategoryFilter] = useState<'all' | DocumentCategoryValue>('all');
    const [docToDelete, setDocToDelete] = useState<PatientDocumentItem | null>(null);
    const [deleting, setDeleting] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const { data, setData, post, processing, errors, reset, clearErrors } = useForm<{
        title: string;
        category: DocumentCategoryValue;
        file: File | null;
        notes: string;
        is_clinical_sensitive: boolean;
    }>({
        title: '',
        category: 'green_cube',
        file: null,
        notes: '',
        is_clinical_sensitive: false,
    });

    const filteredDocuments =
        categoryFilter === 'all'
            ? documents
            : documents.filter((doc) => doc.category === categoryFilter);

    const handleUploadSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        post(`/patients/${patientId}/documents`, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                reset();
                if (fileInputRef.current) {
                    fileInputRef.current.value = '';
                }
                setUploadOpen(false);
            },
        });
    };

    const handleToggleSensitivity = (doc: PatientDocumentItem) => {
        router.patch(
            `/patients/${patientId}/documents/${doc.id}/sensitivity`,
            {},
            { preserveScroll: true },
        );
    };

    const handleDelete = (doc: PatientDocumentItem) => {
        setDocToDelete(doc);
    };

    const confirmDelete = () => {
        if (!docToDelete) return;
        setDeleting(true);
        router.delete(`/patients/${patientId}/documents/${docToDelete.id}`, {
            preserveScroll: true,
            onFinish: () => {
                setDeleting(false);
                setDocToDelete(null);
            },
        });
    };

    return (
        <div className="space-y-4">
            <Card>
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <CardTitle>Documentos externos</CardTitle>
                        <CardDescription>
                            Archivos privados (PDF e imágenes, incluyendo reportes de Green Cube).
                        </CardDescription>
                    </div>
                    <Button
                        type="button"
                        onClick={() => {
                            clearErrors();
                            setUploadOpen(true);
                        }}
                    >
                        <Upload className="h-4 w-4" />
                        Subir documento
                    </Button>
                </CardHeader>
                <CardContent className="space-y-4">
                    {/* Filtro rápido por categoría */}
                    <div className="flex flex-wrap gap-1.5">
                        <Button
                            type="button"
                            size="sm"
                            variant={categoryFilter === 'all' ? 'default' : 'outline'}
                            onClick={() => setCategoryFilter('all')}
                        >
                            Todos ({documents.length})
                        </Button>
                        {categories.map((cat) => {
                            const count = documents.filter((d) => d.category === cat.value).length;
                            return (
                                <Button
                                    key={cat.value}
                                    type="button"
                                    size="sm"
                                    variant={categoryFilter === cat.value ? 'default' : 'outline'}
                                    onClick={() => setCategoryFilter(cat.value)}
                                >
                                    {cat.label} ({count})
                                </Button>
                            );
                        })}
                    </div>

                    {filteredDocuments.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 text-center">
                            <FileText className="h-8 w-8 text-muted-foreground" />
                            <p className="mt-3 text-sm font-medium text-foreground">
                                No hay documentos en esta categoría
                            </p>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Sube resultados de laboratorio, estudios de imagen o reportes de Green Cube.
                            </p>
                        </div>
                    ) : (
                        <div className="divide-y divide-border rounded-lg border border-border">
                            {filteredDocuments.map((doc) => (
                                <div
                                    key={doc.id}
                                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                                >
                                    <div className="flex min-w-0 items-start gap-3">
                                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                                            {isImageMime(doc.mime_type) ? (
                                                <FileImage className="h-5 w-5" />
                                            ) : (
                                                <FileText className="h-5 w-5" />
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <p className="truncate text-sm font-medium text-foreground">
                                                    {doc.title}
                                                </p>
                                                <Badge variant="outline">{doc.category_label}</Badge>
                                                {doc.is_clinical_sensitive && (
                                                    <Badge variant="destructive" className="gap-1">
                                                        <Lock className="h-3 w-3" />
                                                        Sensible
                                                    </Badge>
                                                )}
                                            </div>
                                            <p className="mt-0.5 text-xs text-muted-foreground">
                                                {formatBytes(doc.file_size)} · Subido por {doc.uploader_name}
                                                {doc.created_at
                                                    ? ` · ${new Date(doc.created_at).toLocaleDateString('es-ES')}`
                                                    : ''}
                                            </p>
                                            {doc.notes && (
                                                <p className="mt-1 text-xs text-slate-600">{doc.notes}</p>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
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
                                        {doc.can_toggle_sensitivity && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="ghost"
                                                title={
                                                    doc.is_clinical_sensitive
                                                        ? 'Hacer visible para recepción'
                                                        : 'Marcar como clínico sensible'
                                                }
                                                onClick={() => handleToggleSensitivity(doc)}
                                            >
                                                {doc.is_clinical_sensitive ? (
                                                    <LockOpen className="h-4 w-4 text-teal-700" />
                                                ) : (
                                                    <Lock className="h-4 w-4 text-amber-700" />
                                                )}
                                            </Button>
                                        )}
                                        {doc.can_delete && (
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
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Upload Dialog */}
            <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Subir documento externo</DialogTitle>
                        <DialogDescription>
                            Acepta archivos PDF, JPG, JPEG, PNG o WebP (máx. 10 MB). Se guarda de forma privada.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleUploadSubmit} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="doc_title">Título *</Label>
                            <Input
                                id="doc_title"
                                required
                                value={data.title}
                                onChange={(e) => setData('title', e.target.value)}
                                placeholder="Ej. Hemograma completo — Green Cube"
                            />
                            {errors.title && (
                                <p className="text-xs text-destructive">{errors.title}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="doc_category">Categoría *</Label>
                            <Select
                                value={data.category}
                                onValueChange={(value) =>
                                    setData('category', value as DocumentCategoryValue)
                                }
                            >
                                <SelectTrigger id="doc_category">
                                    <SelectValue placeholder="Selecciona una categoría..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {categories.map((cat) => (
                                        <SelectItem key={cat.value} value={cat.value}>
                                            {cat.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {errors.category && (
                                <p className="text-xs text-destructive">{errors.category}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="doc_file">Archivo (PDF o imagen) *</Label>
                            <Input
                                ref={fileInputRef}
                                id="doc_file"
                                type="file"
                                required
                                accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*"
                                onChange={(e) => setData('file', e.target.files?.[0] ?? null)}
                            />
                            {errors.file && (
                                <p className="text-xs text-destructive">{errors.file}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="doc_notes">Notas (opcional)</Label>
                            <Textarea
                                id="doc_notes"
                                value={data.notes}
                                onChange={(e) => setData('notes', e.target.value)}
                                placeholder="Observaciones del estudio o referencia..."
                            />
                            {errors.notes && (
                                <p className="text-xs text-destructive">{errors.notes}</p>
                            )}
                        </div>

                        {canMarkSensitive && (
                            <label className="flex items-start gap-2.5 rounded-lg border border-status-pending-border bg-status-pending-bg p-3 text-sm cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={data.is_clinical_sensitive}
                                    onChange={(e) =>
                                        setData('is_clinical_sensitive', e.target.checked)
                                    }
                                    className="mt-0.5 h-4 w-4 rounded border-input text-primary focus:ring-ring"
                                />
                                <span>
                                    <span className="font-medium text-foreground">
                                        Documento clínico sensible
                                    </span>
                                    <span className="block text-xs text-muted-foreground">
                                        Si se activa, el rol secretaria no podrá ver, previsualizar ni descargar este archivo.
                                    </span>
                                </span>
                            </label>
                        )}

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setUploadOpen(false)}
                                disabled={processing}
                            >
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={processing}>
                                {processing ? 'Subiendo...' : 'Guardar documento'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Preview Dialog */}
            <Dialog open={Boolean(previewDoc)} onOpenChange={(open) => !open && setPreviewDoc(null)}>
                <DialogContent className="max-w-4xl">
                    {previewDoc && (
                        <>
                            <DialogHeader>
                                <DialogTitle className="flex items-center gap-2 pr-8">
                                    <span>{previewDoc.title}</span>
                                    <Badge variant="outline">{previewDoc.category_label}</Badge>
                                </DialogTitle>
                                <DialogDescription>
                                    {formatBytes(previewDoc.file_size)} · Subido por {previewDoc.uploader_name}
                                </DialogDescription>
                            </DialogHeader>

                            <div className="overflow-hidden rounded-lg border border-border bg-muted/50">
                                {isImageMime(previewDoc.mime_type) ? (
                                    <img
                                        src={previewDoc.preview_url}
                                        alt={previewDoc.title}
                                        className="mx-auto max-h-[65vh] w-auto object-contain"
                                    />
                                ) : isPdfMime(previewDoc.mime_type) ? (
                                    <iframe
                                        src={previewDoc.preview_url}
                                        title={previewDoc.title}
                                        className="h-[65vh] w-full bg-white"
                                    />
                                ) : (
                                    <div className="flex flex-col items-center justify-center p-12 text-center">
                                        <FileText className="h-10 w-10 text-muted-foreground" />
                                        <p className="mt-2 text-sm text-muted-foreground">
                                            Vista previa no disponible para este formato.
                                        </p>
                                    </div>
                                )}
                            </div>

                            <DialogFooter>
                                <Button asChild>
                                    <a href={previewDoc.download_url}>
                                        <Download className="h-4 w-4" />
                                        Descargar archivo
                                    </a>
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </DialogContent>
            </Dialog>

            <ConfirmDialog
                open={docToDelete !== null}
                onOpenChange={(isOpen) => {
                    if (!isOpen) setDocToDelete(null);
                }}
                title="Eliminar documento"
                description={`¿Eliminar permanentemente "${docToDelete?.title ?? ''}"? Esta acción no se puede deshacer.`}
                confirmLabel="Eliminar documento"
                loading={deleting}
                onConfirm={confirmDelete}
            />
        </div>
    );
}
