import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    Activity,
    ArrowLeft,
    Calendar,
    ClipboardList,
    Droplets,
    FileCheck2,
    FileText,
    HeartPulse,
    Mail,
    MapPin,
    Pencil,
    Phone,
    Pill,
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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AppLayout } from '@/layouts/AppLayout';
import { formatPatientAge } from '@/lib/clinicalData';
import type {
    DocumentCategoryOption,
    GeneratedDocumentItem,
    InsurerItem,
    PatientConsultationSummary,
    PatientDetail,
    PatientDocumentItem,
    VitalsHistoryPoint,
} from '@/types';

interface PatientShowProps {
    patient: PatientDetail;
    documents: PatientDocumentItem[];
    consultations: PatientConsultationSummary[];
    vitalsHistory?: VitalsHistoryPoint[];
    generatedDocuments: GeneratedDocumentItem[];
    documentCategories: DocumentCategoryOption[];
    insurers?: InsurerItem[];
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
            {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
            <div>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-sm font-medium text-foreground">{value || '—'}</p>
            </div>
        </div>
    );
}

function sexLabel(sex: PatientDetail['sex']): string | null {
    if (sex === 'F') return 'Femenino';
    if (sex === 'M') return 'Masculino';
    if (sex === 'O') return 'Otro';
    return null;
}

export default function PatientsShow({
    patient,
    documents,
    consultations,
    vitalsHistory = [],
    generatedDocuments,
    documentCategories,
    insurers = [],
    can,
}: PatientShowProps) {
    const [editOpen, setEditOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const ageLabel =
        patient.age !== undefined && patient.age !== null
            ? `${patient.age} años`
            : formatPatientAge(patient.birth_date);

    const birthDisplay = patient.birth_date
        ? ageLabel
            ? `${patient.birth_date} (${ageLabel})`
            : patient.birth_date
        : null;

    const handleConfirmDelete = () => {
        setDeleting(true);
        router.delete(`/patients/${patient.id}`, {
            onFinish: () => {
                setDeleting(false);
                setDeleteOpen(false);
            },
        });
    };

    return (
        <AppLayout
            title={patient.full_name}
            subtitle={[
                `Cédula / ID: ${patient.document_id ?? 'Sin registrar'}`,
                ageLabel,
                sexLabel(patient.sex),
                patient.blood_type ? `Tipo ${patient.blood_type}` : null,
            ]
                .filter(Boolean)
                .join(' · ')}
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
                            onClick={() => setDeleteOpen(true)}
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
                <AllergyAlertBanner allergies={patient.allergies} />

                <Tabs defaultValue="general">
                    <TabsList className="w-full sm:w-auto">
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
                                Emitidos ({generatedDocuments.length})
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
                                        label="Fecha de nacimiento y edad"
                                        value={birthDisplay}
                                        icon={Calendar}
                                    />
                                    <InfoRow
                                        label="Sexo"
                                        value={sexLabel(patient.sex)}
                                        icon={User}
                                    />
                                    <InfoRow
                                        label="Tipo de sangre"
                                        value={patient.blood_type ?? null}
                                        icon={Droplets}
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
                            <div className="grid gap-4 lg:grid-cols-2">
                                <Card>
                                    <CardHeader>
                                        <CardTitle className="flex items-center gap-2 text-base">
                                            <HeartPulse className="h-4 w-4 text-primary" />
                                            Problemas crónicos y medicación habitual
                                        </CardTitle>
                                        <CardDescription>
                                            Resumen clínico persistente visible en cada consulta.
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <div>
                                            <p className="mb-1.5 text-xs font-medium text-muted-foreground">
                                                Condiciones crónicas / Diagnósticos activos
                                            </p>
                                            {patient.chronic_conditions && patient.chronic_conditions.length > 0 ? (
                                                <div className="flex flex-wrap gap-1.5">
                                                    {patient.chronic_conditions.map((item) => (
                                                        <Badge key={item} variant="clinical">
                                                            {item}
                                                        </Badge>
                                                    ))}
                                                </div>
                                            ) : (
                                                <p className="text-xs text-muted-foreground">Ninguna registrada.</p>
                                            )}
                                        </div>

                                        <div>
                                            <p className="mb-1.5 text-xs font-medium text-muted-foreground">
                                                Medicación habitual
                                            </p>
                                            {patient.habitual_medications && patient.habitual_medications.length > 0 ? (
                                                <div className="flex flex-wrap gap-1.5">
                                                    {patient.habitual_medications.map((med) => (
                                                        <Badge key={med} variant="secondary" className="gap-1">
                                                            <Pill className="h-3 w-3 text-primary" />
                                                            {med}
                                                        </Badge>
                                                    ))}
                                                </div>
                                            ) : (
                                                <p className="text-xs text-muted-foreground">Sin medicación crónica registrada.</p>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>

                                <Card>
                                    <CardHeader>
                                        <CardTitle className="text-base">Antecedentes rápidos</CardTitle>
                                        <CardDescription>
                                            Nota clínica resumida del paciente.
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent>
                                        {patient.background_notes ? (
                                            <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                                                {patient.background_notes}
                                            </p>
                                        ) : (
                                            <p className="text-sm text-muted-foreground">
                                                Sin antecedentes registrados todavía.
                                            </p>
                                        )}
                                    </CardContent>
                                </Card>
                            </div>
                        )}

                        {/* Longitudinal Vitals History */}
                        {can.view_clinical && vitalsHistory.length > 0 && (
                            <Card>
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2 text-base">
                                        <Activity className="h-4 w-4 text-primary" />
                                        Evolución de signos vitales
                                    </CardTitle>
                                    <CardDescription>
                                        Histórico longitudinal capturado en consultas recientes.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-xs tabular-nums">
                                            <thead className="border-b border-border text-muted-foreground">
                                                <tr>
                                                    <th className="py-2 pr-3 font-medium">Fecha</th>
                                                    <th className="py-2 pr-3 font-medium">PA (mmHg)</th>
                                                    <th className="py-2 pr-3 font-medium">FC (lpm)</th>
                                                    <th className="py-2 pr-3 font-medium">Temp (°C)</th>
                                                    <th className="py-2 pr-3 font-medium">SpO₂ (%)</th>
                                                    <th className="py-2 pr-3 font-medium">Peso (kg)</th>
                                                    <th className="py-2 font-medium">IMC</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-border">
                                                {vitalsHistory.slice(-10).reverse().map((pt) => {
                                                    const v = pt.vital_signs;
                                                    return (
                                                        <tr key={pt.consultation_id}>
                                                            <td className="py-2 pr-3 font-medium text-foreground">{pt.date}</td>
                                                            <td className="py-2 pr-3 text-foreground">
                                                                {v.bp_systolic && v.bp_diastolic
                                                                    ? `${v.bp_systolic}/${v.bp_diastolic}`
                                                                    : '—'}
                                                            </td>
                                                            <td className="py-2 pr-3 text-muted-foreground">{v.heart_rate ?? '—'}</td>
                                                            <td className="py-2 pr-3 text-muted-foreground">{v.temperature_c ?? '—'}</td>
                                                            <td className="py-2 pr-3 text-muted-foreground">{v.spo2 ?? '—'}</td>
                                                            <td className="py-2 pr-3 text-muted-foreground">{v.weight_kg ?? '—'}</td>
                                                            <td className="py-2 font-medium text-primary">{v.bmi ?? '—'}</td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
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
                insurers={insurers}
                canViewClinical={can.view_clinical}
            />

            <ConfirmDialog
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
                title="Eliminar paciente del directorio"
                description={`¿Seguro que deseas retirar a ${patient.full_name} del directorio activo? Sus registros históricos permanecerán archivados de forma segura.`}
                confirmLabel="Eliminar paciente"
                loading={deleting}
                onConfirm={handleConfirmDelete}
            />
        </AppLayout>
    );
}
