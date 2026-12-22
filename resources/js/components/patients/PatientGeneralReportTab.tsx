import { type FormEvent, useEffect, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    Download,
    FileText,
    GitMerge,
    History,
    Printer,
    RefreshCw,
    RotateCcw,
    Save,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { RichTextEditor } from '@/components/ui/rich-text-editor';
import { sanitizeHtml, toEditorHtml } from '@/lib/richText';
import type { PatientConsultationSummary } from '@/types';

interface PatientGeneralReportTabProps {
    patientId: number;
    initialReport: string | null;
    initialVersion: number;
    updatedAt: string | null;
    updatedByName: string | null;
    unsyncedConsultationsCount: number;
    consultations: PatientConsultationSummary[];
}

interface ReportFormData {
    general_report: string;
    general_report_version: number;
    general_report_conflict?: string;
}

function mergeReportContents(base: string, server: string, local: string): string {
    const baseHtml = toEditorHtml(base);
    const serverHtml = toEditorHtml(server);
    const localHtml = toEditorHtml(local);

    if (serverHtml === localHtml) {
        return serverHtml;
    }

    if (serverHtml === '') {
        return localHtml;
    }

    if (localHtml === '') {
        return serverHtml;
    }

    if (baseHtml !== '' && serverHtml.startsWith(baseHtml) && localHtml.startsWith(baseHtml)) {
        const serverAddition = serverHtml.slice(baseHtml.length).trim();
        const localAddition = localHtml.slice(baseHtml.length).trim();

        return [baseHtml, serverAddition, localAddition].filter(Boolean).join('');
    }

    if (localHtml.includes(serverHtml)) {
        return localHtml;
    }

    if (serverHtml.includes(localHtml)) {
        return serverHtml;
    }

    return `${serverHtml}<hr><h3>Cambios locales por revisar</h3>${localHtml}`;
}

function formatDateTime(iso: string | null): string | null {
    if (!iso) {
        return null;
    }
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) {
        return null;
    }

    return parsed.toLocaleString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

export function PatientGeneralReportTab({
    patientId,
    initialReport,
    initialVersion,
    updatedAt,
    updatedByName,
    unsyncedConsultationsCount,
    consultations,
}: PatientGeneralReportTabProps) {
    const serverReport = toEditorHtml(initialReport);
    const [baseReport, setBaseReport] = useState(serverReport);
    const [syncing, setSyncing] = useState(false);
    const [syncWarning, setSyncWarning] = useState<string | null>(null);
    const [pickerOpen, setPickerOpen] = useState(false);
    const [appendingConsultationId, setAppendingConsultationId] = useState<number | null>(null);

    const { data, setData, put, transform, processing, errors, clearErrors } = useForm<ReportFormData>({
        general_report: serverReport,
        general_report_version: initialVersion,
    });

    const isDirty = toEditorHtml(data.general_report) !== toEditorHtml(baseReport);

    useEffect(() => {
        if (!isDirty) return;
        const onBeforeUnload = (e: BeforeUnloadEvent) => {
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', onBeforeUnload);
        return () => window.removeEventListener('beforeunload', onBeforeUnload);
    }, [isDirty]);
    const hasVersionMismatch = initialVersion !== data.general_report_version;
    const hasConflict = Boolean(errors.general_report_conflict) || (hasVersionMismatch && isDirty);

    useEffect(() => {
        if (initialVersion !== data.general_report_version && !isDirty) {
            setData({
                general_report: serverReport,
                general_report_version: initialVersion,
            });
            setBaseReport(serverReport);
            clearErrors('general_report_conflict');
        }
    }, [initialVersion, serverReport, isDirty, data.general_report_version, setData, clearErrors]);

    const submitWithVersion = (version: number) => {
        setSyncWarning(null);
        transform((current) => ({
            general_report: current.general_report,
            general_report_version: version,
        }));

        put(`/patients/${patientId}/general-report`, {
            preserveScroll: true,
            onSuccess: (page) => {
                const updatedPatient = page.props.patient as
                    | { general_report?: string | null; general_report_version?: number }
                    | undefined;
                const nextReport = toEditorHtml(updatedPatient?.general_report);
                const nextVersion = updatedPatient?.general_report_version ?? version + 1;

                setData({
                    general_report: nextReport,
                    general_report_version: nextVersion,
                });
                setBaseReport(nextReport);
                clearErrors('general_report_conflict');
            },
        });
    };

    const handleSave = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        submitWithVersion(data.general_report_version);
    };

    const handleSync = () => {
        if (isDirty) {
            setSyncWarning(
                'Tienes cambios sin guardar en el informe. Guárdalos primero antes de sincronizar consultas pendientes.',
            );
            return;
        }

        setSyncWarning(null);
        setSyncing(true);

        router.post(
            `/patients/${patientId}/general-report/sync`,
            {},
            {
                preserveScroll: true,
                onSuccess: (page) => {
                    const updatedPatient = page.props.patient as
                        | { general_report?: string | null; general_report_version?: number }
                        | undefined;
                    const nextReport = toEditorHtml(updatedPatient?.general_report ?? serverReport);
                    const nextVersion = updatedPatient?.general_report_version ?? initialVersion;

                    setData({
                        general_report: nextReport,
                        general_report_version: nextVersion,
                    });
                    setBaseReport(nextReport);
                    clearErrors('general_report_conflict');
                },
                onFinish: () => setSyncing(false),
            },
        );
    };

    const handleMergeChanges = () => {
        const merged = mergeReportContents(baseReport, serverReport, data.general_report);
        setData({
            general_report: merged,
            general_report_version: initialVersion,
        });
        setBaseReport(serverReport);
        clearErrors('general_report_conflict');
    };

    const handleLoadLatest = () => {
        setData({
            general_report: serverReport,
            general_report_version: initialVersion,
        });
        setBaseReport(serverReport);
        clearErrors('general_report_conflict');
    };

    const handleForceSaveMine = () => {
        submitWithVersion(initialVersion);
    };

    const handleReappendConsultation = (consultationId: number) => {
        if (isDirty) {
            setSyncWarning(
                'Tienes cambios sin guardar en el informe. Guárdalos primero antes de volver a traer una consulta.',
            );
            setPickerOpen(false);
            return;
        }

        setSyncWarning(null);
        setAppendingConsultationId(consultationId);

        router.post(
            `/patients/${patientId}/general-report/consultations/${consultationId}/append`,
            {},
            {
                preserveScroll: true,
                onSuccess: (page) => {
                    const updatedPatient = page.props.patient as
                        | { general_report?: string | null; general_report_version?: number }
                        | undefined;
                    const nextReport = toEditorHtml(updatedPatient?.general_report ?? serverReport);
                    const nextVersion = updatedPatient?.general_report_version ?? initialVersion;

                    setData({
                        general_report: nextReport,
                        general_report_version: nextVersion,
                    });
                    setBaseReport(nextReport);
                    clearErrors('general_report_conflict');
                    setPickerOpen(false);
                },
                onFinish: () => setAppendingConsultationId(null),
            },
        );
    };

    const pdfUrl = `/patients/${patientId}/general-report/pdf`;
    const formattedUpdatedAt = formatDateTime(updatedAt);

    return (
        <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <CardTitle className="flex items-center gap-2">
                        <FileText className="h-5 w-5 text-primary" />
                        Informe médico general
                    </CardTitle>
                    <CardDescription>
                        Al cerrar una consulta su resumen (incluyendo negritas, listas y formato) se añade
                        automáticamente aquí sin borrar lo que ya existe.
                    </CardDescription>
                    {formattedUpdatedAt && (
                        <p className="mt-1 text-xs text-muted-foreground">
                            Última actualización: {formattedUpdatedAt}
                            {updatedByName ? ` por ${updatedByName}` : ''} · v{initialVersion}
                        </p>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={consultations.length === 0 || syncing || processing}
                        onClick={() => setPickerOpen(true)}
                        title="Vuelve a traer el contenido de cualquier consulta anterior al final del informe"
                    >
                        <History className="h-3.5 w-3.5" />
                        Traer consulta ({consultations.length})
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={unsyncedConsultationsCount === 0 || syncing || processing}
                        onClick={handleSync}
                        title="Añade al final del informe solo las consultas pendientes, sin borrar el contenido actual"
                    >
                        <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                        {unsyncedConsultationsCount > 0
                            ? `Sincronizar pendientes (${unsyncedConsultationsCount})`
                            : 'Sincronizado'}
                    </Button>
                    <Button asChild size="sm" variant="outline">
                        <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                            <Printer className="h-3.5 w-3.5" />
                            Ver / Imprimir PDF
                        </a>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                        <a href={`${pdfUrl}?download=1`}>
                            <Download className="h-3.5 w-3.5" />
                            Descargar
                        </a>
                    </Button>
                </div>
            </CardHeader>

            <CardContent className="space-y-4">
                {syncWarning && (
                    <div className="rounded-lg border border-status-pending-border bg-status-pending-bg px-4 py-3 text-sm text-status-pending-fg">
                        {syncWarning}
                    </div>
                )}

                {hasConflict && (
                    <div className="space-y-3 rounded-lg border border-status-pending-border bg-status-pending-bg p-4 text-sm text-foreground">
                        <div className="flex items-start gap-2.5">
                            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-status-pending-fg" />
                            <div className="space-y-1">
                                <p className="font-semibold text-foreground">Conflicto de edición simultánea</p>
                                <p className="text-status-pending-fg">
                                    {errors.general_report_conflict ??
                                        `El informe fue modificado${updatedByName ? ` por ${updatedByName}` : ''} mientras editabas. Tus cambios locales no se han perdido.`}
                                </p>
                            </div>
                        </div>

                        <div className="space-y-1">
                            <p className="text-xs font-medium text-status-pending-fg">
                                Versión más reciente guardada en el servidor (v{initialVersion}
                                {formattedUpdatedAt ? ` · ${formattedUpdatedAt}` : ''}):
                            </p>
                            {serverReport ? (
                                <div
                                    className="rich-text-content max-h-56 overflow-auto rounded-md border border-border bg-card p-3 text-xs leading-relaxed text-foreground"
                                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(serverReport) }}
                                />
                            ) : (
                                <p className="rounded-md border border-border bg-card p-3 text-xs text-muted-foreground">
                                    (Informe vacío)
                                </p>
                            )}
                        </div>

                        <div className="flex flex-wrap gap-2">
                            <Button type="button" size="sm" onClick={handleMergeChanges}>
                                <GitMerge className="h-3.5 w-3.5" />
                                Combinar ambos cambios
                            </Button>
                            <Button type="button" size="sm" variant="outline" onClick={handleLoadLatest}>
                                <RotateCcw className="h-3.5 w-3.5" />
                                Cargar versión más reciente
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                disabled={processing}
                                onClick={handleForceSaveMine}
                            >
                                <Save className="h-3.5 w-3.5" />
                                Sobrescribir con mi versión
                            </Button>
                        </div>
                    </div>
                )}

                <form onSubmit={handleSave} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="general_report">Contenido del informe general</Label>
                        <RichTextEditor
                            id="general_report"
                            value={data.general_report}
                            onChange={(nextValue) => {
                                setData('general_report', nextValue);
                                if (syncWarning) {
                                    setSyncWarning(null);
                                }
                            }}
                            placeholder="El informe se irá completando automáticamente al cerrar cada consulta, o puedes redactar y dar formato manualmente aquí..."
                            editorClassName="min-h-[340px]"
                        />
                        {errors.general_report && (
                            <p className="text-xs text-destructive">{errors.general_report}</p>
                        )}
                    </div>

                    <div className="flex items-center justify-between gap-3">
                        <p className="text-xs text-muted-foreground">
                            {isDirty ? 'Tienes cambios sin guardar.' : 'Sin cambios pendientes.'}
                        </p>
                        <Button type="submit" disabled={processing || hasConflict}>
                            <Save className="h-4 w-4" />
                            {processing ? 'Guardando...' : 'Guardar informe general'}
                        </Button>
                    </div>
                </form>
            </CardContent>

            <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
                <DialogContent className="max-w-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <History className="h-5 w-5 text-primary" />
                            Traer información de una consulta
                        </DialogTitle>
                        <DialogDescription>
                            Elige cualquier consulta para volver a añadir su contenido completo (con formato)
                            al final del informe, sin borrar lo que ya tienes escrito.
                        </DialogDescription>
                    </DialogHeader>

                    {isDirty && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                            Tienes cambios sin guardar en el informe. Guárdalos primero antes de volver a traer una consulta.
                        </div>
                    )}

                    <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                        {consultations.map((consultation) => {
                            const formattedDate = formatDateTime(consultation.created_at) ?? 'Sin fecha';
                            const isSynced = Boolean(consultation.general_report_synced_at);
                            const isAppending = appendingConsultationId === consultation.id;

                            return (
                                <div
                                    key={consultation.id}
                                    className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-start sm:justify-between"
                                >
                                    <div className="min-w-0 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-sm font-medium text-foreground">
                                                {formattedDate}
                                            </span>
                                            <span className="text-xs text-muted-foreground">
                                                {consultation.doctor_name}
                                            </span>
                                            <Badge variant={isSynced ? 'secondary' : 'outline'}>
                                                {isSynced ? 'Agregada antes' : 'Pendiente'}
                                            </Badge>
                                        </div>
                                        {consultation.chief_complaint && (
                                            <p className="truncate text-xs text-foreground">
                                                <span className="font-medium">Motivo:</span>{' '}
                                                {consultation.chief_complaint}
                                            </p>
                                        )}
                                        {consultation.diagnosis && (
                                            <p className="line-clamp-2 text-xs text-muted-foreground">
                                                <span className="font-medium">Diagnóstico:</span>{' '}
                                                {consultation.diagnosis}
                                            </p>
                                        )}
                                    </div>

                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={isSynced ? 'outline' : 'default'}
                                        disabled={isDirty || appendingConsultationId !== null || processing}
                                        onClick={() => handleReappendConsultation(consultation.id)}
                                        className="shrink-0"
                                    >
                                        <RefreshCw
                                            className={`h-3.5 w-3.5 ${isAppending ? 'animate-spin' : ''}`}
                                        />
                                        {isAppending
                                            ? 'Agregando...'
                                            : isSynced
                                              ? 'Volver a traer'
                                              : 'Agregar'}
                                    </Button>
                                </div>
                            );
                        })}
                    </div>
                </DialogContent>
            </Dialog>
        </Card>
    );
}
