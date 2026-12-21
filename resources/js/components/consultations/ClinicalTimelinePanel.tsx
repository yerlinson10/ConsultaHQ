import { useState } from 'react';
import {
    ClipboardList,
    Download,
    Eye,
    FileCheck2,
    FileImage,
    FileText,
    Pill,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toEditorHtml } from '@/lib/richText';
import type {
    ConsultationTimelineItem,
    GeneratedDocumentItem,
    PatientDocumentItem,
} from '@/types';

interface ClinicalTimelinePanelProps {
    consultations: ConsultationTimelineItem[];
    documents: PatientDocumentItem[];
    generatedDocuments: GeneratedDocumentItem[];
    backgroundNotes: string | null;
}

function isImageMime(mime: string): boolean {
    return mime.startsWith('image/');
}

function isPdfMime(mime: string): boolean {
    return mime === 'application/pdf';
}

export function ClinicalTimelinePanel({
    consultations,
    documents,
    generatedDocuments,
    backgroundNotes,
}: ClinicalTimelinePanelProps) {
    const [previewDoc, setPreviewDoc] = useState<{
        title: string;
        subtitle: string;
        mime_type: string;
        preview_url: string;
        download_url: string;
    } | null>(null);

    const renderConsultationCard = (item: ConsultationTimelineItem) => (
        <div
            key={`cons-${item.id}`}
            className="space-y-2.5 rounded-lg border border-border bg-card p-3.5"
        >
            <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-800">
                    <ClipboardList className="h-3.5 w-3.5" />
                    Consulta previa
                </div>
                <span className="text-[11px] text-muted-foreground">
                    {item.created_at
                        ? new Date(item.created_at).toLocaleDateString('es-ES', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                          })
                        : '—'}
                </span>
            </div>

            {item.chief_complaint && (
                <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                        Motivo
                    </p>
                    <p className="text-sm text-foreground">{item.chief_complaint}</p>
                </div>
            )}

            {item.diagnosis && (
                <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                        Diagnóstico
                    </p>
                    <div
                        className="rich-text-content rich-text-content--compact text-sm font-medium text-slate-800"
                        dangerouslySetInnerHTML={{ __html: toEditorHtml(item.diagnosis) }}
                    />
                </div>
            )}

            {item.observations && (
                <div
                    className="rich-text-content rich-text-content--compact line-clamp-3 text-xs text-muted-foreground"
                    dangerouslySetInnerHTML={{ __html: toEditorHtml(item.observations) }}
                />
            )}

            {item.prescription_items.length > 0 && (
                <div className="space-y-1 rounded-md border border-teal-100 bg-teal-50/50 p-2.5">
                    <p className="flex items-center gap-1 text-[11px] font-semibold text-teal-900">
                        <Pill className="h-3 w-3" />
                        Receta ({item.prescription_items.length})
                    </p>
                    <ul className="space-y-0.5 text-xs text-teal-950">
                        {item.prescription_items.map((med, idx) => (
                            <li key={`${item.id}-med-${idx}`} className="truncate">
                                <span className="font-medium">{med.medication}</span>
                                {med.dosage ? ` — ${med.dosage}` : ''}
                                {med.frequency ? `, ${med.frequency}` : ''}
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            <p className="text-[11px] text-muted-foreground">Por {item.doctor_name}</p>
        </div>
    );

    const renderDocumentCard = (doc: PatientDocumentItem) => (
        <div
            key={`doc-${doc.id}`}
            className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card p-3"
        >
            <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-secondary text-primary">
                    {isImageMime(doc.mime_type) ? (
                        <FileImage className="h-4 w-4" />
                    ) : (
                        <FileText className="h-4 w-4" />
                    )}
                </div>
                <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground">{doc.title}</p>
                    <div className="mt-0.5 flex items-center gap-1.5">
                        <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                            {doc.category_label}
                        </Badge>
                        {doc.created_at && (
                            <span className="text-[10px] text-muted-foreground">
                                {new Date(doc.created_at).toLocaleDateString('es-ES')}
                            </span>
                        )}
                    </div>
                </div>
            </div>
            <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 shrink-0 px-2 text-xs"
                onClick={() =>
                    setPreviewDoc({
                        title: doc.title,
                        subtitle: doc.category_label,
                        mime_type: doc.mime_type,
                        preview_url: doc.preview_url,
                        download_url: doc.download_url,
                    })
                }
            >
                <Eye className="h-3.5 w-3.5" />
                Ver
            </Button>
        </div>
    );

    const renderGeneratedCard = (doc: GeneratedDocumentItem) => (
        <div
            key={`gen-${doc.id}`}
            className="flex items-center justify-between gap-2 rounded-lg border border-teal-200 bg-teal-50/40 p-3"
        >
            <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-teal-100 text-primary">
                    <FileCheck2 className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground">{doc.title}</p>
                    <div className="mt-0.5 flex items-center gap-1.5">
                        <Badge variant="outline" className="border-teal-200 bg-white px-1.5 py-0 text-[10px] text-teal-800">
                            {doc.type_label}
                        </Badge>
                        {doc.emitted_at && (
                            <span className="text-[10px] text-muted-foreground">
                                {new Date(doc.emitted_at).toLocaleDateString('es-ES')}
                            </span>
                        )}
                    </div>
                </div>
            </div>
            <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 shrink-0 px-2 text-xs"
                onClick={() =>
                    setPreviewDoc({
                        title: doc.title,
                        subtitle: doc.type_label,
                        mime_type: 'application/pdf',
                        preview_url: doc.preview_url,
                        download_url: doc.download_url,
                    })
                }
            >
                <Eye className="h-3.5 w-3.5" />
                Ver
            </Button>
        </div>
    );

    const totalDocs = documents.length + generatedDocuments.length;

    return (
        <>
            <Card className="flex flex-col md:sticky md:top-0 md:max-h-[calc(100vh-7rem)]">
                <CardHeader className="pb-3">
                    <CardTitle className="text-base">Línea de tiempo clínica</CardTitle>
                    <CardDescription>
                        Consultas previas, recetas y estudios sin salir de la pantalla.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex min-h-0 flex-1 flex-col space-y-3 overflow-y-auto">
                    {backgroundNotes && (
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                                Antecedentes rápidos
                            </p>
                            <p className="mt-1 whitespace-pre-wrap text-xs text-slate-700">
                                {backgroundNotes}
                            </p>
                        </div>
                    )}

                    <Tabs defaultValue="all" className="w-full">
                        <TabsList className="grid w-full grid-cols-3">
                            <TabsTrigger value="all" className="text-xs">
                                Todo
                            </TabsTrigger>
                            <TabsTrigger value="consultations" className="text-xs">
                                Consultas ({consultations.length})
                            </TabsTrigger>
                            <TabsTrigger value="documents" className="text-xs">
                                Docs ({totalDocs})
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="all" className="space-y-3">
                            {consultations.length === 0 && totalDocs === 0 ? (
                                <p className="rounded-lg border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
                                    Primera consulta registrada para este paciente.
                                </p>
                            ) : (
                                <>
                                    {consultations.map(renderConsultationCard)}
                                    {generatedDocuments.map(renderGeneratedCard)}
                                    {documents.map(renderDocumentCard)}
                                </>
                            )}
                        </TabsContent>

                        <TabsContent value="consultations" className="space-y-3">
                            {consultations.length === 0 ? (
                                <p className="rounded-lg border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
                                    Sin consultas anteriores.
                                </p>
                            ) : (
                                consultations.map(renderConsultationCard)
                            )}
                        </TabsContent>

                        <TabsContent value="documents" className="space-y-2">
                            {totalDocs === 0 ? (
                                <p className="rounded-lg border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
                                    Sin documentos emitidos ni externos.
                                </p>
                            ) : (
                                <>
                                    {generatedDocuments.map(renderGeneratedCard)}
                                    {documents.map(renderDocumentCard)}
                                </>
                            )}
                        </TabsContent>
                    </Tabs>
                </CardContent>
            </Card>

            <Dialog open={Boolean(previewDoc)} onOpenChange={(open) => !open && setPreviewDoc(null)}>
                <DialogContent className="max-w-4xl">
                    {previewDoc && (
                        <>
                            <DialogHeader>
                                <DialogTitle>{previewDoc.title}</DialogTitle>
                                <DialogDescription>{previewDoc.subtitle}</DialogDescription>
                            </DialogHeader>
                            <div className="overflow-hidden rounded-lg border border-border bg-slate-100">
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
                                    <div className="p-8 text-center text-sm text-muted-foreground">
                                        Vista previa no disponible para este formato.
                                    </div>
                                )}
                            </div>
                            <DialogFooter>
                                <Button asChild>
                                    <a href={previewDoc.download_url}>
                                        <Download className="h-4 w-4" />
                                        Descargar
                                    </a>
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
