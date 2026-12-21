import { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Calendar,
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
import { PatientDocumentsTab } from '@/components/patients/PatientDocumentsTab';
import { PatientFormDialog } from '@/components/patients/PatientFormDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AppLayout } from '@/layouts/AppLayout';
import type {
    DocumentCategoryOption,
    PatientDetail,
    PatientDocumentItem,
    SharedPageProps,
} from '@/types';

interface PatientShowProps {
    patient: PatientDetail;
    documents: PatientDocumentItem[];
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
    documentCategories,
    can,
}: PatientShowProps) {
    const { flash } = usePage<SharedPageProps>().props;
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

                {flash.success && (
                    <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800">
                        {flash.success}
                    </div>
                )}

                <Tabs defaultValue="general">
                    <TabsList>
                        <TabsTrigger value="general">
                            <User className="h-4 w-4" />
                            Datos generales
                        </TabsTrigger>
                        <TabsTrigger value="documents">
                            <FileText className="h-4 w-4" />
                            Documentos externos ({documents.length})
                        </TabsTrigger>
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
                                <CardHeader className="flex flex-row items-center justify-between">
                                    <div>
                                        <CardTitle>Antecedentes rápidos</CardTitle>
                                        <CardDescription>
                                            Nota clínica resumida exclusiva del médico.
                                        </CardDescription>
                                    </div>
                                    <Badge variant="clinical">Acceso clínico</Badge>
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

                    <TabsContent value="documents">
                        <PatientDocumentsTab
                            patientId={patient.id}
                            documents={documents}
                            categories={documentCategories}
                            canMarkSensitive={can.mark_sensitive}
                        />
                    </TabsContent>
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
