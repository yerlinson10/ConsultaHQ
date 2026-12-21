<?php

namespace App\Enums;

enum ClinicalPdfType: string
{
    case Prescription = 'prescription';
    case LabOrder = 'lab_order';
    case MedicalCertificate = 'medical_certificate';
    case Referral = 'referral';
    case MedicalReport = 'medical_report';

    public function label(): string
    {
        return match ($this) {
            self::Prescription => 'Receta médica',
            self::LabOrder => 'Orden de analíticas y estudios',
            self::MedicalCertificate => 'Certificado / Licencia médica',
            self::Referral => 'Referencia médica',
            self::MedicalReport => 'Informe médico',
        };
    }

    public function viewName(): string
    {
        return match ($this) {
            self::Prescription => 'pdf.prescription',
            self::LabOrder => 'pdf.lab-order',
            self::MedicalCertificate => 'pdf.medical-certificate',
            self::Referral => 'pdf.referral',
            self::MedicalReport => 'pdf.medical-report',
        };
    }

    public function filePrefix(): string
    {
        return match ($this) {
            self::Prescription => 'receta-medica',
            self::LabOrder => 'orden-estudios',
            self::MedicalCertificate => 'certificado-medico',
            self::Referral => 'referencia-medica',
            self::MedicalReport => 'informe-medico',
        };
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    public static function options(): array
    {
        return array_map(
            fn (self $type) => [
                'value' => $type->value,
                'label' => $type->label(),
            ],
            self::cases(),
        );
    }
}
