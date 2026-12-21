<?php

namespace App\Enums;

enum UserRole: string
{
    case Doctor = 'doctor';
    case Secretaria = 'secretaria';

    public function label(): string
    {
        return match ($this) {
            self::Doctor => 'Médico',
            self::Secretaria => 'Secretaria',
        };
    }

    public function canAccessClinicalData(): bool
    {
        return $this === self::Doctor;
    }

    /**
     * @return list<string>
     */
    public function defaultPermissions(): array
    {
        $operational = [
            'patients.view',
            'patients.create',
            'patients.update',
            'appointments.view',
            'appointments.create',
            'appointments.update',
            'appointments.cancel',
            'arrivals.manage',
            'payments.view',
            'payments.create',
            'payments.update',
        ];

        return match ($this) {
            self::Secretaria => $operational,
            self::Doctor => [
                ...$operational,
                'patients.delete',
                'appointments.delete',
                'payments.delete',
                'payments.void',
                'clinical_records.view',
                'clinical_records.create',
                'clinical_records.update',
                'clinical_records.delete',
                'medical_reports.view',
                'medical_reports.create',
                'medical_reports.update',
                'medical_reports.delete',
                'medical_reports.export_pdf',
                'templates.view',
                'templates.manage',
                'audit_logs.view',
                'settings.manage',
            ],
        };
    }
}
