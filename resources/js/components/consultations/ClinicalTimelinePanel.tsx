import { useMemo, useState } from 'react';
import {
    Activity,
    ChevronDown,
    ChevronUp,
    ClipboardList,
    Download,
    Eye,
    FileCheck2,
    FileImage,
    FileText,
    Lock,
    Pill,
    Search,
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
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { sanitizeHtml, stripHtml } from '@/lib/richText';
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

type TimelineEntry =
    | { kind: 'consultation'; sortAt: number; item: ConsultationTimelineItem }
    | { kind: 'generated'; sortAt: number; item: GeneratedDocumentItem }
    | { kind: 'document'; sortAt: number; item: PatientDocumentItem };

function isImageMime(mime: string): boolean {
    return mime.startsWith('image/');
}

function isPdfMime(mime: string): boolean {
    return mime === 'application/pdf';
}

function parseSortTime(iso: string | null | undefined): number {
    if (!iso) return 0;
    const ms = Date.parse(iso);
    return Number.isNaN(ms) ? 0 : ms;
}

export function ClinicalTimelinePanel({
    consultations,
    documents,
    generatedDocuments,
    backgroundNotes,
}: ClinicalTimelinePanelProps) {
    const [search, setSearch] = useState('');
    const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});
    const [previewDoc, setPreviewDoc] = useState<{
        title: string;
        subtitle: string;
        mime_type: string;
        preview_url: string;
        download_url: string;
    } | null>(null);

    const normalizedQuery = search.trim().toLowerCase();

    const filteredConsultations = useMemo(() => {
        if (!normalizedQuery) return consultations;
        return consultations.filter((item) => {
            const haystack = [
                item.chief_complaint,
                item.symptoms,
                stripHtml(item.diagnosis_html ?? item.diagnosis),
                stripHtml(item.observations_html ?? item.observations),
                item.doctor_name,
                ...(item.cie10_codes ?? []).map((c) => `${c.code} ${c.description}`),
                ...item.prescription_items.map((m) => m.medication),
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            return haystack.includes(normalizedQuery);
        });
    }, [consultations, normalizedQuery]);

    const filteredGenerated = useMemo(() => {
        if (!normalizedQuery) return generatedDocuments;
        return generatedDocuments.filter((doc) =>
            `${doc.title} ${doc.type_label} ${doc.generator_name}`
                .toLowerCase()
                .includes(normalizedQuery),
        );
    }, [generatedDocuments, normalizedQuery]);

    const filteredDocuments = useMemo(() => {
        if (!normalizedQuery) return documents;
        return documents.filter((doc) =>
            `${doc.title} ${doc.category_label} ${doc.notes ?? ''}`
                .toLowerCase()
                .includes(normalizedQuery),
        );
    }, [documents, normalizedQuery]);

    const chronologicalAll = useMemo<TimelineEntry[]>(() => {
        const merged: TimelineEntry[] = [
            ...filteredConsultations.map((item) => ({
                kind: 'consultation' as const,
                sortAt: parseSortTime(item.created_at),
                item,
            })),
            ...filteredGenerated.map((item) => ({
                kind: 'generated' as const,
                sortAt: parseSortTime(item.emitted_at),
                item,
            })),
            ...filteredDocuments.map((item) => ({
                kind: 'document' as const,
                sortAt: parseSortTime(item.created_at),
                item,
            })),
        ];

        return merged.sort((a, b) => b.sortAt - a.sortAt);
    }, [filteredConsultations, filteredGenerated, filteredDocuments]);

    const toggleExpand = (id: number) => {
        setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    const renderConsultationCard = (item: ConsultationTimelineItem) => {
        const diagnosisHtml = sanitizeHtml(item.diagnosis_html ?? item.diagnosis);
        const observationsHtml = sanitizeHtml(item.observations_html ?? item.observations);
        const observationsPlain = stripHtml(item.observations_html ?? item.observations);
        const isLongObs = observationsPlain.length > 180;
        const isExpanded = Boolean(expandedIds[item.id]);
        const vitals = item.vital_signs;
        const hasVitals = Boolean(
            vitals &&
                (vitals.bp_systolic ||
                    vitals.heart_rate ||
                    vitals.temperature_c ||
                    vitals.spo2 ||
                    vitals.bmi),
        );

        return (
            <div
                key={`cons-${item.id}`}
                className="space-y-2.5 rounded-lg border border-border bg-card p-3.5"
            >
                <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-primary">
                        <ClipboardList className="h-3.5 w-3.5 shrink-0" />
                        <span>Consulta previa</span>
                        {item.signed_at && (
                            <span
                                className="inline-flex items-center gap-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0 text-[10px] font-medium text-emerald-700 dark:text-emerald-300"
                                title="Consulta firmada"
                            >
                                <Lock className="h-2.5 w-2.5" />
                                Firmada
                            </span>
                        )}
                    </div>
                    <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                        {item.created_at
                            ? new Date(item.created_at).toLocaleDateString('es-DO', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                              })
                            : '—'}
                    </span>
                </div>

                {hasVitals && vitals && (
                    <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2 py-1 text-[11px] tabular-nums text-muted-foreground">
                        <Activity className="h-3 w-3 shrink-0 text-primary" />
                        {vitals.bp_systolic && vitals.bp_diastolic && (
                            <span>
                                PA {vitals.bp_systolic}/{vitals.bp_diastolic}
                            </span>
                        )}
                        {vitals.heart_rate && <span>· FC {vitals.heart_rate}</span>}
                        {vitals.temperature_c && <span>· {vitals.temperature_c}°C</span>}
                        {vitals.spo2 && <span>· SpO₂ {vitals.spo2}%</span>}
                        {vitals.bmi && <span>· IMC {vitals.bmi}</span>}
                    </div>
                )}

                {item.chief_complaint && (
                    <div>
                        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                            Motivo
                        </p>
                        <p className="text-sm text-foreground">{item.chief_complaint}</p>
                    </div>
                )}

                {item.cie10_codes && item.cie10_codes.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                        {item.cie10_codes.map((c) => (
                            <Badge
                                key={`${item.id}-cie-${c.code}`}
                                variant="secondary"
                                className="px-1.5 py-0 text-[10px] font-mono"
                                title={c.description}
                            >
                                {c.code}
                            </Badge>
                        ))}
                    </div>
                )}

                {diagnosisHtml && (
                    <div>
                        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                            Diagnóstico
                        </p>
                        <div
                            className="rich-text-content rich-text-content--compact text-sm font-medium text-foreground"
                            dangerouslySetInnerHTML={{ __html: diagnosisHtml }}
                        />
                    </div>
                )}

                {observationsHtml && (
                    <div className="space-y-1">
                        <div
                            className={`rich-text-content rich-text-content--compact text-xs text-muted-foreground ${
                                isLongObs && !isExpanded ? 'line-clamp-3' : ''
                            }`}
                            dangerouslySetInnerHTML={{ __html: observationsHtml }}
                        />
                        {isLongObs && (
                            <button
                                type="button"
                                onClick={() => toggleExpand(item.id)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                            >
                                {isExpanded ? (
                                    <>
                                        <ChevronUp className="h-3 w-3" />
                                        Mostrar menos
                                    </>
                                ) : (
                                    <>
                                        <ChevronDown className="h-3 w-3" />
                                        Ver informe completo
                                    </>
                                )}
                            </button>
                        )}
                    </div>
                )}

                {item.prescription_items.length > 0 && (
                    <div className="space-y-1 rounded-md border border-primary/20 bg-primary/5 p-2.5">
                        <p className="flex items-center gap-1 text-[11px] font-semibold text-primary">
                            <Pill className="h-3 w-3" />
                            Receta ({item.prescription_items.length})
                        </p>
                        <ul className="space-y-0.5 text-xs text-foreground">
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
    };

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
                            <span className="text-[10px] tabular-nums text-muted-foreground">
                                {new Date(doc.created_at).toLocaleDateString('es-DO')}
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
            className="flex items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/5 p-3"
        >
            <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/15 text-primary">
                    <FileCheck2 className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground">{doc.title}</p>
                    <div className="mt-0.5 flex items-center gap-1.5">
                        <Badge
                            variant="outline"
                            className="border-primary/30 bg-background px-1.5 py-0 text-[10px] text-primary"
                        >
                            {doc.type_label}
                        </Badge>
                        {doc.emitted_at && (
                            <span className="text-[10px] tabular-nums text-muted-foreground">
                                {new Date(doc.emitted_at).toLocaleDateString('es-DO')}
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

    const totalDocs = filteredDocuments.length + filteredGenerated.length;
    const chronologicalDocs = useMemo<
        Array<
            | { kind: 'generated'; sortAt: number; item: GeneratedDocumentItem }
            | { kind: 'document'; sortAt: number; item: PatientDocumentItem }
        >
    >(
        () =>
            [
                ...filteredGenerated.map((item) => ({
                    kind: 'generated' as const,
                    sortAt: parseSortTime(item.emitted_at),
                    item,
                })),
                ...filteredDocuments.map((item) => ({
                    kind: 'document' as const,
                    sortAt: parseSortTime(item.created_at),
                    item,
                })),
            ].sort((a, b) => b.sortAt - a.sortAt),
        [filteredGenerated, filteredDocuments],
    );

    return (
        <>
            <Card className="flex flex-col overflow-hidden lg:max-h-[calc(100dvh-7rem)]">
                <CardHeader className="shrink-0 space-y-2.5 pb-3">
                    <div>
                        <CardTitle className="text-base">Línea de tiempo clínica</CardTitle>
                        <CardDescription>
                            Historial cronológico de consultas, recetas y estudios.
                        </CardDescription>
                    </div>
                    <div className="relative">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Buscar diagnóstico, medicamento, estudio..."
                            aria-label="Buscar en línea de tiempo clínica"
                            className="h-8 pl-8 text-xs"
                        />
                    </div>
                </CardHeader>
                <CardContent className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
                    {backgroundNotes && (
                        <div className="shrink-0 rounded-lg border border-border bg-muted/50 p-3">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                                Antecedentes rápidos
                            </p>
                            <p className="mt-1 whitespace-pre-wrap text-xs text-foreground">
                                {backgroundNotes}
                            </p>
                        </div>
                    )}

                    <Tabs defaultValue="all" className="flex min-h-0 flex-1 flex-col overflow-hidden">
                        <TabsList className="grid w-full shrink-0 grid-cols-3">
                            <TabsTrigger value="all" className="text-xs">
                                Todo ({chronologicalAll.length})
                            </TabsTrigger>
                            <TabsTrigger value="consultations" className="text-xs">
                                Consultas ({filteredConsultations.length})
                            </TabsTrigger>
                            <TabsTrigger value="documents" className="text-xs">
                                Docs ({totalDocs})
                            </TabsTrigger>
                        </TabsList>

                        <div className="mt-3 min-h-0 flex-1 overflow-y-auto pr-1">
                            <TabsContent value="all" className="mt-0 space-y-2.5">
                                {chronologicalAll.length === 0 ? (
                                    <p className="rounded-lg border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
                                        {normalizedQuery
                                            ? 'Sin resultados para tu búsqueda.'
                                            : 'Primera consulta registrada para este paciente.'}
                                    </p>
                                ) : (
                                    chronologicalAll.map((entry) => {
                                        if (entry.kind === 'consultation') {
                                            return renderConsultationCard(entry.item);
                                        }
                                        if (entry.kind === 'generated') {
                                            return renderGeneratedCard(entry.item);
                                        }
                                        return renderDocumentCard(entry.item);
                                    })
                                )}
                            </TabsContent>

                            <TabsContent value="consultations" className="mt-0 space-y-2.5">
                                {filteredConsultations.length === 0 ? (
                                    <p className="rounded-lg border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
                                        {normalizedQuery
                                            ? 'Sin consultas que coincidan.'
                                            : 'Sin consultas anteriores.'}
                                    </p>
                                ) : (
                                    filteredConsultations.map(renderConsultationCard)
                                )}
                            </TabsContent>

                            <TabsContent value="documents" className="mt-0 space-y-2">
                                {chronologicalDocs.length === 0 ? (
                                    <p className="rounded-lg border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
                                        {normalizedQuery
                                            ? 'Sin documentos que coincidan.'
                                            : 'Sin documentos emitidos ni externos.'}
                                    </p>
                                ) : (
                                    chronologicalDocs.map((entry) =>
                                        entry.kind === 'generated'
                                            ? renderGeneratedCard(entry.item)
                                            : renderDocumentCard(entry.item),
                                    )
                                )}
                            </TabsContent>
                        </div>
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
                            <div className="overflow-hidden rounded-lg border border-border bg-muted/40">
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
