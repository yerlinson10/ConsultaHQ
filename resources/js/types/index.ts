import type { LucideIcon } from 'lucide-react';

export type UserRole = 'doctor' | 'secretaria';

export interface AuthUser {
    id: number;
    name: string;
    email: string;
    role: UserRole;
    role_label: string;
    can_access_clinical: boolean;
    license_number: string | null;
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
