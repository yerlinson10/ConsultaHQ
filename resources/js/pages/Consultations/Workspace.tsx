import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    Activity,
    AlertCircle,
    ArrowLeft,
    ArrowUpRight,
    CalendarPlus,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    FilePlus2,
    HeartPulse,
    IdCard,
    Lock,
    Mail,
    Phone,
    Pill,
    RotateCcw,
    Save,
    ShieldCheck,
    Sparkles,
    Stethoscope,
    Wallet,
    X,
} from 'lucide-react';
import { ClinicalTimelinePanel } from '@/components/consultations/ClinicalTimelinePanel';
import { DocumentDeliveryPanel } from '@/components/consultations/DocumentDeliveryPanel';
import { PrescriptionBuilder } from '@/components/consultations/PrescriptionBuilder';
import { AllergyAlertBanner } from '@/components/patients/AllergyAlertBanner';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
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
import { RichTextEditor } from '@/components/ui/rich-text-editor';
import { SearchableSelect } from '@/components/ui/searchable-select';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { AppLayout } from '@/layouts/AppLayout';
import {
    CIE10_CATALOG,
    detectAllergyConflicts,
    formatPatientAge,
} from '@/lib/clinicalData';
import {
    centsToInputValue,
    formatMoney,
    getCurrencySymbol,
    parseMoneyInputToCents,
} from '@/lib/currency';
import {
    getServiceCoverageCents,
    quickCreateInsurer,
    resolvePatientInsurerId,
} from '@/lib/insurers';
import { appendRichText, interpolateTemplatePlaceholders } from '@/lib/richText';
import type {
    ActiveConsultationData,
    Cie10CodeItem,
    ConsultationTimelineItem,
    DoctorClinicInfo,
    GeneratedDocumentItem,
    InsurerItem,
    MedicalServiceItem,
    MedicalTemplateItem,
    PatientDocumentItem,
    PaymentChargeStatus,
    PrescriptionItemDraft,
    RecentMedicationOption,
    VitalSignsData,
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
        medical_service_id?: number | null;
        fee_cents?: number | null;
        discount_cents?: number;
        insurance_coverage_cents?: number;
        insurer_id?: number | null;
        paid_cents?: number;
        balance_cents?: number;
        currency?: string;
        payment_status?: PaymentChargeStatus;
    } | null;
    consultation: ActiveConsultationData | null;
    services?: MedicalServiceItem[];
    insurers?: InsurerItem[];
    defaultCurrency?: string;
    timelineConsultations: ConsultationTimelineItem[];
    timelineDocuments: PatientDocumentItem[];
    timelineGeneratedDocuments: GeneratedDocumentItem[];
    noteTemplates: MedicalTemplateItem[];
    prescriptionTemplates: MedicalTemplateItem[];
    hasPreviousPrescription: boolean;
    recentMedications?: RecentMedicationOption[];
    labStudiesCatalog?: string[];
}

interface SavedDraftPayload {
    savedAt: string;
    chief_complaint: string;
    symptoms: string;
    diagnosis: string;
    observations: string;
    vital_signs: VitalSignsData;
    cie10_codes: Cie10CodeItem[];
    prescription_notes: string;
    prescription_items: PrescriptionItemDraft[];
}

function addDaysToIso(days: number): string {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
}

function computeBmi(weightKg?: number | string | null, heightCm?: number | string | null): number | null {
    const w = Number(weightKg);
    const h = Number(heightCm);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null;
    const m = h / 100;
    const bmi = w / (m * m);
    if (!Number.isFinite(bmi) || bmi <= 0 || bmi > 100) return null;
    return Math.round(bmi * 10) / 10;
}

function bmiCategory(bmi: number): string {
    if (bmi < 18.5) return 'Bajo peso';
    if (bmi < 25) return 'Normal';
    if (bmi < 30) return 'Sobrepeso';
    return 'Obesidad';
}

function bmiTone(bmi: number): 'normal' | 'warn' | 'alert' {
    if (bmi >= 18.5 && bmi < 25) return 'normal';
    if (bmi >= 30 || bmi < 16) return 'alert';
    return 'warn';
}

function sexLabel(sex?: 'M' | 'F' | 'O' | null): string | null {
    if (sex === 'M') return 'Masculino';
    if (sex === 'F') return 'Femenino';
    if (sex === 'O') return 'Otro';
    return null;
}

function getPatientInitials(fullName: string): string {
    return fullName
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('');
}

export default function ConsultationWorkspace({
    patient,
    doctorClinic,
    appointment,
    consultation,
    services = [],
    insurers = [],
    defaultCurrency = 'DOP',
    timelineConsultations,
    timelineDocuments,
    timelineGeneratedDocuments,
    noteTemplates,
    prescriptionTemplates,
    hasPreviousPrescription,
    recentMedications = [],
    labStudiesCatalog,
}: WorkspaceProps) {
    const [selectedNoteTemplate, setSelectedNoteTemplate] = useState('');
    const [availableInsurers, setAvailableInsurers] = useState<InsurerItem[]>(insurers);
    const [allergyOverrideAccepted, setAllergyOverrideAccepted] = useState(false);
    const [signConfirmOpen, setSignConfirmOpen] = useState(false);
    const [signing, setSigning] = useState(false);
    const [pendingDraft, setPendingDraft] = useState<SavedDraftPayload | null>(null);
    const [cie10Selection, setCie10Selection] = useState('');
    const [followUpOpen, setFollowUpOpen] = useState(false);
    const [vitalsExpanded, setVitalsExpanded] = useState(true);
    const [activeSection, setActiveSection] = useState<string>('section-vitals');

    const isEditing = Boolean(consultation);
    const isSigned = Boolean(consultation?.signed_at);
    const draftStorageKey = `consultahq:draft:${
        consultation ? `edit-${consultation.id}` : `new-${patient.id}-${appointment?.id ?? 'free'}`
    }`;

    const initialCurrency = consultation?.currency || appointment?.currency || defaultCurrency;
    const initialServiceId = consultation?.medical_service_id ?? appointment?.medical_service_id ?? null;
    const initialInsurerId = resolvePatientInsurerId(
        insurers,
        consultation?.insurer_id ?? appointment?.insurer_id ?? patient.insurer_id,
        patient.insurance_provider,
    );
    const initialFeeCents = consultation?.fee_cents ?? appointment?.fee_cents ?? null;
    const initialDiscountCents = consultation?.discount_cents ?? appointment?.discount_cents ?? 0;
    const initialInsuranceCents =
        consultation?.insurance_coverage_cents ?? appointment?.insurance_coverage_cents ?? 0;

    const [feeInput, setFeeInput] = useState(centsToInputValue(initialFeeCents));
    const [discountInput, setDiscountInput] = useState(
        initialDiscountCents ? centsToInputValue(initialDiscountCents) : '',
    );
    const [insuranceInput, setInsuranceInput] = useState(
        initialInsuranceCents ? centsToInputValue(initialInsuranceCents) : '',
    );

    const { data, setData, post, put, transform, processing, errors, isDirty, setDefaults } = useForm<{
        appointment_id: number | null;
        patient_id: number;
        chief_complaint: string;
        symptoms: string;
        vital_signs: VitalSignsData;
        diagnosis: string;
        cie10_codes: Cie10CodeItem[];
        observations: string;
        medical_service_id: string;
        insurer_id: string;
        currency: string;
        prescription_notes: string;
        prescription_items: PrescriptionItemDraft[];
        complete_appointment: boolean;
    }>({
        appointment_id: consultation?.appointment_id ?? appointment?.id ?? null,
        patient_id: patient.id,
        chief_complaint: consultation?.chief_complaint ?? appointment?.reason ?? '',
        symptoms: consultation?.symptoms ?? '',
        vital_signs: consultation?.vital_signs ?? {},
        diagnosis: consultation?.diagnosis ?? '',
        cie10_codes: consultation?.cie10_codes ?? [],
        observations: consultation?.observations ?? '',
        medical_service_id: initialServiceId ? String(initialServiceId) : '',
        insurer_id: initialInsurerId,
        currency: initialCurrency,
        prescription_notes: consultation?.prescription_notes ?? '',
        prescription_items: consultation?.prescription_items ?? [],
        complete_appointment: false,
    });

    const addendumForm = useForm({ note: '' });

    const followUpForm = useForm({
        patient_id: String(patient.id),
        doctor_id: doctorClinic.id ? String(doctorClinic.id) : '',
        scheduled_date: addDaysToIso(15),
        scheduled_time: '09:00',
        scheduled_at: '',
        duration_minutes: 30,
        reason: `Control de seguimiento — ${consultation?.chief_complaint || appointment?.reason || 'consulta'}`,
        notes: '',
    });

    const feeInputsDirty =
        feeInput !== centsToInputValue(initialFeeCents) ||
        discountInput !== (initialDiscountCents ? centsToInputValue(initialDiscountCents) : '') ||
        insuranceInput !== (initialInsuranceCents ? centsToInputValue(initialInsuranceCents) : '');

    const hasUnsavedChanges = !isSigned && (isDirty || feeInputsDirty);
    const submittingRef = useRef(false);
    const manualScrollUntilRef = useRef<number>(0);

    // Check localStorage draft on mount
    useEffect(() => {
        if (isSigned) return;
        try {
            const raw = window.localStorage.getItem(draftStorageKey);
            if (!raw) return;
            const parsed = JSON.parse(raw) as SavedDraftPayload;
            if (parsed && typeof parsed.savedAt === 'string') {
                const serverUpdatedAt = consultation?.updated_at
                    ? Date.parse(consultation.updated_at)
                    : 0;
                const draftTime = Date.parse(parsed.savedAt);
                if (!Number.isNaN(draftTime) && draftTime > serverUpdatedAt) {
                    setPendingDraft(parsed);
                }
            }
        } catch {
            // Ignore malformed storage entries
        }
    }, [draftStorageKey, isSigned, consultation?.updated_at]);

    // Autosave draft to localStorage while editing
    useEffect(() => {
        if (!hasUnsavedChanges || isSigned) return;
        const timer = window.setTimeout(() => {
            try {
                const payload: SavedDraftPayload = {
                    savedAt: new Date().toISOString(),
                    chief_complaint: data.chief_complaint,
                    symptoms: data.symptoms,
                    diagnosis: data.diagnosis,
                    observations: data.observations,
                    vital_signs: data.vital_signs,
                    cie10_codes: data.cie10_codes,
                    prescription_notes: data.prescription_notes,
                    prescription_items: data.prescription_items,
                };
                window.localStorage.setItem(draftStorageKey, JSON.stringify(payload));
            } catch {
                // Storage quota exceeded or unavailable
            }
        }, 1200);
        return () => window.clearTimeout(timer);
    }, [
        hasUnsavedChanges,
        isSigned,
        draftStorageKey,
        data.chief_complaint,
        data.symptoms,
        data.diagnosis,
        data.observations,
        data.vital_signs,
        data.cie10_codes,
        data.prescription_notes,
        data.prescription_items,
    ]);

    // Unsaved changes guard (browser unload + Inertia navigation)
    useEffect(() => {
        if (!hasUnsavedChanges) return;

        const handleBeforeUnload = (event: BeforeUnloadEvent) => {
            if (submittingRef.current) return;
            event.preventDefault();
            event.returnValue = '';
        };

        window.addEventListener('beforeunload', handleBeforeUnload);
        const removeInertiaListener = router.on('before', (event) => {
            if (submittingRef.current) return true;
            if (event.detail.visit.method !== 'get') return true;
            return window.confirm(
                'Tienes cambios clínicos sin guardar en esta consulta. ¿Seguro que deseas salir?',
            );
        });

        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
            removeInertiaListener();
        };
    }, [hasUnsavedChanges]);

    const allergyConflicts = useMemo(
        () =>
            detectAllergyConflicts(
                patient.allergies,
                data.prescription_items.map((i) => i.medication).filter(Boolean),
            ),
        [patient.allergies, data.prescription_items],
    );

    const hasUnacknowledgedAllergyConflict =
        allergyConflicts.length > 0 && !allergyOverrideAccepted;

    const computedBmi = useMemo(
        () => computeBmi(data.vital_signs.weight_kg, data.vital_signs.height_cm),
        [data.vital_signs.weight_kg, data.vital_signs.height_cm],
    );

    const vitalsAnalysis = useMemo(() => {
        const sys = Number(data.vital_signs.bp_systolic);
        const dia = Number(data.vital_signs.bp_diastolic);
        const hr = Number(data.vital_signs.heart_rate);
        const rr = Number(data.vital_signs.respiratory_rate);
        const temp = Number(data.vital_signs.temperature_c);
        const spo2 = Number(data.vital_signs.spo2);

        const flags = {
            bpSys: Boolean(sys && (sys >= 140 || sys < 90)),
            bpDia: Boolean(dia && (dia >= 90 || dia < 60)),
            hr: Boolean(hr && (hr > 100 || hr < 55)),
            rr: Boolean(rr && (rr > 22 || rr < 12)),
            temp: Boolean(temp && (temp >= 38 || temp < 35.5)),
            spo2: Boolean(spo2 && spo2 < 94),
        };

        const warnings: string[] = [];
        if ((sys && sys >= 140) || (dia && dia >= 90)) warnings.push('PA elevada');
        if (sys && sys < 90) warnings.push('PA baja');
        if (hr && (hr > 100 || hr < 55)) warnings.push('FC fuera de rango');
        if (rr && (rr > 22 || rr < 12)) warnings.push('FR alterada');
        if (temp && temp >= 38) warnings.push('Fiebre');
        if (temp && temp < 35.5) warnings.push('Hipotermia');
        if (spo2 && spo2 < 94) warnings.push('SpO₂ baja');

        const filledCount = [
            data.vital_signs.bp_systolic,
            data.vital_signs.bp_diastolic,
            data.vital_signs.heart_rate,
            data.vital_signs.respiratory_rate,
            data.vital_signs.temperature_c,
            data.vital_signs.spo2,
            data.vital_signs.weight_kg,
            data.vital_signs.height_cm,
        ].filter((val) => val !== null && val !== undefined && String(val).trim() !== '').length;

        return { warnings, flags, filledCount };
    }, [data.vital_signs]);

    const vitalsWarnings = vitalsAnalysis.warnings;
    const vitalFlags = vitalsAnalysis.flags;
    const vitalsFilledCount = vitalsAnalysis.filledCount;

    const scrollToSection = useCallback((sectionId: string) => {
        setActiveSection(sectionId);
        manualScrollUntilRef.current = Date.now() + 650;
        const element = document.getElementById(sectionId);
        if (!element) return;

        // Scroll only the nearest overflow-y container (AppLayout uses fixed inset-0 overflow-hidden).
        // Calling element.scrollIntoView() can scroll the outer fixed shell and break the layout.
        let scrollContainer: HTMLElement | null = element.parentElement;
        while (scrollContainer) {
            const style = window.getComputedStyle(scrollContainer);
            if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
                break;
            }
            scrollContainer = scrollContainer.parentElement;
        }

        if (!scrollContainer) {
            return;
        }

        const stickyNavOffset = 64;
        const containerRect = scrollContainer.getBoundingClientRect();
        const elementRect = element.getBoundingClientRect();
        const rawTop = scrollContainer.scrollTop + (elementRect.top - containerRect.top) - stickyNavOffset;
        const maxScroll = Math.max(0, scrollContainer.scrollHeight - scrollContainer.clientHeight);
        const clampedTop = Math.max(0, Math.min(rawTop, maxScroll));

        scrollContainer.scrollTo({ top: clampedTop, behavior: 'smooth' });
    }, []);

    // Scroll-spy: update active tab as the user scrolls through sections
    useEffect(() => {
        const sectionIds = [
            'section-vitals',
            'section-note',
            'section-prescription',
            'section-billing',
            'section-documents',
        ];
        const firstEl = document.getElementById(sectionIds[0]);
        if (!firstEl) return;

        let scrollContainer: HTMLElement | null = firstEl.parentElement;
        while (scrollContainer) {
            const style = window.getComputedStyle(scrollContainer);
            if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
                break;
            }
            scrollContainer = scrollContainer.parentElement;
        }
        if (!scrollContainer) return;

        const container = scrollContainer;
        let rafId: number | null = null;

        const updateActive = () => {
            rafId = null;
            if (Date.now() < manualScrollUntilRef.current) return;

            const containerRect = container.getBoundingClientRect();
            const isAtBottom =
                container.scrollTop + container.clientHeight >= container.scrollHeight - 24;

            if (isAtBottom) {
                setActiveSection(sectionIds[sectionIds.length - 1]);
                return;
            }

            const activationLine = containerRect.top + 120;
            let current = sectionIds[0];

            for (const id of sectionIds) {
                const el = document.getElementById(id);
                if (!el) continue;
                const rect = el.getBoundingClientRect();
                if (rect.top <= activationLine) {
                    current = id;
                }
            }

            setActiveSection((prev) => (prev === current ? prev : current));
        };

        const handleScroll = () => {
            if (rafId !== null) return;
            rafId = window.requestAnimationFrame(updateActive);
        };

        container.addEventListener('scroll', handleScroll, { passive: true });
        return () => {
            container.removeEventListener('scroll', handleScroll);
            if (rafId !== null) {
                window.cancelAnimationFrame(rafId);
            }
        };
    }, []);

    const updateVital = (field: keyof VitalSignsData, rawValue: string) => {
        if (isSigned) return;
        const parsed = rawValue.trim() === '' ? null : rawValue;
        const next: VitalSignsData = { ...data.vital_signs, [field]: parsed };
        if (field === 'weight_kg' || field === 'height_cm') {
            next.bmi = computeBmi(next.weight_kg, next.height_cm);
        }
        setData('vital_signs', next);
    };

    const cie10Options = useMemo(
        () =>
            CIE10_CATALOG.map((entry) => ({
                value: `${entry.code}|${entry.description}`,
                label: `${entry.code} — ${entry.description}`,
                description: entry.category,
                keywords: `${entry.code} ${entry.description} ${entry.category}`,
            })),
        [],
    );

    const addCie10Code = (value: string) => {
        if (!value || isSigned) return;
        const [code, ...rest] = value.split('|');
        const description = rest.join('|').trim() || code;
        const cleanCode = code.trim().toUpperCase();
        if (!cleanCode) return;
        if (!data.cie10_codes.some((c) => c.code === cleanCode)) {
            setData('cie10_codes', [...data.cie10_codes, { code: cleanCode, description }]);
        }
        setCie10Selection('');
    };

    const handleQuickCreateCie10 = async (raw: string): Promise<string | null> => {
        const trimmed = raw.trim();
        if (!trimmed) return null;
        const parts = trimmed.split(/[\s—-]+/);
        const code = (parts[0] ?? trimmed).toUpperCase().slice(0, 16);
        const description = parts.length > 1 ? trimmed.slice(code.length).replace(/^[\s—-]+/, '') : trimmed;
        const packed = `${code}|${description || code}`;
        addCie10Code(packed);
        return null;
    };

    const removeCie10Code = (code: string) => {
        if (isSigned) return;
        setData(
            'cie10_codes',
            data.cie10_codes.filter((c) => c.code !== code),
        );
    };

    const selectedService = useMemo(
        () => services.find((s) => String(s.id) === data.medical_service_id) ?? null,
        [services, data.medical_service_id],
    );

    const serviceOptions = useMemo(
        () =>
            services.map((svc) => {
                const cov = getServiceCoverageCents(svc, data.insurer_id);
                return {
                    value: String(svc.id),
                    label: svc.name,
                    description:
                        cov !== null
                            ? `Cubre ARS: ${formatMoney(cov, svc.currency)}`
                            : svc.code || undefined,
                    meta: formatMoney(svc.default_price_cents, svc.currency),
                    keywords: svc.code || '',
                };
            }),
        [services, data.insurer_id],
    );

    const insurerOptions = useMemo(
        () =>
            availableInsurers
                .filter((ins) => ins.is_active !== false)
                .map((ins) => {
                    const cov = getServiceCoverageCents(selectedService, ins.id);
                    return {
                        value: String(ins.id),
                        label: ins.name,
                        description: ins.code || undefined,
                        meta:
                            cov !== null
                                ? `Cubre ${formatMoney(cov, selectedService?.currency || data.currency)}`
                                : undefined,
                        keywords: ins.code || '',
                    };
                }),
        [availableInsurers, selectedService, data.currency],
    );

    const handleServiceSelect = (serviceId: string) => {
        if (isSigned) return;
        if (!serviceId) {
            setData('medical_service_id', '');
            return;
        }
        const selected = services.find((s) => String(s.id) === serviceId);
        if (!selected) return;

        setFeeInput(centsToInputValue(selected.default_price_cents));
        const cov = getServiceCoverageCents(selected, data.insurer_id);
        if (cov !== null) {
            setInsuranceInput(centsToInputValue(cov));
        }
        setData((prev) => ({
            ...prev,
            medical_service_id: String(selected.id),
            currency: selected.currency || prev.currency,
        }));
    };

    const handleInsurerSelect = (insurerId: string) => {
        if (isSigned) return;
        setData('insurer_id', insurerId);
        if (!insurerId) {
            setInsuranceInput('');
            return;
        }
        const cov = getServiceCoverageCents(selectedService, insurerId);
        if (cov !== null) {
            setInsuranceInput(centsToInputValue(cov));
        }
    };

    const handleQuickCreateInsurer = async (name: string): Promise<string | null> => {
        const created = await quickCreateInsurer(name);
        setAvailableInsurers((prev) =>
            prev.some((i) => i.id === created.id) ? prev : [...prev, created],
        );
        return String(created.id);
    };

    const computedFeeCents = feeInput.trim() === '' ? null : parseMoneyInputToCents(feeInput);
    const computedDiscountCents = parseMoneyInputToCents(discountInput);
    const computedInsuranceCents = parseMoneyInputToCents(insuranceInput);
    const computedNetDueCents =
        computedFeeCents !== null
            ? Math.max(0, computedFeeCents - computedDiscountCents - computedInsuranceCents)
            : null;
    const paidCents = consultation?.paid_cents ?? appointment?.paid_cents ?? 0;
    const paymentStatus = consultation?.payment_status ?? appointment?.payment_status ?? 'unbilled';

    const applyNoteTemplate = (templateId: string) => {
        if (isSigned) return;
        setSelectedNoteTemplate(templateId);
        const tpl = noteTemplates.find((t) => String(t.id) === templateId);
        if (!tpl) return;

        const tplContext = {
            patientName: patient.full_name,
            patientAge: patient.age ?? null,
            documentId: patient.document_id,
            allergies: patient.allergies,
            doctorName: doctorClinic.name,
            clinicName: doctorClinic.clinic_name,
        };
        const interp = (txt?: string) =>
            txt ? interpolateTemplatePlaceholders(txt, tplContext) : '';

        const c = tpl.content;
        if (tpl.type === 'lab_order') {
            const studies = (c.studies ?? []).filter(Boolean);
            const block = [
                `Orden de laboratorio — ${tpl.name}:`,
                ...studies.map((s) => `- ${s}`),
                c.instructions ? `Indicaciones: ${interp(c.instructions)}` : '',
            ]
                .filter(Boolean)
                .join('\n');

            setData('observations', appendRichText(data.observations, block));
        } else {
            const nextComplaint = interp(c.chief_complaint);
            const nextSymptoms = interp(c.symptoms);
            const nextDiagnosis = interp(c.diagnosis);
            const nextObs = interp(c.observations || c.body);

            setData((prev) => ({
                ...prev,
                chief_complaint: nextComplaint || prev.chief_complaint,
                symptoms: nextSymptoms
                    ? prev.symptoms
                        ? `${prev.symptoms}\n${nextSymptoms}`
                        : nextSymptoms
                    : prev.symptoms,
                diagnosis: nextDiagnosis ? appendRichText(prev.diagnosis, nextDiagnosis) : prev.diagnosis,
                observations: nextObs ? appendRichText(prev.observations, nextObs) : prev.observations,
            }));
        }

        setSelectedNoteTemplate('');
    };

    const submitConsultation = useCallback(
        (completeAppointment: boolean) => {
            if (isSigned || processing || hasUnacknowledgedAllergyConflict) return;

            submittingRef.current = true;
            transform((current) => ({
                ...current,
                medical_service_id: current.medical_service_id
                    ? Number(current.medical_service_id)
                    : null,
                insurer_id: current.insurer_id ? Number(current.insurer_id) : null,
                fee_cents: feeInput.trim() === '' ? null : parseMoneyInputToCents(feeInput),
                discount_cents: parseMoneyInputToCents(discountInput),
                insurance_coverage_cents: parseMoneyInputToCents(insuranceInput),
                complete_appointment: completeAppointment,
                prescription_items: current.prescription_items.map(({ _key: _omit, ...rest }) => rest),
            }));

            const options = {
                preserveScroll: true,
                onSuccess: () => {
                    try {
                        window.localStorage.removeItem(draftStorageKey);
                    } catch {
                        // Ignore
                    }
                    setPendingDraft(null);
                    setDefaults();
                },
                onFinish: () => {
                    submittingRef.current = false;
                },
            };

            if (isEditing && consultation) {
                put(`/consultations/${consultation.id}`, options);
            } else {
                post('/consultations', options);
            }
        },
        [
            isSigned,
            processing,
            hasUnacknowledgedAllergyConflict,
            transform,
            feeInput,
            discountInput,
            insuranceInput,
            isEditing,
            consultation,
            put,
            post,
            draftStorageKey,
            setDefaults,
        ],
    );

    // Cmd/Ctrl+S keyboard shortcut to save
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
                event.preventDefault();
                if (!isSigned && !processing && !hasUnacknowledgedAllergyConflict) {
                    submitConsultation(false);
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isSigned, processing, hasUnacknowledgedAllergyConflict, submitConsultation]);

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        submitConsultation(false);
    };

    const handleRestoreDraft = () => {
        if (!pendingDraft) return;
        setData((prev) => ({
            ...prev,
            chief_complaint: pendingDraft.chief_complaint,
            symptoms: pendingDraft.symptoms,
            diagnosis: pendingDraft.diagnosis,
            observations: pendingDraft.observations,
            vital_signs: pendingDraft.vital_signs ?? {},
            cie10_codes: pendingDraft.cie10_codes ?? [],
            prescription_notes: pendingDraft.prescription_notes ?? '',
            prescription_items: pendingDraft.prescription_items ?? [],
        }));
        setPendingDraft(null);
    };

    const handleDiscardDraft = () => {
        try {
            window.localStorage.removeItem(draftStorageKey);
        } catch {
            // Ignore
        }
        setPendingDraft(null);
    };

    const handleSignConsultation = () => {
        if (!consultation) return;
        setSigning(true);
        submittingRef.current = true;
        router.post(
            `/consultations/${consultation.id}/sign`,
            {},
            {
                preserveScroll: true,
                onFinish: () => {
                    setSigning(false);
                    setSignConfirmOpen(false);
                    submittingRef.current = false;
                },
            },
        );
    };

    const handleAddAddendum = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!consultation || !addendumForm.data.note.trim()) return;
        submittingRef.current = true;
        addendumForm.post(`/consultations/${consultation.id}/addenda`, {
            preserveScroll: true,
            onSuccess: () => addendumForm.reset('note'),
            onFinish: () => {
                submittingRef.current = false;
            },
        });
    };

    const handleCreateFollowUp = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        submittingRef.current = true;
        followUpForm.transform((current) => ({
            patient_id: Number(current.patient_id),
            doctor_id: current.doctor_id ? Number(current.doctor_id) : undefined,
            scheduled_at: `${current.scheduled_date}T${current.scheduled_time}:00`,
            duration_minutes: current.duration_minutes,
            reason: current.reason,
            notes: current.notes,
        }));
        followUpForm.post('/appointments', {
            preserveScroll: true,
            onSuccess: () => setFollowUpOpen(false),
            onFinish: () => {
                submittingRef.current = false;
            },
        });
    };

    const ageLabel =
        patient.age !== null && patient.age !== undefined
            ? `${patient.age} años`
            : formatPatientAge(patient.birth_date);

    return (
        <AppLayout
            title={`Consulta — ${patient.full_name}`}
            subtitle={
                appointment
                    ? `Cita: ${appointment.scheduled_at ? new Date(appointment.scheduled_at).toLocaleString('es-DO') : '—'} · ${appointment.status_label}`
                    : `Cédula / ID: ${patient.document_id ?? '—'}`
            }
            actions={
                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setFollowUpOpen(true)}
                    >
                        <CalendarPlus className="h-4 w-4" />
                        <span className="hidden sm:inline">Agendar control</span>
                    </Button>
                    {consultation && !isSigned && (
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={hasUnsavedChanges}
                            title={
                                hasUnsavedChanges
                                    ? 'Guarda los cambios antes de firmar la consulta'
                                    : 'Firmar y bloquear médico-legalmente'
                            }
                            onClick={() => setSignConfirmOpen(true)}
                        >
                            <Lock className="h-4 w-4" />
                            <span className="hidden sm:inline">Firmar y cerrar</span>
                        </Button>
                    )}
                    <Button asChild size="sm" variant="outline">
                        <Link href={appointment ? '/agenda' : `/patients/${patient.id}`}>
                            <ArrowLeft className="h-4 w-4" />
                            <span className="hidden sm:inline">Volver</span>
                        </Link>
                    </Button>
                </div>
            }
        >
            <Head title={`Consulta — ${patient.full_name}`} />

            <div className="space-y-4">
                {/* Banner de alertas de alergias siempre visible arriba */}
                <AllergyAlertBanner allergies={patient.allergies} />

                {/* Contexto clínico rápido del paciente */}
                <section
                    aria-label="Resumen del paciente"
                    className="rounded-xl border border-border bg-card px-4 py-3.5 shadow-xs sm:px-5"
                >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-center gap-3.5">
                            <Avatar className="h-11 w-11 shrink-0 border border-primary/20">
                                <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
                                    {getPatientInitials(patient.full_name) || 'P'}
                                </AvatarFallback>
                            </Avatar>

                            <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <Link
                                        href={`/patients/${patient.id}`}
                                        className="truncate text-base font-semibold tracking-tight text-foreground hover:text-primary hover:underline"
                                    >
                                        {patient.full_name}
                                    </Link>
                                    {patient.blood_type && (
                                        <Badge variant="outline" className="border-primary/30 bg-primary/5 px-2 py-0.5 text-[11px] font-semibold text-primary">
                                            Tipo {patient.blood_type}
                                        </Badge>
                                    )}
                                    <Badge variant="secondary" className="px-2 py-0.5 text-[11px] font-medium">
                                        {patient.insurance_provider
                                            ? `ARS: ${patient.insurance_provider}`
                                            : 'Paciente privado'}
                                    </Badge>
                                </div>

                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                    {(ageLabel || sexLabel(patient.sex)) && (
                                        <span className="tabular-nums">
                                            {[ageLabel, sexLabel(patient.sex)].filter(Boolean).join(' · ')}
                                        </span>
                                    )}
                                    {patient.document_id && (
                                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                                            <IdCard className="h-3.5 w-3.5 text-muted-foreground/80" aria-hidden="true" />
                                            {patient.document_id}
                                        </span>
                                    )}
                                    {patient.phone && (
                                        <a
                                            href={`tel:${patient.phone}`}
                                            className="inline-flex items-center gap-1.5 tabular-nums transition-colors hover:text-foreground"
                                        >
                                            <Phone className="h-3.5 w-3.5 text-muted-foreground/80" aria-hidden="true" />
                                            {patient.phone}
                                        </a>
                                    )}
                                    {patient.email && (
                                        <a
                                            href={`mailto:${patient.email}`}
                                            className="inline-flex items-center gap-1.5 truncate transition-colors hover:text-foreground"
                                        >
                                            <Mail className="h-3.5 w-3.5 shrink-0 text-muted-foreground/80" aria-hidden="true" />
                                            <span className="truncate">{patient.email}</span>
                                        </a>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                            <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                                <Link href={`/patients/${patient.id}`}>
                                    Ver expediente
                                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                                </Link>
                            </Button>
                        </div>
                    </div>

                    {((patient.chronic_conditions && patient.chronic_conditions.length > 0) ||
                        (patient.habitual_medications && patient.habitual_medications.length > 0)) && (
                        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/70 pt-2.5 text-xs">
                            {patient.chronic_conditions && patient.chronic_conditions.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-medium text-muted-foreground">Crónicas:</span>
                                    {patient.chronic_conditions.map((cond) => (
                                        <Badge key={cond} variant="secondary" className="px-2 py-0 text-[11px]">
                                            {cond}
                                        </Badge>
                                    ))}
                                </div>
                            )}
                            {patient.habitual_medications && patient.habitual_medications.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <Pill className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                                    <span className="font-medium text-muted-foreground">Habitual:</span>
                                    {patient.habitual_medications.map((med) => (
                                        <Badge key={med} variant="outline" className="px-2 py-0 text-[11px]">
                                            {med}
                                        </Badge>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </section>

                {/* Banner de firma médico-legal */}
                {isSigned && consultation?.signed_at && (
                    <div
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3 text-xs"
                        style={{
                            borderColor: 'var(--status-paid-border)',
                            backgroundColor: 'var(--status-paid-bg)',
                            color: 'var(--status-paid-fg)',
                        }}
                    >
                        <div className="flex items-center gap-2">
                            <ShieldCheck className="h-4 w-4 shrink-0" />
                            <span>
                                <strong>Consulta firmada y cerrada médico-legalmente</strong> el{' '}
                                {new Date(consultation.signed_at).toLocaleString('es-DO')}
                                {consultation.signed_by_name
                                    ? ` por ${consultation.signed_by_name}`
                                    : ''}
                                . Los campos clínicos están bloqueados; utiliza la sección de enmiendas (addenda) al final para agregar notas adicionales.
                            </span>
                        </div>
                    </div>
                )}

                {/* Banner de restauración de borrador local */}
                {pendingDraft && !isSigned && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-4 py-2.5 text-xs">
                        <div className="flex items-center gap-2 text-foreground">
                            <RotateCcw className="h-4 w-4 text-primary" />
                            <span>
                                Se encontró un borrador local guardado el{' '}
                                <strong className="tabular-nums">
                                    {new Date(pendingDraft.savedAt).toLocaleString('es-DO')}
                                </strong>
                                .
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs"
                                onClick={handleDiscardDraft}
                            >
                                Descartar
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                className="h-7 text-xs"
                                onClick={handleRestoreDraft}
                            >
                                Restaurar borrador
                            </Button>
                        </div>
                    </div>
                )}

                {/* Layout de 2 columnas */}
                <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
                    {/* Columna izquierda: Formulario de consulta activa + recetario + PDF */}
                    <div className="min-w-0 space-y-4 lg:col-span-8">
                        {/* Navegación rápida minimalista por secciones */}
                        <nav
                            aria-label="Secciones de la consulta"
                            className="sticky top-0 z-20 -mx-1 flex items-center gap-1 overflow-x-auto border-b border-border bg-background/95 px-1 backdrop-blur supports-[backdrop-filter]:bg-background/85"
                        >
                            {[
                                {
                                    id: 'section-vitals',
                                    label: 'Signos',
                                    count: vitalsFilledCount > 0 ? `${vitalsFilledCount}/8` : null,
                                    alert: vitalsWarnings.length > 0,
                                },
                                {
                                    id: 'section-note',
                                    label: 'Nota clínica',
                                    count: data.cie10_codes.length > 0 ? String(data.cie10_codes.length) : null,
                                    alert: Boolean(errors.chief_complaint || errors.diagnosis),
                                },
                                {
                                    id: 'section-prescription',
                                    label: 'Receta',
                                    count:
                                        data.prescription_items.length > 0
                                            ? String(data.prescription_items.length)
                                            : null,
                                    alert: hasUnacknowledgedAllergyConflict,
                                },
                                {
                                    id: 'section-billing',
                                    label: 'Honorarios',
                                    count: null,
                                    alert: false,
                                },
                                {
                                    id: 'section-documents',
                                    label: 'Documentos',
                                    count: null,
                                    alert: false,
                                },
                            ].map((item) => {
                                const isActive = activeSection === item.id;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => scrollToSection(item.id)}
                                        className={`relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-t-md px-3 py-2.5 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset ${
                                            isActive
                                                ? 'font-medium text-foreground'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        <span>{item.label}</span>
                                        {item.count && (
                                            <span className="text-xs tabular-nums text-muted-foreground">
                                                {item.count}
                                            </span>
                                        )}
                                        {item.alert && (
                                            <span
                                                className="h-1.5 w-1.5 shrink-0 rounded-full bg-destructive"
                                                aria-hidden="true"
                                            />
                                        )}
                                        <span
                                            className={`absolute inset-x-2 bottom-0 h-0.5 rounded-full transition-colors ${
                                                isActive ? 'bg-primary' : 'bg-transparent'
                                            }`}
                                            aria-hidden="true"
                                        />
                                    </button>
                                );
                            })}
                        </nav>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            {/* Signos vitales estructurados */}
                            <Card id="section-vitals" className="scroll-mt-20">
                                <CardHeader className={vitalsExpanded ? 'pb-3' : 'py-3.5'}>
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="min-w-0">
                                            <CardTitle className="flex items-center gap-2 text-base">
                                                <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary">
                                                    <HeartPulse className="h-4 w-4" />
                                                </span>
                                                Signos vitales
                                                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                                                    {vitalsFilledCount}/8
                                                </span>
                                            </CardTitle>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            {vitalsWarnings.map((warn) => (
                                                <span
                                                    key={warn}
                                                    className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                                                    style={{
                                                        borderColor: 'var(--status-void-border)',
                                                        backgroundColor: 'var(--status-void-bg)',
                                                        color: 'var(--status-void-fg)',
                                                    }}
                                                >
                                                    <Activity className="h-3 w-3" />
                                                    {warn}
                                                </span>
                                            ))}
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                className="h-8 gap-1 px-2 text-xs text-muted-foreground"
                                                onClick={() => setVitalsExpanded((prev) => !prev)}
                                                aria-expanded={vitalsExpanded}
                                            >
                                                {vitalsExpanded ? (
                                                    <>
                                                        Contraer
                                                        <ChevronUp className="h-3.5 w-3.5" />
                                                    </>
                                                ) : (
                                                    <>
                                                        Expandir
                                                        <ChevronDown className="h-3.5 w-3.5" />
                                                    </>
                                                )}
                                            </Button>
                                        </div>
                                    </div>

                                    {/* Resumen compacto cuando está contraído */}
                                    {!vitalsExpanded && (
                                        <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
                                            {(data.vital_signs.bp_systolic || data.vital_signs.bp_diastolic) && (
                                                <span className="rounded-md bg-muted/60 px-2 py-0.5 tabular-nums">
                                                    PA: <strong className="text-foreground">{data.vital_signs.bp_systolic ?? '—'}/{data.vital_signs.bp_diastolic ?? '—'}</strong> mmHg
                                                </span>
                                            )}
                                            {data.vital_signs.heart_rate && (
                                                <span className="rounded-md bg-muted/60 px-2 py-0.5 tabular-nums">
                                                    FC: <strong className="text-foreground">{data.vital_signs.heart_rate}</strong> lpm
                                                </span>
                                            )}
                                            {data.vital_signs.temperature_c && (
                                                <span className="rounded-md bg-muted/60 px-2 py-0.5 tabular-nums">
                                                    Temp: <strong className="text-foreground">{data.vital_signs.temperature_c}</strong> °C
                                                </span>
                                            )}
                                            {data.vital_signs.spo2 && (
                                                <span className="rounded-md bg-muted/60 px-2 py-0.5 tabular-nums">
                                                    SpO₂: <strong className="text-foreground">{data.vital_signs.spo2}%</strong>
                                                </span>
                                            )}
                                            {computedBmi !== null && (
                                                <span className="rounded-md bg-muted/60 px-2 py-0.5 tabular-nums">
                                                    IMC: <strong className="text-foreground">{computedBmi}</strong> ({bmiCategory(computedBmi)})
                                                </span>
                                            )}
                                            {vitalsFilledCount === 0 && (
                                                <span className="italic">Sin signos registrados todavía.</span>
                                            )}
                                        </div>
                                    )}
                                </CardHeader>

                                {vitalsExpanded && (
                                    <CardContent className="space-y-4">
                                        {/* Fila 1: Signos cardiovasculares y respiratorios */}
                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                                            {/* Presión arterial agrupada */}
                                            <div
                                                className={`rounded-lg border p-2.5 sm:col-span-5 ${
                                                    vitalFlags.bpSys || vitalFlags.bpDia
                                                        ? 'border-destructive/50 bg-destructive/5'
                                                        : 'border-border/80 bg-muted/20'
                                                }`}
                                            >
                                                <div className="mb-1.5 flex items-center justify-between gap-2">
                                                    <span className="text-xs font-medium text-foreground">
                                                        Presión arterial
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                    <div className="relative flex-1">
                                                        <Label htmlFor="vital_bp_sys" className="sr-only">
                                                            PA Sistólica (mmHg)
                                                        </Label>
                                                        <Input
                                                            id="vital_bp_sys"
                                                            type="number"
                                                            inputMode="numeric"
                                                            disabled={isSigned}
                                                            value={data.vital_signs.bp_systolic ?? ''}
                                                            onChange={(e) => updateVital('bp_systolic', e.target.value)}
                                                            placeholder="120"
                                                            className={`bg-card tabular-nums ${
                                                                vitalFlags.bpSys ? 'border-destructive focus-visible:ring-destructive/30' : ''
                                                            }`}
                                                        />
                                                    </div>
                                                    <span className="text-sm font-semibold text-muted-foreground">/</span>
                                                    <div className="relative flex-1">
                                                        <Label htmlFor="vital_bp_dia" className="sr-only">
                                                            PA Diastólica (mmHg)
                                                        </Label>
                                                        <Input
                                                            id="vital_bp_dia"
                                                            type="number"
                                                            inputMode="numeric"
                                                            disabled={isSigned}
                                                            value={data.vital_signs.bp_diastolic ?? ''}
                                                            onChange={(e) => updateVital('bp_diastolic', e.target.value)}
                                                            placeholder="80"
                                                            className={`bg-card tabular-nums ${
                                                                vitalFlags.bpDia ? 'border-destructive focus-visible:ring-destructive/30' : ''
                                                            }`}
                                                        />
                                                    </div>
                                                    <span className="shrink-0 text-[11px] font-medium text-muted-foreground">
                                                        mmHg
                                                    </span>
                                                </div>
                                            </div>

                                            {/* FC */}
                                            <div className="space-y-1.5 sm:col-span-2">
                                                <Label htmlFor="vital_hr" className="text-xs">
                                                    FC
                                                </Label>
                                                <div className="relative">
                                                    <Input
                                                        id="vital_hr"
                                                        type="number"
                                                        inputMode="numeric"
                                                        disabled={isSigned}
                                                        value={data.vital_signs.heart_rate ?? ''}
                                                        onChange={(e) => updateVital('heart_rate', e.target.value)}
                                                        placeholder="72"
                                                        className={`pr-10 tabular-nums ${
                                                            vitalFlags.hr ? 'border-destructive bg-destructive/5 focus-visible:ring-destructive/30' : ''
                                                        }`}
                                                    />
                                                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-muted-foreground">
                                                        lpm
                                                    </span>
                                                </div>
                                            </div>

                                            {/* FR */}
                                            <div className="space-y-1.5 sm:col-span-2">
                                                <Label htmlFor="vital_rr" className="text-xs">
                                                    FR
                                                </Label>
                                                <div className="relative">
                                                    <Input
                                                        id="vital_rr"
                                                        type="number"
                                                        inputMode="numeric"
                                                        disabled={isSigned}
                                                        value={data.vital_signs.respiratory_rate ?? ''}
                                                        onChange={(e) => updateVital('respiratory_rate', e.target.value)}
                                                        placeholder="16"
                                                        className={`pr-10 tabular-nums ${
                                                            vitalFlags.rr ? 'border-destructive bg-destructive/5 focus-visible:ring-destructive/30' : ''
                                                        }`}
                                                    />
                                                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-muted-foreground">
                                                        rpm
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Temp + SpO2 on compact grid */}
                                            <div className="grid grid-cols-2 gap-3 sm:col-span-3">
                                                <div className="space-y-1.5">
                                                    <div className="flex items-baseline justify-between gap-1">
                                                        <Label htmlFor="vital_temp" className="text-xs">
                                                            Temp.
                                                        </Label>
                                                    </div>
                                                    <div className="relative">
                                                        <Input
                                                            id="vital_temp"
                                                            type="number"
                                                            inputMode="decimal"
                                                            step="0.1"
                                                            disabled={isSigned}
                                                            value={data.vital_signs.temperature_c ?? ''}
                                                            onChange={(e) => updateVital('temperature_c', e.target.value)}
                                                            placeholder="36.6"
                                                            className={`pr-7 tabular-nums ${
                                                                vitalFlags.temp ? 'border-destructive bg-destructive/5 focus-visible:ring-destructive/30' : ''
                                                            }`}
                                                        />
                                                        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-muted-foreground">
                                                            °C
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="space-y-1.5">
                                                    <div className="flex items-baseline justify-between gap-1">
                                                        <Label htmlFor="vital_spo2" className="text-xs">
                                                            SpO₂
                                                        </Label>
                                                    </div>
                                                    <div className="relative">
                                                        <Input
                                                            id="vital_spo2"
                                                            type="number"
                                                            inputMode="numeric"
                                                            disabled={isSigned}
                                                            value={data.vital_signs.spo2 ?? ''}
                                                            onChange={(e) => updateVital('spo2', e.target.value)}
                                                            placeholder="98"
                                                            className={`pr-6 tabular-nums ${
                                                                vitalFlags.spo2 ? 'border-destructive bg-destructive/5 focus-visible:ring-destructive/30' : ''
                                                            }`}
                                                        />
                                                        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-muted-foreground">
                                                            %
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Fila 2: Antropometría + IMC calculado en vivo */}
                                        <div className="grid grid-cols-2 gap-3 border-t border-border/60 pt-3 sm:grid-cols-3">
                                            <div className="space-y-1.5">
                                                <Label htmlFor="vital_weight" className="text-xs">
                                                    Peso
                                                </Label>
                                                <div className="relative">
                                                    <Input
                                                        id="vital_weight"
                                                        type="number"
                                                        inputMode="decimal"
                                                        step="0.1"
                                                        disabled={isSigned}
                                                        value={data.vital_signs.weight_kg ?? ''}
                                                        onChange={(e) => updateVital('weight_kg', e.target.value)}
                                                        placeholder="70.0"
                                                        className="pr-9 tabular-nums"
                                                    />
                                                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-muted-foreground">
                                                        kg
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="vital_height" className="text-xs">
                                                    Talla
                                                </Label>
                                                <div className="relative">
                                                    <Input
                                                        id="vital_height"
                                                        type="number"
                                                        inputMode="decimal"
                                                        step="0.5"
                                                        disabled={isSigned}
                                                        value={data.vital_signs.height_cm ?? ''}
                                                        onChange={(e) => updateVital('height_cm', e.target.value)}
                                                        placeholder="170"
                                                        className="pr-9 tabular-nums"
                                                    />
                                                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-muted-foreground">
                                                        cm
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="col-span-2 flex items-center justify-between rounded-lg border border-border/80 bg-muted/35 px-3 py-2 sm:col-span-1">
                                                <div>
                                                    <p className="text-[11px] font-medium text-muted-foreground">
                                                        IMC calculado
                                                    </p>
                                                    <p className="text-base font-semibold tabular-nums text-foreground">
                                                        {computedBmi !== null ? `${computedBmi} kg/m²` : '—'}
                                                    </p>
                                                </div>
                                                {computedBmi !== null && (
                                                    <span
                                                        className="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                                                        style={
                                                            bmiTone(computedBmi) === 'normal'
                                                                ? {
                                                                      borderColor: 'var(--status-paid-border)',
                                                                      backgroundColor: 'var(--status-paid-bg)',
                                                                      color: 'var(--status-paid-fg)',
                                                                  }
                                                                : bmiTone(computedBmi) === 'alert'
                                                                  ? {
                                                                        borderColor: 'var(--status-void-border)',
                                                                        backgroundColor: 'var(--status-void-bg)',
                                                                        color: 'var(--status-void-fg)',
                                                                    }
                                                                  : {
                                                                        borderColor: 'var(--status-pending-border)',
                                                                        backgroundColor: 'var(--status-pending-bg)',
                                                                        color: 'var(--status-pending-fg)',
                                                                    }
                                                        }
                                                    >
                                                        {bmiCategory(computedBmi)}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </CardContent>
                                )}
                            </Card>

                            {/* Nota clínica principal */}
                            <Card id="section-note" className="scroll-mt-20">
                                <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
                                    <div>
                                        <CardTitle className="flex items-center gap-2 text-base">
                                            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary">
                                                <Stethoscope className="h-4 w-4" />
                                            </span>
                                            Nota clínica
                                        </CardTitle>
                                    </div>

                                    {!isSigned && noteTemplates.length > 0 && (
                                        <div className="flex items-center gap-1.5">
                                            <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                                            <Select
                                                value={selectedNoteTemplate || ''}
                                                onValueChange={(value) => applyNoteTemplate(value)}
                                            >
                                                <SelectTrigger
                                                    aria-label="Aplicar plantilla de informe"
                                                    className="h-8 w-60 border-primary/25 bg-primary/5 text-xs font-medium text-foreground"
                                                >
                                                    <SelectValue placeholder="Aplicar plantilla..." />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {noteTemplates.map((tpl) => (
                                                        <SelectItem key={tpl.id} value={String(tpl.id)}>
                                                            [{tpl.type_label}] {tpl.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    )}
                                </CardHeader>

                                <CardContent className="space-y-6">
                                    {/* Bloque 1: Anamnesis */}
                                    <div className="space-y-4">
                                        <div className="flex items-center gap-2">
                                            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                                Anamnesis
                                            </span>
                                            <div className="h-px flex-1 bg-border/70" />
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label htmlFor="chief_complaint">
                                                Motivo de consulta <span className="text-destructive">*</span>
                                            </Label>
                                            <Textarea
                                                id="chief_complaint"
                                                required
                                                disabled={isSigned}
                                                value={data.chief_complaint}
                                                onChange={(e) => setData('chief_complaint', e.target.value)}
                                                placeholder="Motivo principal..."
                                                className={`min-h-[68px] ${
                                                    errors.chief_complaint ? 'border-destructive focus-visible:ring-destructive/30' : ''
                                                }`}
                                            />
                                            {errors.chief_complaint && (
                                                <p role="alert" className="flex items-center gap-1 text-xs text-destructive">
                                                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                                    {errors.chief_complaint}
                                                </p>
                                            )}
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label htmlFor="symptoms">Síntomas y examen físico</Label>
                                            <Textarea
                                                id="symptoms"
                                                disabled={isSigned}
                                                value={data.symptoms}
                                                onChange={(e) => setData('symptoms', e.target.value)}
                                                placeholder="Evolución y hallazgos relevantes..."
                                                className="min-h-[96px]"
                                            />
                                            {errors.symptoms && (
                                                <p role="alert" className="flex items-center gap-1 text-xs text-destructive">
                                                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                                    {errors.symptoms}
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    {/* Bloque 2: Evaluación y diagnóstico (CIE-10 + Diagnóstico juntos) */}
                                    <div className="space-y-4">
                                        <div className="flex items-center gap-2">
                                            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                                Diagnóstico
                                            </span>
                                            <div className="h-px flex-1 bg-border/70" />
                                        </div>

                                        <div className="space-y-2 rounded-lg border border-border/80 bg-muted/20 p-3">
                                            <div className="flex items-center justify-between gap-2">
                                                <Label htmlFor="cie10_picker" className="text-xs font-medium">
                                                    CIE-10
                                                </Label>
                                                {data.cie10_codes.length > 0 && (
                                                    <Badge variant="secondary" className="px-2 py-0 text-[10px] tabular-nums">
                                                        {data.cie10_codes.length}{' '}
                                                        {data.cie10_codes.length === 1 ? 'código' : 'códigos'}
                                                    </Badge>
                                                )}
                                            </div>
                                            {!isSigned && (
                                                <SearchableSelect
                                                    id="cie10_picker"
                                                    value={cie10Selection}
                                                    onValueChange={addCie10Code}
                                                    options={cie10Options}
                                                    placeholder="Buscar CIE-10 (ej. I10, J02.9)..."
                                                    searchPlaceholder="Filtrar o crear código..."
                                                    quickCreateLabel="Añadir código"
                                                    onQuickCreate={handleQuickCreateCie10}
                                                    allowClear={false}
                                                />
                                            )}
                                            {data.cie10_codes.length > 0 && (
                                                <div className="flex flex-wrap gap-1.5 pt-0.5">
                                                    {data.cie10_codes.map((entry) => (
                                                        <span
                                                            key={entry.code}
                                                            className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-card px-2.5 py-1 text-xs font-medium text-primary shadow-2xs"
                                                        >
                                                            <span className="font-mono font-semibold">
                                                                {entry.code}
                                                            </span>
                                                            <span className="text-foreground">
                                                                {entry.description}
                                                            </span>
                                                            {!isSigned && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => removeCie10Code(entry.code)}
                                                                    className="cursor-pointer rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-primary/15 hover:text-primary"
                                                                    aria-label={`Quitar código ${entry.code}`}
                                                                >
                                                                    <X className="h-3 w-3" />
                                                                </button>
                                                            )}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label htmlFor="diagnosis">Impresión diagnóstica</Label>
                                            <RichTextEditor
                                                id="diagnosis"
                                                value={data.diagnosis}
                                                onChange={(nextValue) => setData('diagnosis', nextValue)}
                                                disabled={isSigned}
                                                invalid={Boolean(errors.diagnosis)}
                                                placeholder="Diagnóstico principal y diferenciales..."
                                                editorClassName="min-h-[110px]"
                                            />
                                            {errors.diagnosis && (
                                                <p role="alert" className="flex items-center gap-1 text-xs text-destructive">
                                                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                                    {errors.diagnosis}
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    {/* Bloque 3: Plan e informe médico */}
                                    <div className="space-y-4">
                                        <div className="flex items-center gap-2">
                                            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                                Plan / Informe
                                            </span>
                                            <div className="h-px flex-1 bg-border/70" />
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label htmlFor="observations">
                                                Observaciones / Informe médico
                                            </Label>
                                            <RichTextEditor
                                                id="observations"
                                                value={data.observations}
                                                onChange={(nextValue) => setData('observations', nextValue)}
                                                disabled={isSigned}
                                                invalid={Boolean(errors.observations)}
                                                placeholder="Plan, estudios o seguimiento..."
                                                editorClassName="min-h-[150px]"
                                            />
                                            {errors.observations && (
                                                <p role="alert" className="flex items-center gap-1 text-xs text-destructive">
                                                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                                    {errors.observations}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            <div id="section-prescription" className="scroll-mt-20">
                                <PrescriptionBuilder
                                    patientId={patient.id}
                                    patientAllergies={patient.allergies}
                                    excludeConsultationId={consultation?.id ?? null}
                                    items={data.prescription_items}
                                    notes={data.prescription_notes}
                                    onItemsChange={(nextItems) => {
                                        setData('prescription_items', nextItems);
                                        setAllergyOverrideAccepted(false);
                                    }}
                                    onNotesChange={(nextNotes) => setData('prescription_notes', nextNotes)}
                                    templates={prescriptionTemplates}
                                    recentMedications={recentMedications}
                                    hasPreviousPrescription={hasPreviousPrescription}
                                    disabled={isSigned}
                                    errors={errors as Record<string, string>}
                                    allergyOverrideAccepted={allergyOverrideAccepted}
                                    onAllergyOverrideChange={setAllergyOverrideAccepted}
                                />
                            </div>

                            {/* Consultation Fee & Billing Card */}
                            <Card id="section-billing" className="scroll-mt-20">
                                <CardHeader className="pb-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <CardTitle className="flex items-center gap-2 text-base">
                                                <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary">
                                                    <Wallet className="h-4 w-4" />
                                                </span>
                                                Honorarios
                                            </CardTitle>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {paymentStatus === 'paid' ? (
                                                <span
                                                    className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums"
                                                    style={{
                                                        backgroundColor: 'var(--status-paid-bg)',
                                                        color: 'var(--status-paid-fg)',
                                                        borderColor: 'var(--status-paid-border)',
                                                    }}
                                                >
                                                    Pagado ({formatMoney(paidCents, data.currency)})
                                                </span>
                                            ) : (
                                                (consultation || appointment) && (
                                                    <Button
                                                        asChild
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        className="h-8 text-xs"
                                                    >
                                                        <Link
                                                            href={
                                                                appointment
                                                                    ? `/billing?appointment_id=${appointment.id}`
                                                                    : `/billing?consultation_id=${consultation?.id}`
                                                            }
                                                        >
                                                            <Wallet className="h-3.5 w-3.5" />
                                                            Cobrar en caja
                                                        </Link>
                                                    </Button>
                                                )
                                            )}
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        {services.length > 0 && (
                                            <div className="space-y-1.5">
                                                <Label htmlFor="consult_service">
                                                    Procedimiento / servicio
                                                </Label>
                                                <SearchableSelect
                                                    id="consult_service"
                                                    disabled={isSigned}
                                                    value={data.medical_service_id}
                                                    onValueChange={handleServiceSelect}
                                                    options={serviceOptions}
                                                    placeholder="Buscar procedimiento..."
                                                    searchPlaceholder="Buscar por nombre o código..."
                                                    clearLabel="Monto personalizado"
                                                />
                                            </div>
                                        )}

                                        <div className={`space-y-1.5 ${services.length > 0 ? '' : 'sm:col-span-2'}`}>
                                            <Label htmlFor="consult_insurer">Aseguradora / ARS</Label>
                                            <SearchableSelect
                                                id="consult_insurer"
                                                disabled={isSigned}
                                                value={data.insurer_id}
                                                onValueChange={handleInsurerSelect}
                                                options={insurerOptions}
                                                placeholder="Privado / Sin seguro"
                                                searchPlaceholder="Buscar o crear aseguradora..."
                                                clearLabel="Privado (sin seguro)"
                                                quickCreateLabel="Crear aseguradora"
                                                onQuickCreate={handleQuickCreateInsurer}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid gap-3 sm:grid-cols-3">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="consult_fee">Monto</Label>
                                            <div className="relative">
                                                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
                                                    {getCurrencySymbol(data.currency)}
                                                </span>
                                                <Input
                                                    id="consult_fee"
                                                    type="number"
                                                    inputMode="decimal"
                                                    min="0"
                                                    step="0.01"
                                                    disabled={isSigned}
                                                    value={feeInput}
                                                    onChange={(e) => setFeeInput(e.target.value)}
                                                    placeholder="0.00"
                                                    className="pl-11 tabular-nums"
                                                />
                                            </div>
                                            {(errors as Record<string, string>).fee_cents && (
                                                <p role="alert" className="text-xs text-destructive">
                                                    {(errors as Record<string, string>).fee_cents}
                                                </p>
                                            )}
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label htmlFor="consult_discount">Descuento</Label>
                                            <div className="relative">
                                                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
                                                    {getCurrencySymbol(data.currency)}
                                                </span>
                                                <Input
                                                    id="consult_discount"
                                                    type="number"
                                                    inputMode="decimal"
                                                    min="0"
                                                    step="0.01"
                                                    disabled={isSigned}
                                                    value={discountInput}
                                                    onChange={(e) => setDiscountInput(e.target.value)}
                                                    placeholder="0.00"
                                                    className="pl-11 tabular-nums"
                                                />
                                            </div>
                                            {(errors as Record<string, string>).discount_cents && (
                                                <p role="alert" className="text-xs text-destructive">
                                                    {(errors as Record<string, string>).discount_cents}
                                                </p>
                                            )}
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label htmlFor="consult_insurance">Cobertura ARS</Label>
                                            <div className="relative">
                                                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
                                                    {getCurrencySymbol(data.currency)}
                                                </span>
                                                <Input
                                                    id="consult_insurance"
                                                    type="number"
                                                    inputMode="decimal"
                                                    min="0"
                                                    step="0.01"
                                                    disabled={isSigned}
                                                    value={insuranceInput}
                                                    onChange={(e) => setInsuranceInput(e.target.value)}
                                                    placeholder="0.00"
                                                    className="pl-11 tabular-nums"
                                                />
                                            </div>
                                            {(errors as Record<string, string>).insurance_coverage_cents && (
                                                <p role="alert" className="text-xs text-destructive">
                                                    {
                                                        (errors as Record<string, string>)
                                                            .insurance_coverage_cents
                                                    }
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    {/* Desglose financiero en vivo */}
                                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/35 px-4 py-3">
                                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                                            <span>
                                                Subtotal:{' '}
                                                <strong className="text-foreground">
                                                    {computedFeeCents !== null
                                                        ? formatMoney(computedFeeCents, data.currency)
                                                        : '—'}
                                                </strong>
                                            </span>
                                            {computedDiscountCents > 0 && (
                                                <span>
                                                    − Descuento:{' '}
                                                    <strong className="text-foreground">
                                                        {formatMoney(computedDiscountCents, data.currency)}
                                                    </strong>
                                                </span>
                                            )}
                                            {computedInsuranceCents > 0 && (
                                                <span>
                                                    − Cobertura ARS:{' '}
                                                    <strong className="text-foreground">
                                                        {formatMoney(computedInsuranceCents, data.currency)}
                                                    </strong>
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-baseline gap-2">
                                            <span className="text-xs font-medium text-muted-foreground">
                                                Total paciente:
                                            </span>
                                            <span className="text-lg font-semibold tabular-nums text-primary">
                                                {computedNetDueCents !== null
                                                    ? formatMoney(computedNetDueCents, data.currency)
                                                    : '—'}
                                            </span>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Barra flotante fija de acciones de guardado */}
                            {!isSigned && (
                                <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/95 px-4 py-3 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-card/85">
                                    <div className="flex items-center gap-2 text-xs">
                                        {hasUnacknowledgedAllergyConflict ? (
                                            <>
                                                <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
                                                <span className="font-medium text-destructive">
                                                    Confirma la alerta de alergia antes de guardar
                                                </span>
                                            </>
                                        ) : hasUnsavedChanges ? (
                                            <>
                                                <span
                                                    className="h-2 w-2 shrink-0 rounded-full"
                                                    style={{ backgroundColor: 'var(--status-pending-fg)' }}
                                                    aria-hidden="true"
                                                />
                                                <span className="font-medium text-foreground">
                                                    Sin guardar
                                                </span>
                                                <span className="hidden text-muted-foreground sm:inline">
                                                    · Ctrl+S
                                                </span>
                                            </>
                                        ) : (
                                            <>
                                                <CheckCircle2
                                                    className="h-4 w-4 shrink-0"
                                                    style={{ color: 'var(--status-paid-fg)' }}
                                                />
                                                <span className="text-muted-foreground">
                                                    Guardado
                                                </span>
                                            </>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Button
                                            type="submit"
                                            loading={processing}
                                            disabled={hasUnacknowledgedAllergyConflict}
                                            variant={appointment ? 'outline' : 'default'}
                                        >
                                            <Save className="h-4 w-4" />
                                            Guardar
                                        </Button>

                                        {appointment && appointment.status !== 'completed' && (
                                            <Button
                                                type="button"
                                                loading={processing}
                                                disabled={hasUnacknowledgedAllergyConflict}
                                                onClick={() => submitConsultation(true)}
                                            >
                                                <CheckCircle2 className="h-4 w-4" />
                                                Guardar y finalizar
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            )}
                        </form>

                        {/* Panel de Enmiendas (Addenda) cuando la consulta está firmada o ya tiene enmiendas */}
                        {consultation && (isSigned || (consultation.addenda && consultation.addenda.length > 0)) && (
                            <Card>
                                <CardHeader className="pb-3">
                                    <CardTitle className="flex items-center gap-2 text-base">
                                        <FilePlus2 className="h-4 w-4 text-primary" />
                                        Enmiendas clínicas (Addenda)
                                    </CardTitle>
                                    <CardDescription>
                                        Las enmiendas quedan registradas de forma inmutable con autor y fecha/hora.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {consultation.addenda && consultation.addenda.length > 0 && (
                                        <div className="space-y-2.5">
                                            {consultation.addenda.map((add) => (
                                                <div
                                                    key={add.id}
                                                    className="rounded-lg border border-border bg-muted/30 p-3 text-xs"
                                                >
                                                    <div className="flex items-center justify-between gap-2 text-muted-foreground">
                                                        <span className="font-semibold text-foreground">
                                                            {add.author_name}
                                                        </span>
                                                        <span className="tabular-nums">
                                                            {new Date(add.created_at).toLocaleString('es-DO')}
                                                        </span>
                                                    </div>
                                                    <p className="mt-1.5 whitespace-pre-wrap text-sm text-foreground">
                                                        {add.note}
                                                    </p>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    <form onSubmit={handleAddAddendum} className="space-y-2.5">
                                        <Label htmlFor="addendum_note" className="text-xs">
                                            Nueva enmienda / aclaración
                                        </Label>
                                        <Textarea
                                            id="addendum_note"
                                            value={addendumForm.data.note}
                                            onChange={(e) => addendumForm.setData('note', e.target.value)}
                                            placeholder="Ej. Paciente llama reportando mejoría, se ajusta dosis..."
                                            className="min-h-[80px]"
                                        />
                                        {addendumForm.errors.note && (
                                            <p className="text-xs text-destructive">
                                                {addendumForm.errors.note}
                                            </p>
                                        )}
                                        <div className="flex justify-end">
                                            <Button
                                                type="submit"
                                                size="sm"
                                                loading={addendumForm.processing}
                                                disabled={!addendumForm.data.note.trim()}
                                            >
                                                <FilePlus2 className="h-3.5 w-3.5" />
                                                Agregar enmienda
                                            </Button>
                                        </div>
                                    </form>
                                </CardContent>
                            </Card>
                        )}

                        <div id="section-documents" className="scroll-mt-20">
                            <DocumentDeliveryPanel
                                consultationId={consultation?.id ?? null}
                                patient={patient}
                                doctorClinic={doctorClinic}
                                hasUnsavedChanges={hasUnsavedChanges}
                                onSaveBeforePdf={() => submitConsultation(false)}
                                saving={processing}
                                labStudiesCatalog={labStudiesCatalog}
                            />
                        </div>
                    </div>

                    {/* Columna derecha: Línea de tiempo clínica */}
                    <div className="min-w-0 lg:sticky lg:top-6 lg:col-span-4 lg:self-start">
                        <ClinicalTimelinePanel
                            consultations={timelineConsultations}
                            documents={timelineDocuments}
                            generatedDocuments={timelineGeneratedDocuments}
                            backgroundNotes={patient.background_notes}
                        />
                    </div>
                </div>
            </div>

            {/* Confirmación de firma médico-legal */}
            <ConfirmDialog
                open={signConfirmOpen}
                onOpenChange={setSignConfirmOpen}
                title="Firmar y cerrar consulta"
                description="Al firmar esta consulta quedará bloqueada contra ediciones retroactivas para respaldo médico-legal. Aún podrás añadir enmiendas (addenda) fechadas en el futuro. ¿Deseas firmar ahora?"
                confirmLabel="Sí, firmar y bloquear"
                loading={signing}
                onConfirm={handleSignConsultation}
            />

            {/* Modal rápido de cita de seguimiento */}
            <Dialog open={followUpOpen} onOpenChange={setFollowUpOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Agendar cita de control</DialogTitle>
                        <DialogDescription>
                            Programa rápidamente la próxima visita para {patient.full_name}.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleCreateFollowUp} className="space-y-4">
                        <div className="flex flex-wrap gap-1.5">
                            {[
                                { label: '+7 días', days: 7 },
                                { label: '+15 días', days: 15 },
                                { label: '+1 mes', days: 30 },
                                { label: '+3 meses', days: 90 },
                            ].map((preset) => (
                                <Button
                                    key={preset.label}
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-xs"
                                    onClick={() =>
                                        followUpForm.setData('scheduled_date', addDaysToIso(preset.days))
                                    }
                                >
                                    {preset.label}
                                </Button>
                            ))}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="followup_date">Fecha *</Label>
                                <DatePicker
                                    id="followup_date"
                                    value={followUpForm.data.scheduled_date}
                                    onChange={(val) => followUpForm.setData('scheduled_date', val)}
                                    clearable={false}
                                />
                                {followUpForm.errors.scheduled_date && (
                                    <p className="text-xs text-destructive">
                                        {followUpForm.errors.scheduled_date}
                                    </p>
                                )}
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="followup_time">Hora *</Label>
                                <Input
                                    id="followup_time"
                                    type="time"
                                    required
                                    value={followUpForm.data.scheduled_time}
                                    onChange={(e) =>
                                        followUpForm.setData('scheduled_time', e.target.value)
                                    }
                                    className="tabular-nums"
                                />
                                {followUpForm.errors.scheduled_time && (
                                    <p className="text-xs text-destructive">
                                        {followUpForm.errors.scheduled_time}
                                    </p>
                                )}
                            </div>
                        </div>

                        {followUpForm.errors.scheduled_at && (
                            <p className="text-xs font-medium text-destructive">
                                {followUpForm.errors.scheduled_at}
                            </p>
                        )}

                        <div className="space-y-1.5">
                            <Label htmlFor="followup_reason">Motivo del control</Label>
                            <Input
                                id="followup_reason"
                                value={followUpForm.data.reason}
                                onChange={(e) => followUpForm.setData('reason', e.target.value)}
                                placeholder="Ej. Revisión de resultados de laboratorio"
                            />
                            {followUpForm.errors.reason && (
                                <p className="text-xs text-destructive">{followUpForm.errors.reason}</p>
                            )}
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setFollowUpOpen(false)}
                                disabled={followUpForm.processing}
                            >
                                Cancelar
                            </Button>
                            <Button type="submit" loading={followUpForm.processing}>
                                <CalendarPlus className="h-4 w-4" />
                                Programar control
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
