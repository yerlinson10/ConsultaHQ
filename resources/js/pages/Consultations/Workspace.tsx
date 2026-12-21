import { useState, type FormEvent } from 'react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2, Save, Stethoscope } from 'lucide-react';
import { ClinicalTimelinePanel } from '@/components/consultations/ClinicalTimelinePanel';
import { DocumentDeliveryPanel } from '@/components/consultations/DocumentDeliveryPanel';
import { PrescriptionBuilder } from '@/components/consultations/PrescriptionBuilder';
import { AllergyAlertBanner } from '@/components/patients/AllergyAlertBanner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { RichTextEditor } from '@/components/ui/rich-text-editor';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { AppLayout } from '@/layouts/AppLayout';
import { appendRichText } from '@/lib/richText';
import type {
    ActiveConsultationData,
    ConsultationTimelineItem,
    DoctorClinicInfo,
    GeneratedDocumentItem,
    MedicalTemplateItem,
    PatientDocumentItem,
    PrescriptionItemDraft,
    SharedPageProps,
    WorkspacePatient,
} from '@/types';

interface WorkspaceProps {
    patient: WorkspacePatient;
    doctorClinic: DoctorClinicInfo;
    appointment: {
        id: number;
        scheduled_at: string | null;
        status: string;
        status_label: string;
        reason: string | null;
    } | null;
    consultation: ActiveConsultationData | null;
    timelineConsultations: ConsultationTimelineItem[];
    timelineDocuments: PatientDocumentItem[];
    timelineGeneratedDocuments: GeneratedDocumentItem[];
    noteTemplates: MedicalTemplateItem[];
    prescriptionTemplates: MedicalTemplateItem[];
    hasPreviousPrescription: boolean;
}

export default function ConsultationWorkspace({
    patient,
    doctorClinic,
    appointment,
    consultation,
    timelineConsultations,
    timelineDocuments,
    timelineGeneratedDocuments,
    noteTemplates,
    prescriptionTemplates,
    hasPreviousPrescription,
}: WorkspaceProps) {
    const { flash } = usePage<SharedPageProps>().props;
    const [selectedNoteTemplate, setSelectedNoteTemplate] = useState('');

    const isEditing = Boolean(consultation);

    const { data, setData, post, put, transform, processing, errors } = useForm<{
        appointment_id: number | null;
        patient_id: number;
        chief_complaint: string;
        symptoms: string;
        diagnosis: string;
        observations: string;
        prescription_notes: string;
        prescription_items: PrescriptionItemDraft[];
        complete_appointment: boolean;
    }>({
        appointment_id: consultation?.appointment_id ?? appointment?.id ?? null,
        patient_id: patient.id,
        chief_complaint: consultation?.chief_complaint ?? appointment?.reason ?? '',
        symptoms: consultation?.symptoms ?? '',
        diagnosis: consultation?.diagnosis ?? '',
        observations: consultation?.observations ?? '',
        prescription_notes: consultation?.prescription_notes ?? '',
        prescription_items: consultation?.prescription_items ?? [],
        complete_appointment: false,
    });

    const applyNoteTemplate = (templateId: string) => {
        setSelectedNoteTemplate(templateId);
        const tpl = noteTemplates.find((t) => String(t.id) === templateId);
        if (!tpl) return;

        const c = tpl.content;
        if (tpl.type === 'lab_order') {
            const studies = (c.studies ?? []).filter(Boolean);
            const block = [
                `Orden de laboratorio — ${tpl.name}:`,
                ...studies.map((s) => `- ${s}`),
                c.instructions ? `Indicaciones: ${c.instructions}` : '',
            ]
                .filter(Boolean)
                .join('\n');

            setData('observations', appendRichText(data.observations, block));
        } else {
            setData((prev) => ({
                ...prev,
                chief_complaint: c.chief_complaint || prev.chief_complaint,
                symptoms: c.symptoms ? (prev.symptoms ? `${prev.symptoms}\n${c.symptoms}` : c.symptoms) : prev.symptoms,
                diagnosis: c.diagnosis ? appendRichText(prev.diagnosis, c.diagnosis) : prev.diagnosis,
                observations: c.observations
                    ? appendRichText(prev.observations, c.observations)
                    : prev.observations,
            }));
        }

        setSelectedNoteTemplate('');
    };

    const submitConsultation = (completeAppointment: boolean) => {
        transform((current) => ({
            ...current,
            complete_appointment: completeAppointment,
        }));

        if (isEditing && consultation) {
            put(`/consultations/${consultation.id}`, { preserveScroll: true });
        } else {
            post('/consultations', { preserveScroll: true });
        }
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        submitConsultation(false);
    };

    return (
        <AppLayout
            title={`Consulta — ${patient.full_name}`}
            subtitle={
                appointment
                    ? `Cita: ${appointment.scheduled_at ? new Date(appointment.scheduled_at).toLocaleString('es-ES') : '—'} · ${appointment.status_label}`
                    : `Cédula / ID: ${patient.document_id ?? '—'}`
            }
            actions={
                <Button asChild size="sm" variant="outline">
                    <Link href={appointment ? '/agenda' : `/patients/${patient.id}`}>
                        <ArrowLeft className="h-4 w-4" />
                        <span className="hidden sm:inline">Volver</span>
                    </Link>
                </Button>
            }
        >
            <Head title={`Consulta — ${patient.full_name}`} />

            <div className="space-y-4">
                {/* Banner de alertas de alergias siempre visible arriba */}
                <AllergyAlertBanner allergies={patient.allergies} />

                {flash.success && (
                    <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800">
                        {flash.success}
                    </div>
                )}

                {/* Layout de 2 columnas */}
                <div className="grid gap-5 md:grid-cols-12">
                    {/* Columna izquierda: Formulario de consulta activa + recetario + PDF */}
                    <div className="min-w-0 space-y-4 md:col-span-8">
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <Card>
                            <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <CardTitle className="flex items-center gap-2 text-base">
                                        <Stethoscope className="h-4 w-4 text-primary" />
                                        {isEditing ? 'Editar consulta activa' : 'Nueva consulta clínica'}
                                    </CardTitle>
                                    <CardDescription>
                                        Información médica confidencial.
                                    </CardDescription>
                                </div>

                                {noteTemplates.length > 0 && (
                                    <Select
                                        value={selectedNoteTemplate || ''}
                                        onValueChange={(value) => applyNoteTemplate(value)}
                                    >
                                        <SelectTrigger
                                            aria-label="Aplicar plantilla de informe"
                                            className="h-8 w-64 text-xs font-medium"
                                        >
                                            <SelectValue placeholder="Aplicar plantilla de informe..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {noteTemplates.map((tpl) => (
                                                <SelectItem key={tpl.id} value={String(tpl.id)}>
                                                    [{tpl.type_label}] {tpl.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                )}
                            </CardHeader>

                            <CardContent className="space-y-4">
                                <div className="space-y-1.5">
                                    <Label htmlFor="chief_complaint">Motivo de consulta *</Label>
                                    <Textarea
                                        id="chief_complaint"
                                        required
                                        value={data.chief_complaint}
                                        onChange={(e) => setData('chief_complaint', e.target.value)}
                                        placeholder="Motivo principal referido por el paciente..."
                                        className="min-h-[64px]"
                                    />
                                    {errors.chief_complaint && (
                                        <p className="text-xs text-destructive">
                                            {errors.chief_complaint}
                                        </p>
                                    )}
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="symptoms">Síntomas y hallazgos</Label>
                                    <Textarea
                                        id="symptoms"
                                        value={data.symptoms}
                                        onChange={(e) => setData('symptoms', e.target.value)}
                                        placeholder="Evolución, signos vitales, exploración física..."
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="diagnosis">Diagnóstico</Label>
                                    <RichTextEditor
                                        id="diagnosis"
                                        value={data.diagnosis}
                                        onChange={(nextValue) => setData('diagnosis', nextValue)}
                                        placeholder="Impresión diagnóstica principal y diferenciales..."
                                        editorClassName="min-h-[110px]"
                                    />
                                    {errors.diagnosis && (
                                        <p className="text-xs text-destructive">
                                            {errors.diagnosis}
                                        </p>
                                    )}
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="observations">
                                        Informe médico / Observaciones
                                    </Label>
                                    <RichTextEditor
                                        id="observations"
                                        value={data.observations}
                                        onChange={(nextValue) => setData('observations', nextValue)}
                                        placeholder="Plan de seguimiento, informe médico o estudios solicitados..."
                                        editorClassName="min-h-[180px]"
                                    />
                                    {errors.observations && (
                                        <p className="text-xs text-destructive">
                                            {errors.observations}
                                        </p>
                                    )}
                                </div>
                            </CardContent>
                        </Card>

                        <PrescriptionBuilder
                            patientId={patient.id}
                            excludeConsultationId={consultation?.id ?? null}
                            items={data.prescription_items}
                            notes={data.prescription_notes}
                            onItemsChange={(nextItems) => setData('prescription_items', nextItems)}
                            onNotesChange={(nextNotes) => setData('prescription_notes', nextNotes)}
                            templates={prescriptionTemplates}
                            hasPreviousPrescription={hasPreviousPrescription}
                        />

                        <div className="flex flex-wrap items-center justify-end gap-2">
                            <Button type="submit" disabled={processing} variant={appointment ? 'outline' : 'default'}>
                                <Save className="h-4 w-4" />
                                {processing ? 'Guardando...' : 'Guardar consulta y receta'}
                            </Button>

                            {appointment && appointment.status !== 'completed' && (
                                <Button
                                    type="button"
                                    disabled={processing}
                                    onClick={() => submitConsultation(true)}
                                >
                                    <CheckCircle2 className="h-4 w-4" />
                                    Guardar y finalizar cita
                                </Button>
                            )}
                        </div>
                    </form>

                        <DocumentDeliveryPanel
                            consultationId={consultation?.id ?? null}
                            patient={patient}
                            doctorClinic={doctorClinic}
                        />
                    </div>

                    {/* Columna derecha: Línea de tiempo clínica */}
                    <div className="min-w-0 md:col-span-4">
                        <ClinicalTimelinePanel
                            consultations={timelineConsultations}
                            documents={timelineDocuments}
                            generatedDocuments={timelineGeneratedDocuments}
                            backgroundNotes={patient.background_notes}
                        />
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
