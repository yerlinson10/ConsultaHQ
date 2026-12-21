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

export interface PatientSummary {
    id: number;
    first_name: string;
    last_name: string;
    full_name: string;
    document_id: string | null;
    birth_date: string | null;
    phone: string | null;
    email: string | null;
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
    phone: string | null;
    email: string | null;
    address: string | null;
    insurance_provider: string | null;
    insurance_number: string | null;
    emergency_contact_name: string | null;
    emergency_contact_phone: string | null;
    allergies: string[];
    background_notes: string | null;
    general_report: string | null;
    general_report_version: number;
    general_report_updated_at: string | null;
    general_report_updated_by_name: string | null;
    unsynced_consultations_count: number;
    created_at: string | null;
    updated_at: string | null;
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
    doctor_id: number;
    doctor_name: string;
    scheduled_at: string;
    duration_minutes: number;
    status: AppointmentStatusValue;
    status_label: string;
    waiting_room_arrived_at: string | null;
    consultation_started_at: string | null;
    reason: string | null;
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
}

export interface ConsultationSchedule {
    configured: boolean;
    slot_minutes: number;
    days: Record<string, DayScheduleConfig>;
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
    created_at: string | null;
}

export type MedicalTemplateTypeValue = 'consultation_note' | 'prescription_combo' | 'lab_order';

export interface MedicalTemplateTypeOption {
    value: MedicalTemplateTypeValue;
    label: string;
}

export interface PrescriptionItemDraft {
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
    diagnosis: string | null;
    observations: string | null;
    created_at: string | null;
    prescription_notes: string | null;
    prescription_items: PrescriptionItemDraft[];
}

export interface ActiveConsultationData {
    id: number;
    appointment_id: number | null;
    chief_complaint: string;
    symptoms: string;
    diagnosis: string;
    observations: string;
    prescription_notes: string;
    prescription_items: PrescriptionItemDraft[];
    updated_at: string | null;
}

export interface WorkspacePatient {
    id: number;
    full_name: string;
    document_id: string | null;
    birth_date: string | null;
    phone: string | null;
    email: string | null;
    insurance_provider: string | null;
    allergies: string[];
    background_notes: string | null;
}

export interface DoctorClinicInfo {
    name: string;
    clinic_name: string;
    specialty: string | null;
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
    prescription_count: number;
    created_at: string | null;
    general_report_synced_at?: string | null;
    url: string;
    report_pdf_url: string;
}
