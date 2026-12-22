import { useMemo, useState, type FormEvent } from 'react';
import { router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    Download,
    FileCheck2,
    Mail,
    MessageCircle,
    Printer,
    Save,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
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
import type { DoctorClinicInfo, WorkspacePatient } from '@/types';

type PdfDocType =
    | 'prescription'
    | 'medical_report'
    | 'lab_order'
    | 'medical_certificate'
    | 'referral';

interface DocumentDeliveryPanelProps {
    consultationId: number | null;
    patient: WorkspacePatient;
    doctorClinic: DoctorClinicInfo;
    hasUnsavedChanges?: boolean;
    onSaveBeforePdf?: () => void;
    saving?: boolean;
}

const PDF_OPTIONS: { value: PdfDocType; label: string }[] = [
    { value: 'prescription', label: 'Receta médica' },
    { value: 'medical_report', label: 'Informe médico' },
    { value: 'lab_order', label: 'Orden de analíticas / estudios' },
    { value: 'medical_certificate', label: 'Certificado / Licencia médica' },
    { value: 'referral', label: 'Referencia médica' },
];

const COMMON_STUDIES = [
    'Hemograma completo',
    'Glucemia en ayunas',
    'Hemoglobina glicosilada (HbA1c)',
    'Perfil lipídico',
    'Creatinina / Urea',
    'Transaminasas (TGO / TGP)',
    'Examen general de orina',
    'Coprológico',
    'TSH / T4 libre',
    'Vitamina D',
    'Proteína C reactiva (PCR)',
    'Radiografía / Ecografía',
];

function sanitizePhoneForWhatsApp(phone: string | null): string {
    if (!phone) return '';
    return phone.replace(/\D/g, '');
}

export function DocumentDeliveryPanel({
    consultationId,
    patient,
    doctorClinic,
    hasUnsavedChanges = false,
    onSaveBeforePdf,
    saving = false,
}: DocumentDeliveryPanelProps) {
    const [docType, setDocType] = useState<PdfDocType>('prescription');
    const [selectedStudies, setSelectedStudies] = useState<string[]>([
        'Hemograma completo',
        'Glucemia en ayunas',
    ]);
    const [otherStudies, setOtherStudies] = useState('');
    const [labInstructions, setLabInstructions] = useState('');
    const [restDays, setRestDays] = useState(3);
    const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [certificateNotes, setCertificateNotes] = useState('');
    const [referredTo, setReferredTo] = useState('');
    const [urgency, setUrgency] = useState<'normal' | 'urgente'>('normal');
    const [referralReason, setReferralReason] = useState('');
    const [referralError, setReferralError] = useState<string | null>(null);
    const [emailModalOpen, setEmailModalOpen] = useState(false);

    const emailForm = useForm({
        email: patient.email ?? '',
        message: '',
        studies: [] as string[],
        other_studies: '',
        instructions: '',
        rest_days: 3,
        start_date: '',
        certificate_notes: '',
        referred_to: '',
        urgency: 'normal' as 'normal' | 'urgente',
        referral_reason: '',
    });

    const toggleStudy = (study: string) => {
        setSelectedStudies((prev) =>
            prev.includes(study) ? prev.filter((item) => item !== study) : [...prev, study],
        );
    };

    const queryParams = useMemo(() => {
        const params = new URLSearchParams();
        if (docType === 'lab_order') {
            selectedStudies.forEach((s) => params.append('studies[]', s));
            if (otherStudies.trim()) params.set('other_studies', otherStudies.trim());
            if (labInstructions.trim()) params.set('instructions', labInstructions.trim());
        } else if (docType === 'medical_certificate') {
            params.set('rest_days', String(restDays));
            params.set('start_date', startDate);
            if (certificateNotes.trim()) params.set('certificate_notes', certificateNotes.trim());
        } else if (docType === 'referral') {
            if (referredTo.trim()) params.set('referred_to', referredTo.trim());
            params.set('urgency', urgency);
            if (referralReason.trim()) params.set('referral_reason', referralReason.trim());
        }
        return params;
    }, [
        docType,
        selectedStudies,
        otherStudies,
        labInstructions,
        restDays,
        startDate,
        certificateNotes,
        referredTo,
        urgency,
        referralReason,
    ]);

    const previewUrl = useMemo(() => {
        if (!consultationId) return '#';
        const qs = queryParams.toString();
        return `/consultations/${consultationId}/pdf/${docType}${qs ? `?${qs}` : ''}`;
    }, [consultationId, docType, queryParams]);

    const downloadUrl = useMemo(() => {
        if (!consultationId) return '#';
        const params = new URLSearchParams(queryParams);
        params.set('download', '1');
        return `/consultations/${consultationId}/pdf/${docType}?${params.toString()}`;
    }, [consultationId, docType, queryParams]);

    const whatsappUrl = useMemo(() => {
        const docLabel = PDF_OPTIONS.find((opt) => opt.value === docType)?.label ?? 'documento médico';
        const digits = sanitizePhoneForWhatsApp(patient.phone);
        const message = [
            `Hola ${patient.full_name},`,
            `Le saludamos desde ${doctorClinic.clinic_name}.`,
            `${doctorClinic.name} ha emitido su ${docLabel.toLowerCase()}.`,
            docType === 'medical_certificate'
                ? `Indicación: ${restDays} día(s) de reposo desde ${startDate}.`
                : null,
            docType === 'referral' && referredTo.trim()
                ? `Referencia dirigida a: ${referredTo.trim()}.`
                : null,
            'Si desea recibirlo por correo electrónico, confírmenos su dirección.',
        ]
            .filter(Boolean)
            .join(' ');

        const encoded = encodeURIComponent(message);
        return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
    }, [docType, patient.full_name, patient.phone, doctorClinic, restDays, startDate, referredTo]);

    const validateBeforeEmit = (): boolean => {
        if (docType === 'referral' && !referredTo.trim()) {
            setReferralError('Indica la especialidad o servicio destino antes de emitir la referencia.');
            return false;
        }
        setReferralError(null);
        return true;
    };

    const openEmailModal = () => {
        if (!validateBeforeEmit()) return;
        emailForm.setData({
            email: patient.email ?? '',
            message: '',
            studies: selectedStudies,
            other_studies: otherStudies,
            instructions: labInstructions,
            rest_days: restDays,
            start_date: startDate,
            certificate_notes: certificateNotes,
            referred_to: referredTo,
            urgency,
            referral_reason: referralReason,
        });
        emailForm.clearErrors();
        setEmailModalOpen(true);
    };

    const scheduleTimelineRefresh = () => {
        window.setTimeout(() => {
            router.reload({ only: ['timelineGeneratedDocuments'] });
        }, 1200);
    };

    const handleSendEmail = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!consultationId) return;

        emailForm.post(`/consultations/${consultationId}/pdf/${docType}/email`, {
            preserveScroll: true,
            onSuccess: () => setEmailModalOpen(false),
        });
    };

    return (
        <Card>
            <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                    <FileCheck2 className="h-4 w-4 text-primary" />
                    Generar y compartir documentos (PDF)
                </CardTitle>
                <CardDescription>
                    Emite PDFs con tu encabezado, folio, código QR, firma y sello; descárgalos o envíalos por correo o WhatsApp.
                </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
                {!consultationId ? (
                    <div className="rounded-lg border border-dashed border-border py-6 text-center text-sm text-muted-foreground">
                        Guarda primero la consulta para habilitar la generación y el envío de PDFs.
                    </div>
                ) : (
                    <>
                        {hasUnsavedChanges && (
                            <div
                                role="status"
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-xs"
                                style={{
                                    borderColor: 'var(--status-pending-border)',
                                    backgroundColor: 'var(--status-pending-bg)',
                                    color: 'var(--status-pending-fg)',
                                }}
                            >
                                <div className="flex items-center gap-2">
                                    <AlertTriangle className="h-4 w-4 shrink-0" />
                                    <span>
                                        Tienes cambios sin guardar. El PDF reflejará la última versión guardada.
                                    </span>
                                </div>
                                {onSaveBeforePdf && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        loading={saving}
                                        onClick={onSaveBeforePdf}
                                        className="h-7 bg-background text-xs"
                                    >
                                        <Save className="h-3.5 w-3.5" />
                                        Guardar ahora
                                    </Button>
                                )}
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <Label htmlFor="pdf_doc_type">Documento a generar</Label>
                            <Select
                                value={docType}
                                onValueChange={(value) => {
                                    setDocType(value as PdfDocType);
                                    setReferralError(null);
                                }}
                            >
                                <SelectTrigger id="pdf_doc_type" className="font-medium">
                                    <SelectValue placeholder="Selecciona un documento..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {PDF_OPTIONS.map((opt) => (
                                        <SelectItem key={opt.value} value={opt.value}>
                                            {opt.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {docType === 'lab_order' && (
                            <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3.5">
                                <p className="text-xs font-semibold text-foreground">
                                    Selecciona analíticas / estudios
                                </p>
                                <div className="grid gap-1.5 sm:grid-cols-2">
                                    {COMMON_STUDIES.map((study) => (
                                        <label
                                            key={study}
                                            className="flex cursor-pointer items-center gap-2 text-xs text-foreground"
                                        >
                                            <input
                                                type="checkbox"
                                                checked={selectedStudies.includes(study)}
                                                onChange={() => toggleStudy(study)}
                                                className="h-3.5 w-3.5 rounded border-input text-primary"
                                            />
                                            {study}
                                        </label>
                                    ))}
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="pdf_other_studies" className="text-xs">
                                        Otros estudios adicionales
                                    </Label>
                                    <Input
                                        id="pdf_other_studies"
                                        value={otherStudies}
                                        onChange={(e) => setOtherStudies(e.target.value)}
                                        placeholder="Separados por coma o nueva línea..."
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="pdf_lab_instructions" className="text-xs">
                                        Indicaciones para el laboratorio
                                    </Label>
                                    <Input
                                        id="pdf_lab_instructions"
                                        value={labInstructions}
                                        onChange={(e) => setLabInstructions(e.target.value)}
                                        placeholder="Ej. Ayuno de 10 horas"
                                    />
                                </div>
                            </div>
                        )}

                        {docType === 'medical_certificate' && (
                            <div className="grid gap-3 rounded-lg border border-border bg-muted/30 p-3.5 sm:grid-cols-2">
                                <div className="space-y-1">
                                    <Label htmlFor="rest_days" className="text-xs">
                                        Días de reposo
                                    </Label>
                                    <Input
                                        id="rest_days"
                                        type="number"
                                        min={1}
                                        max={365}
                                        value={restDays}
                                        onChange={(e) =>
                                            setRestDays(Math.max(1, Number(e.target.value) || 1))
                                        }
                                        className="tabular-nums"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="start_date" className="text-xs">
                                        Fecha de inicio
                                    </Label>
                                    <DatePicker
                                        id="start_date"
                                        value={startDate}
                                        onChange={setStartDate}
                                        clearable={false}
                                    />
                                </div>
                                <div className="space-y-1 sm:col-span-2">
                                    <Label htmlFor="certificate_notes" className="text-xs">
                                        Observaciones (opcional)
                                    </Label>
                                    <Textarea
                                        id="certificate_notes"
                                        value={certificateNotes}
                                        onChange={(e) => setCertificateNotes(e.target.value)}
                                        className="min-h-[60px]"
                                    />
                                </div>
                            </div>
                        )}

                        {docType === 'referral' && (
                            <div className="grid gap-3 rounded-lg border border-border bg-muted/30 p-3.5 sm:grid-cols-3">
                                <div className="space-y-1 sm:col-span-2">
                                    <Label htmlFor="referred_to" className="text-xs">
                                        Especialidad / Servicio destino *
                                    </Label>
                                    <Input
                                        id="referred_to"
                                        value={referredTo}
                                        onChange={(e) => {
                                            setReferredTo(e.target.value);
                                            if (referralError) setReferralError(null);
                                        }}
                                        placeholder="Ej. Cardiología — Dr. Pérez"
                                    />
                                    {referralError && (
                                        <p className="text-xs text-destructive">{referralError}</p>
                                    )}
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="ref_urgency" className="text-xs">
                                        Prioridad
                                    </Label>
                                    <Select
                                        value={urgency}
                                        onValueChange={(value) =>
                                            setUrgency(value as 'normal' | 'urgente')
                                        }
                                    >
                                        <SelectTrigger id="ref_urgency">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="normal">Normal</SelectItem>
                                            <SelectItem value="urgente">Urgente</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-1 sm:col-span-3">
                                    <Label htmlFor="referral_reason" className="text-xs">
                                        Motivo de la referencia
                                    </Label>
                                    <Textarea
                                        id="referral_reason"
                                        value={referralReason}
                                        onChange={(e) => setReferralReason(e.target.value)}
                                        className="min-h-[60px]"
                                    />
                                </div>
                            </div>
                        )}

                        {/* Delivery Buttons */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                            <Button asChild size="sm">
                                <a
                                    href={previewUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => {
                                        if (!validateBeforeEmit()) {
                                            e.preventDefault();
                                            return;
                                        }
                                        scheduleTimelineRefresh();
                                    }}
                                >
                                    <Printer className="h-4 w-4" />
                                    Imprimir / Ver PDF
                                </a>
                            </Button>

                            <Button asChild size="sm" variant="outline">
                                <a
                                    href={downloadUrl}
                                    onClick={(e) => {
                                        if (!validateBeforeEmit()) {
                                            e.preventDefault();
                                            return;
                                        }
                                        scheduleTimelineRefresh();
                                    }}
                                >
                                    <Download className="h-4 w-4" />
                                    Descargar PDF
                                </a>
                            </Button>

                            <Button type="button" size="sm" variant="outline" onClick={openEmailModal}>
                                <Mail className="h-4 w-4" />
                                Enviar por correo
                            </Button>

                            <Button
                                asChild
                                size="sm"
                                variant="outline"
                                className="border-emerald-500/35 text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300"
                            >
                                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                                    <MessageCircle className="h-4 w-4" />
                                    Enviar por WhatsApp
                                </a>
                            </Button>
                        </div>
                    </>
                )}
            </CardContent>

            {/* Email Dialog */}
            <Dialog open={emailModalOpen} onOpenChange={setEmailModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Enviar documento por correo</DialogTitle>
                        <DialogDescription>
                            El PDF se generará y enviará automáticamente en segundo plano.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleSendEmail} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="send_email_to">Correo del destinatario *</Label>
                            <Input
                                id="send_email_to"
                                type="email"
                                required
                                value={emailForm.data.email}
                                onChange={(e) => emailForm.setData('email', e.target.value)}
                                placeholder="paciente@correo.com"
                            />
                            {emailForm.errors.email && (
                                <p className="text-xs text-destructive">{emailForm.errors.email}</p>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="send_email_msg">Mensaje adicional (opcional)</Label>
                            <Textarea
                                id="send_email_msg"
                                value={emailForm.data.message}
                                onChange={(e) => emailForm.setData('message', e.target.value)}
                                placeholder="Indicaciones adicionales para el paciente..."
                                className="min-h-[72px]"
                            />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEmailModalOpen(false)}
                                disabled={emailForm.processing}
                            >
                                Cancelar
                            </Button>
                            <Button type="submit" loading={emailForm.processing}>
                                <Mail className="h-4 w-4" />
                                Enviar correo
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </Card>
    );
}
