import type { LucideIcon } from 'lucide-react';

export type UserRole = 'doctor' | 'secretaria';
export type AppearanceMode = 'light' | 'dark' | 'system';

export interface AuthUser {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    role: UserRole;
    role_label: string;
    can_access_clinical: boolean;
    license_number: string | null;
    appearance: AppearanceMode;
    two_factor_enabled: boolean;
    permissions: string[];
}

export interface FlashMessages {
    success: string | null;
    error: string | null;
}

export interface SharedPageProps {
    app: {
        name: string;
        mode: 'desktop' | 'web';
        is_desktop: boolean;
    };
    auth: {
        user: AuthUser | null;
    };
    flash: FlashMessages;
    errors: Record<string, string>;
    [key: string]: unknown;
}

export interface NavItem {
    title: string;
    href: string;
    icon: LucideIcon;
    roles: UserRole[];
    clinicalOnly?: boolean;
    badge?: string;
}

export interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

export interface PaginatedResponse<T> {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    prev_page_url: string | null;
    next_page_url: string | null;
    links: PaginationLink[];
}

export interface VitalSignsData {
    bp_systolic?: number | string | null;
    bp_diastolic?: number | string | null;
    heart_rate?: number | string | null;
    respiratory_rate?: number | string | null;
    temperature_c?: number | string | null;
    spo2?: number | string | null;
    weight_kg?: number | string | null;
    height_cm?: number | string | null;
    bmi?: number | string | null;
}

export interface Cie10CodeItem {
    code: string;
    description: string;
}

export interface ConsultationAddendum {
    id: string;
    note: string;
    author_id: number;
    author_name: string;
    created_at: string;
}

export interface PatientSummary {
    id: number;
    first_name: string;
    last_name: string;
    full_name: string;
    document_id: string | null;
    birth_date: string | null;
    age?: number | null;
    sex?: 'M' | 'F' | 'O' | null;
    phone: string | null;
    email: string | null;
    insurer_id?: number | null;
    insurance_provider: string | null;
    has_allergies: boolean;
    allergies: string[];
}

export interface PatientDetail {
    id: number;
    first_name: string;
    last_name: string;
    full_name: string;
    document_id: string | null;
    birth_date: string | null;
    age?: number | null;
    sex?: 'M' | 'F' | 'O' | null;
    blood_type?: string | null;
    phone: string | null;
    email: string | null;
    address: string | null;
    insurance_provider: string | null;
    insurer_id?: number | null;
    insurance_number: string | null;
    emergency_contact_name: string | null;
    emergency_contact_phone: string | null;
    allergies: string[];
    chronic_conditions?: string[];
    habitual_medications?: string[];
    background_notes: string | null;
    general_report: string | null;
    general_report_version: number;
    general_report_updated_at: string | null;
    general_report_updated_by_name: string | null;
    unsynced_consultations_count: number;
    created_at: string | null;
    updated_at: string | null;
}

export interface VitalsHistoryPoint {
    consultation_id: number;
    date: string;
    iso_date: string | null;
    vital_signs: VitalSignsData;
}

export type DocumentCategoryValue = 'laboratorio' | 'imagen' | 'green_cube' | 'otro';

export interface DocumentCategoryOption {
    value: DocumentCategoryValue;
    label: string;
}

export interface PatientDocumentItem {
    id: number;
    title: string;
    category: DocumentCategoryValue;
    category_label: string;
    is_clinical_sensitive: boolean;
    mime_type: string;
    file_size: number;
    notes: string | null;
    uploader_name: string;
    created_at: string | null;
    preview_url: string;
    download_url: string;
    can_delete: boolean;
    can_toggle_sensitivity: boolean;
}

export type AppointmentStatusValue =
    | 'scheduled'
    | 'confirmed'
    | 'waiting_room'
    | 'in_consultation'
    | 'completed'
    | 'no_show'
    | 'cancelled';

export type WaitlistStatusValue = 'waiting' | 'scheduled' | 'cancelled';

export interface AgendaAppointment {
    id: number;
    patient_id: number;
    patient_name: string;
    patient_document: string | null;
    patient_phone: string | null;
    patient_has_allergies: boolean;
    patient_allergies?: string[];
    doctor_id: number;
    doctor_name: string;
    scheduled_at: string;
    duration_minutes: number;
    status: AppointmentStatusValue;
    status_label: string;
    waiting_room_arrived_at: string | null;
    consultation_started_at: string | null;
    confirmed_at?: string | null;
    reason: string | null;
    medical_service_id?: number | null;
    service_name?: string | null;
    fee_cents?: number | null;
    discount_cents?: number;
    insurance_coverage_cents?: number;
    insurer_id?: number | null;
    patient_due_cents?: number;
    paid_cents?: number;
    balance_cents?: number;
    currency?: string;
    payment_status?: PaymentChargeStatus;
    notes: string | null;
}

export interface WaitlistEntryItem {
    id: number;
    patient_id: number;
    patient_name: string;
    patient_document: string | null;
    patient_phone: string | null;
    preferred_date: string | null;
    notes: string | null;
    status: WaitlistStatusValue;
    created_at: string | null;
}

export interface DayScheduleConfig {
    enabled: boolean;
    start: string;
    end: string;
    break_start?: string | null;
    break_end?: string | null;
}

export interface BlockedDateEntry {
    date: string;
    reason: string;
}

export interface ConsultationSchedule {
    configured: boolean;
    slot_minutes: number;
    days: Record<string, DayScheduleConfig>;
    blocked_dates?: BlockedDateEntry[];
}

export interface DoctorOption {
    id: number;
    name: string;
    schedule?: ConsultationSchedule;
}

export interface PatientOption {
    id: number;
    name: string;
    document_id: string | null;
    insurer_id?: number | null;
    insurance_provider?: string | null;
}

export interface StatusOption {
    value: AppointmentStatusValue;
    label: string;
}

export type AgendaViewMode = 'day' | 'week' | 'month' | 'list';

export interface CalendarSyncInfo {
    enabled: boolean;
    feed_url: string | null;
    webcal_url: string | null;
    privacy_mode?: boolean;
    created_at: string | null;
}

export type MedicalTemplateTypeValue = 'consultation_note' | 'prescription_combo' | 'lab_order';

export interface MedicalTemplateTypeOption {
    value: MedicalTemplateTypeValue;
    label: string;
}

export interface PrescriptionItemDraft {
    _key?: string;
    medication: string;
    dosage: string;
    frequency: string;
    duration: string;
    instructions: string;
}

export interface MedicalTemplateContent {
    chief_complaint?: string;
    symptoms?: string;
    diagnosis?: string;
    observations?: string;
    notes?: string;
    body?: string;
    items?: PrescriptionItemDraft[];
    studies?: string[];
    instructions?: string;
}

export interface MedicalTemplateItem {
    id: number;
    type: MedicalTemplateTypeValue;
    type_label: string;
    name: string;
    content: MedicalTemplateContent;
    updated_at: string | null;
}

export interface ConsultationTimelineItem {
    id: number;
    doctor_name: string;
    chief_complaint: string | null;
    symptoms: string | null;
    vital_signs?: VitalSignsData | null;
    cie10_codes?: Cie10CodeItem[];
    diagnosis: string | null;
    diagnosis_html?: string | null;
    observations: string | null;
    observations_html?: string | null;
    signed_at?: string | null;
    created_at: string | null;
    prescription_notes: string | null;
    prescription_items: PrescriptionItemDraft[];
}

export interface ActiveConsultationData {
    id: number;
    appointment_id: number | null;
    chief_complaint: string;
    symptoms: string;
    vital_signs?: VitalSignsData;
    diagnosis: string;
    cie10_codes?: Cie10CodeItem[];
    observations: string;
    signed_at?: string | null;
    signed_by_name?: string | null;
    addenda?: ConsultationAddendum[];
    medical_service_id?: number | null;
    fee_cents?: number | null;
    discount_cents?: number;
    insurance_coverage_cents?: number;
    insurer_id?: number | null;
    paid_cents?: number;
    balance_cents?: number;
    currency?: string;
    payment_status?: PaymentChargeStatus;
    prescription_notes: string;
    prescription_items: PrescriptionItemDraft[];
    updated_at: string | null;
}

export interface WorkspacePatient {
    id: number;
    full_name: string;
    document_id: string | null;
    birth_date: string | null;
    age?: number | null;
    sex?: 'M' | 'F' | 'O' | null;
    blood_type?: string | null;
    phone: string | null;
    email: string | null;
    insurer_id?: number | null;
    insurance_provider: string | null;
    allergies: string[];
    chronic_conditions?: string[];
    habitual_medications?: string[];
    background_notes: string | null;
}

export interface DoctorClinicInfo {
    id?: number;
    name: string;
    clinic_name: string;
    specialty: string | null;
}

export interface RecentMedicationOption {
    medication: string;
    dosage: string;
    frequency: string;
    duration: string;
}

export interface GeneratedDocumentItem {
    id: number;
    consultation_id: number | null;
    type: 'prescription' | 'lab_order' | 'medical_certificate' | 'referral' | 'medical_report';
    type_label: string;
    title: string;
    file_size: number;
    metadata: Record<string, unknown>;
    generator_name: string;
    emitted_at: string | null;
    preview_url: string;
    download_url: string;
}

export interface PatientConsultationSummary {
    id: number;
    doctor_name: string;
    chief_complaint: string | null;
    diagnosis: string | null;
    observations: string | null;
    vital_signs?: VitalSignsData | null;
    cie10_codes?: Cie10CodeItem[];
    signed_at?: string | null;
    prescription_count: number;
    created_at: string | null;
    general_report_synced_at?: string | null;
    url: string;
    report_pdf_url: string;
}

export type PaymentMethodValue = 'cash' | 'card' | 'transfer' | 'insurance' | 'other';
export type PaymentStatusValue = 'paid' | 'void';
export type PaymentChargeStatus = 'unbilled' | 'pending' | 'partial' | 'paid';
export type ArsClaimStatusValue = 'none' | 'pending' | 'submitted' | 'paid' | 'rejected';

export interface CurrencyOption {
    value: 'DOP' | 'USD';
    label: string;
    symbol: string;
}

export interface CurrencyTotalItem {
    currency: string;
    total_cents: number;
    count: number;
}

export interface PaymentMethodOption {
    value: PaymentMethodValue;
    label: string;
}

export interface InsurerItem {
    id: number;
    name: string;
    code?: string | null;
    phone?: string | null;
    email?: string | null;
    notes?: string | null;
    is_active?: boolean;
    coverages_count?: number;
}

export interface MedicalServiceItem {
    id: number;
    name: string;
    code: string | null;
    description?: string | null;
    default_price_cents: number;
    currency: string;
    default_duration_minutes: number;
    is_active?: boolean;
    insurer_coverages?: Record<string, number>;
}

export interface BillingPatientOption {
    id: number;
    name: string;
    document_id: string | null;
    insurer_id?: number | null;
    insurance_provider: string | null;
}

export interface PendingChargeItem {
    key: string;
    source: 'appointment' | 'consultation';
    appointment_id: number | null;
    consultation_id: number | null;
    patient_id: number;
    patient_name: string;
    patient_document: string | null;
    insurer_id?: number | null;
    patient_insurance: string | null;
    doctor_name: string;
    medical_service_id: number | null;
    service_name: string | null;
    concept: string;
    scheduled_at: string | null;
    days_overdue?: number;
    appointment_status: string;
    appointment_status_label: string;
    fee_cents: number | null;
    discount_cents: number;
    insurance_coverage_cents: number;
    patient_due_cents: number;
    paid_cents: number;
    balance_cents: number;
    currency: string;
    payment_status: PaymentChargeStatus;
}

export interface PaymentRecordItem {
    id: number;
    receipt_number: string;
    patient_id: number;
    patient_name: string;
    patient_document: string | null;
    appointment_id: number | null;
    consultation_id: number | null;
    service_name: string | null;
    concept: string;
    recorded_by: string;
    subtotal_cents: number;
    discount_cents: number;
    insurance_coverage_cents: number;
    amount_cents: number;
    amount_received_cents: number | null;
    change_cents: number;
    currency: string;
    method: PaymentMethodValue;
    method_label: string;
    reference: string | null;
    insurance_provider: string | null;
    authorization_number?: string | null;
    ncf_number?: string | null;
    ars_claim_status?: ArsClaimStatusValue;
    ars_claim_status_label?: string;
    notes: string | null;
    status: PaymentStatusValue;
    status_label: string;
    paid_at: string | null;
    voided_at: string | null;
    voided_by_name: string | null;
    void_reason: string | null;
    receipt_url: string;
    receipt_pdf_url: string;
}

export interface ArsClaimItem {
    id: number;
    receipt_number: string;
    patient_id: number;
    patient_name: string;
    patient_document: string | null;
    patient_insurance_number: string | null;
    insurer_id: number | null;
    insurer_name: string;
    authorization_number: string | null;
    ncf_number: string | null;
    concept: string;
    insurance_coverage_cents: number;
    currency: string;
    ars_claim_status: ArsClaimStatusValue;
    ars_claim_status_label: string;
    paid_at: string | null;
    ars_claimed_at: string | null;
    ars_paid_at: string | null;
}

export interface MethodBreakdownItem {
    method: PaymentMethodValue;
    label: string;
    count: number;
    total_cents: number;
    currency?: string;
}

export interface RevenueTrendDay {
    date: string;
    label: string;
    total_cents: number;
    count: number;
}

export interface BillingSummary {
    default_currency: string;
    today_total_cents: number;
    today_by_currency?: CurrencyTotalItem[];
    today_count: number;
    period_total_cents: number;
    period_by_currency?: CurrencyTotalItem[];
    period_count: number;
    period_void_count: number;
    pending_total_cents: number;
    pending_by_currency?: CurrencyTotalItem[];
    pending_count: number;
    breakdown_by_method: MethodBreakdownItem[];
    revenue_trend?: {
        currency: string;
        days: RevenueTrendDay[];
    };
}

export interface StaffMemberItem {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    role: UserRole;
    role_label: string;
    specialty: string | null;
    license_number: string | null;
    is_active: boolean;
    two_factor_enabled: boolean;
    is_current_user: boolean;
    created_at: string | null;
}
