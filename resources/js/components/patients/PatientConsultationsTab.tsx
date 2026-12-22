import { Link } from '@inertiajs/react';
import { ClipboardList, ExternalLink, FileText, Lock, Pill, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { PatientConsultationSummary } from '@/types';

interface PatientConsultationsTabProps {
    patientId: number;
    consultations: PatientConsultationSummary[];
}

export function PatientConsultationsTab({
    patientId,
    consultations,
}: PatientConsultationsTabProps) {
    return (
        <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <CardTitle>Historial de consultas</CardTitle>
                    <CardDescription>
                        Todas las consultas clínicas registradas para este paciente.
                    </CardDescription>
                </div>
                <Button asChild size="sm">
                    <Link href={`/patients/${patientId}/consultations/create`}>
                        <Plus className="h-4 w-4" />
                        Nueva consulta
                    </Link>
                </Button>
            </CardHeader>
            <CardContent>
                {consultations.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 text-center">
                        <ClipboardList className="h-8 w-8 text-muted-foreground" />
                        <p className="mt-3 text-sm font-medium text-foreground">
                            Aún no hay consultas registradas
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Crea la primera consulta para registrar diagnósticos, recetas e informes médicos.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {consultations.map((consultation) => (
                            <div
                                key={consultation.id}
                                className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-start sm:justify-between"
                            >
                                <div className="min-w-0 space-y-1.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <p className="text-sm font-semibold text-foreground">
                                            {consultation.chief_complaint || 'Consulta clínica'}
                                        </p>
                                        <Badge variant="outline">
                                            {consultation.created_at
                                                ? new Date(consultation.created_at).toLocaleDateString('es-ES', {
                                                      day: '2-digit',
                                                      month: 'short',
                                                      year: 'numeric',
                                                  })
                                                : '—'}
                                        </Badge>
                                        {consultation.prescription_count > 0 && (
                                            <Badge variant="secondary" className="gap-1">
                                                <Pill className="h-3 w-3" />
                                                {consultation.prescription_count} med.
                                            </Badge>
                                        )}
                                        {consultation.signed_at && (
                                            <Badge variant="clinical" className="gap-1">
                                                <Lock className="h-3 w-3" />
                                                Firmada
                                            </Badge>
                                        )}
                                    </div>
                                    {consultation.cie10_codes && consultation.cie10_codes.length > 0 && (
                                        <div className="flex flex-wrap gap-1">
                                            {consultation.cie10_codes.map((c) => (
                                                <Badge key={c.code} variant="outline" className="font-mono text-[11px]">
                                                    {c.code}{c.description ? ` · ${c.description}` : ''}
                                                </Badge>
                                            ))}
                                        </div>
                                    )}
                                    {consultation.diagnosis && (
                                        <p className="text-xs font-medium text-foreground">
                                            Diagnóstico: {consultation.diagnosis}
                                        </p>
                                    )}
                                    {consultation.observations && (
                                        <p className="line-clamp-2 text-xs text-muted-foreground">
                                            {consultation.observations}
                                        </p>
                                    )}
                                    <p className="text-[11px] text-muted-foreground">
                                        Atendido por {consultation.doctor_name}
                                    </p>
                                </div>

                                <div className="flex shrink-0 flex-wrap items-center gap-2">
                                    <Button asChild size="sm" variant="outline">
                                        <a
                                            href={consultation.report_pdf_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            <FileText className="h-3.5 w-3.5" />
                                            Informe PDF
                                        </a>
                                    </Button>
                                    <Button asChild size="sm">
                                        <Link href={consultation.url}>
                                            <ExternalLink className="h-3.5 w-3.5" />
                                            Abrir
                                        </Link>
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
