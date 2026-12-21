import { type FormEvent } from 'react';
import { router, useForm } from '@inertiajs/react';
import { Download, FileText, Printer, RefreshCw, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

interface PatientGeneralReportTabProps {
    patientId: number;
    initialReport: string | null;
    consultationsCount: number;
}

export function PatientGeneralReportTab({
    patientId,
    initialReport,
    consultationsCount,
}: PatientGeneralReportTabProps) {
    const { data, setData, put, processing, errors } = useForm({
        general_report: initialReport ?? '',
    });

    const handleSave = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        put(`/patients/${patientId}/general-report`, {
            preserveScroll: true,
        });
    };

    const handleSync = () => {
        if (
            data.general_report.trim() !== '' &&
            !window.confirm(
                'Esto reconstruirá el informe médico general usando todas las consultas registradas. ¿Deseas continuar?',
            )
        ) {
            return;
        }

        router.post(
            `/patients/${patientId}/general-report/sync`,
            {},
            {
                preserveScroll: true,
                onSuccess: (page) => {
                    const updated = (page.props.patient as { general_report?: string | null } | undefined)
                        ?.general_report;
                    if (typeof updated === 'string') {
                        setData('general_report', updated);
                    }
                },
            },
        );
    };

    const pdfUrl = `/patients/${patientId}/general-report/pdf`;

    return (
        <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <CardTitle className="flex items-center gap-2">
                        <FileText className="h-5 w-5 text-primary" />
                        Informe médico general
                    </CardTitle>
                    <CardDescription>
                        Cada nueva consulta añade automáticamente su resumen aquí. También puedes editarlo manualmente o imprimirlo en PDF.
                    </CardDescription>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={consultationsCount === 0}
                        onClick={handleSync}
                    >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Sincronizar ({consultationsCount})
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

            <CardContent>
                <form onSubmit={handleSave} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="general_report">Contenido del informe general</Label>
                        <Textarea
                            id="general_report"
                            value={data.general_report}
                            onChange={(e) => setData('general_report', e.target.value)}
                            placeholder="El informe se irá completando con cada consulta, o puedes escribir/editar manualmente aquí..."
                            className="min-h-[320px] font-sans text-sm leading-relaxed"
                        />
                        {errors.general_report && (
                            <p className="text-xs text-destructive">{errors.general_report}</p>
                        )}
                    </div>

                    <div className="flex justify-end">
                        <Button type="submit" disabled={processing}>
                            <Save className="h-4 w-4" />
                            {processing ? 'Guardando...' : 'Guardar informe general'}
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}
