import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    Calendar,
    ClipboardList,
    FileCheck2,
    FileText,
    Mail,
    MapPin,
    Pencil,
    Phone,
    Shield,
    Stethoscope,
    Trash2,
    User,
    UserRoundPlus,
} from 'lucide-react';
import { AllergyAlertBanner } from '@/components/patients/AllergyAlertBanner';
import { GeneratedDocumentsTab } from '@/components/patients/GeneratedDocumentsTab';
import { PatientConsultationsTab } from '@/components/patients/PatientConsultationsTab';
import { PatientDocumentsTab } from '@/components/patients/PatientDocumentsTab';
import { PatientGeneralReportTab } from '@/components/patients/PatientGeneralReportTab';
import { PatientFormDialog } from '@/components/patients/PatientFormDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AppLayout } from '@/layouts/AppLayout';
import type {
    DocumentCategoryOption,
    GeneratedDocumentItem,
    PatientConsultationSummary,
    PatientDetail,
    PatientDocumentItem,
} from '@/types';

interface PatientShowProps {
    patient: PatientDetail;
    documents: PatientDocumentItem[];
    consultations: PatientConsultationSummary[];
    generatedDocuments: GeneratedDocumentItem[];
    documentCategories: DocumentCategoryOption[];
    can: {
        update: boolean;
        delete: boolean;
        view_clinical: boolean;
        mark_sensitive: boolean;
    };
}

function InfoRow({ label, value, icon: Icon }: { label: string; value: string | null; icon?: typeof Phone }) {
    return (
        <div className="flex items-start gap-2.5">
            {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
            <div>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-sm font-medium text-foreground">{value || '—'}</p>
            </div>
        </div>
    );
}

export default function PatientsShow({
    patient,
    documents,
    consultations,
    generatedDocuments,
    documentCategories,
    can,
}: PatientShowProps) {
    const [editOpen, setEditOpen] = useState(false);

    const handleDelete = () => {
        if (
            !window.confirm(
                `¿Eliminar al paciente ${patient.full_name}? Podrás restaurarlo más adelante desde base de datos.`,
            )
        ) {
            return;
        }
        router.delete(`/patients/${patient.id}`);
    };

    return (
        <AppLayout
            title={patient.full_name}
            subtitle={`Cédula / ID: ${patient.document_id ?? 'Sin registrar'}`}
            actions={
                <div className="flex items-center gap-2">
                    <Button asChild size="sm" variant="outline">
                        <Link href="/patients">
                            <ArrowLeft className="h-4 w-4" />
                            <span className="hidden sm:inline">Directorio</span>
                        </Link>
                    </Button>
                    {can.view_clinical && (
                        <Button asChild size="sm" variant="outline">
                            <Link href={`/patients/${patient.id}/consultations/create`}>
                                <Stethoscope className="h-4 w-4" />
                                <span className="hidden sm:inline">Nueva consulta</span>
                            </Link>
                        </Button>
                    )}
                    {can.update && (
                        <Button size="sm" onClick={() => setEditOpen(true)}>
                            <Pencil className="h-4 w-4" />
                            <span className="hidden sm:inline">Editar</span>
                        </Button>
                    )}
                    {can.delete && (
                        <Button
                            size="sm"
                            variant="destructive"
                            onClick={handleDelete}
                            aria-label="Eliminar paciente"
                        >
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    )}
                </div>
            }
        >
            <Head title={patient.full_name} />

            <div className="space-y-5">
                {/* Banner fijo de Alertas Críticas cuando allergies no está vacío */}
                <AllergyAlertBanner allergies={patient.allergies} />

                <Tabs defaultValue="general">
                    <TabsList>
                        <TabsTrigger value="general">
                            <User className="h-4 w-4" />
                            Datos generales
                        </TabsTrigger>
                        {can.view_clinical && (
                            <TabsTrigger value="consultations">
                                <ClipboardList className="h-4 w-4" />
                                Consultas ({consultations.length})
                            </TabsTrigger>
                        )}
                        {can.view_clinical && (
                            <TabsTrigger value="general_report">
                                <FileText className="h-4 w-4" />
                                Informe médico
                            </TabsTrigger>
                        )}
                        <TabsTrigger value="documents">
                            <FileText className="h-4 w-4" />
                            Documentos externos ({documents.length})
                        </TabsTrigger>
                        {can.view_clinical && (
                            <TabsTrigger value="emitted">
                                <FileCheck2 className="h-4 w-4" />
                                Documentos emitidos ({generatedDocuments.length})
                            </TabsTrigger>
                        )}
                    </TabsList>

                    <TabsContent value="general" className="space-y-4">
                        <div className="grid gap-4 lg:grid-cols-2">
                            <Card>
                                <CardHeader>
                                    <CardTitle>Información demográfica</CardTitle>
                                    <CardDescription>
                                        Datos de contacto e identificación del paciente.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="grid gap-4 sm:grid-cols-2">
                                    <InfoRow
                                        label="Cédula / ID"
                                        value={patient.document_id}
                                        icon={Shield}
                                    />
                                    <InfoRow
                                        label="Fecha de nacimiento"
                                        value={patient.birth_date}
                                        icon={Calendar}
                                    />
                                    <InfoRow label="Teléfono" value={patient.phone} icon={Phone} />
                                    <InfoRow label="Correo" value={patient.email} icon={Mail} />
                                    <div className="sm:col-span-2">
                                        <InfoRow
                                            label="Dirección"
                                            value={patient.address}
                                            icon={MapPin}
                                        />
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader>
                                    <CardTitle>Seguro y contacto de emergencia</CardTitle>
                                    <CardDescription>
                                        Información administrativa para admisión y facturación.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="grid gap-4 sm:grid-cols-2">
                                    <InfoRow
                                        label="ARS / Seguro"
                                        value={patient.insurance_provider}
                                        icon={Shield}
                                    />
                                    <InfoRow
                                        label="N.º de afiliado / póliza"
                                        value={patient.insurance_number}
                                    />
                                    <InfoRow
                                        label="Contacto de emergencia"
                                        value={patient.emergency_contact_name}
                                        icon={UserRoundPlus}
                                    />
                                    <InfoRow
                                        label="Teléfono de emergencia"
                                        value={patient.emergency_contact_phone}
                                        icon={Phone}
                                    />
                                </CardContent>
                            </Card>
                        </div>

                        {can.view_clinical && (
                            <Card>
                                <CardHeader>
                                    <CardTitle>Antecedentes rápidos</CardTitle>
                                    <CardDescription>
                                        Nota clínica resumida del paciente.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    {patient.background_notes ? (
                                        <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                                            {patient.background_notes}
                                        </p>
                                    ) : (
                                        <p className="text-sm text-muted-foreground">
                                            Sin antecedentes registrados todavía.
                                        </p>
                                    )}
                                </CardContent>
                            </Card>
                        )}
                    </TabsContent>

                    {can.view_clinical && (
                        <TabsContent value="consultations">
                            <PatientConsultationsTab
                                patientId={patient.id}
                                consultations={consultations}
                            />
                        </TabsContent>
                    )}
                    {can.view_clinical && (
                        <TabsContent value="general_report">
                            <PatientGeneralReportTab
                                patientId={patient.id}
                                initialReport={patient.general_report}
                                initialVersion={patient.general_report_version}
                                updatedAt={patient.general_report_updated_at}
                                updatedByName={patient.general_report_updated_by_name}
                                unsyncedConsultationsCount={patient.unsynced_consultations_count}
                                consultations={consultations}
                            />
                        </TabsContent>
                    )}
                    <TabsContent value="documents">
                        <PatientDocumentsTab
                            patientId={patient.id}
                            documents={documents}
                            categories={documentCategories}
                            canMarkSensitive={can.mark_sensitive}
                        />
                    </TabsContent>
                    {can.view_clinical && (
                        <TabsContent value="emitted">
                            <GeneratedDocumentsTab
                                patientId={patient.id}
                                documents={generatedDocuments}
                            />
                        </TabsContent>
                    )}
                </Tabs>
            </div>

            <PatientFormDialog
                open={editOpen}
                onOpenChange={setEditOpen}
                patient={patient}
                canViewClinical={can.view_clinical}
            />
        </AppLayout>
    );
}
