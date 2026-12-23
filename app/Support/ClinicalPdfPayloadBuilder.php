<?php

namespace App\Support;

use App\Enums\ClinicalPdfType;
use App\Models\Consultation;
use BaconQrCode\Renderer\Color\Rgb;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\Fill;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Carbon\Carbon;
use Illuminate\Support\Str;

class ClinicalPdfPayloadBuilder
{
    /**
     * @return array<string, list<string>>
     */
    public static function defaultStudyGroups(): array
    {
        return [
            'Hematología y Bioquímica' => [
                'Hemograma completo',
                'Glucemia en ayunas',
                'Hemoglobina glicosilada (HbA1c)',
                'Perfil lipídico',
                'Creatinina / Urea',
                'Transaminasas (TGO / TGP)',
            ],
            'Orina, Hormonas y Otros' => [
                'Examen general de orina',
                'Coprológico',
                'TSH / T4 libre',
                'Vitamina D',
                'Proteína C reactiva (PCR)',
                'Radiografía / Ecografía',
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    public static function build(Consultation $consultation, ClinicalPdfType $type, array $input = []): array
    {
        $consultation->loadMissing(['patient', 'doctor', 'prescription.items', 'signedBy:id,name']);

        $doctor = $consultation->doctor;
        $patient = $consultation->patient;
        $prescription = $consultation->prescription;

        $clinicNow = ClinicTime::now($doctor);
        $restDays = max(1, min(365, (int) ($input['rest_days'] ?? 3)));

        $startDate = $clinicNow->copy();
        if (isset($input['start_date']) && is_string($input['start_date']) && trim($input['start_date']) !== '') {
            try {
                $startDate = Carbon::parse($input['start_date']);
            } catch (\Throwable) {
                $startDate = $clinicNow->copy();
            }
        }
        $endDate = $startDate->copy()->addDays($restDays - 1);

        $selectedStudies = [];
        if (isset($input['studies'])) {
            $raw = is_array($input['studies'])
                ? $input['studies']
                : explode(',', (string) $input['studies']);
            $selectedStudies = array_values(array_filter(array_map('trim', $raw)));
        }

        $folio = strtoupper($type->filePrefix()).'-'.$consultation->id.'-'.$clinicNow->format('Ymd');
        $verificationText = implode(' | ', array_filter([
            'ConsultaHQ',
            'Folio: '.$folio,
            'Paciente: '.($patient?->full_name ?? 'Paciente'),
            'Doc: '.($patient?->document_id ?? 'N/D'),
            'Médico: '.($doctor?->name ?? 'Médico'),
            $doctor?->license_number ? 'Exeq: '.$doctor->license_number : null,
            'Fecha: '.$clinicNow->format('d/m/Y'),
        ]));

        $issuedAtLabel = match ($type) {
            ClinicalPdfType::Prescription => 'Fecha de la receta',
            ClinicalPdfType::LabOrder => 'Fecha de la orden',
            ClinicalPdfType::MedicalCertificate => 'Fecha de emisión',
            ClinicalPdfType::Referral => 'Fecha de referencia',
            ClinicalPdfType::MedicalReport => 'Fecha del informe',
        };

        $qrSvg = self::qrSvg($verificationText);

        return [
            'documentTitle' => $type->label(),
            'documentFolio' => $folio,
            'verificationQrSvg' => $qrSvg,
            'verificationQrDataUri' => self::qrDataUri($qrSvg),
            'issuedAtLabel' => $issuedAtLabel,
            'issuedAt' => $clinicNow->format('d/m/Y'),
            'validUntil' => $clinicNow->copy()->addDays(30)->format('d/m/Y'),
            'doctor' => [
                'name' => $doctor?->name ?? 'Médico',
                'email' => $doctor?->email,
                'clinic_name' => $doctor?->clinic_name,
                'clinic_address' => $doctor?->clinic_address,
                'clinic_phone' => $doctor?->clinic_phone,
                'clinic_rnc' => $doctor?->clinic_rnc,
                'clinic_email' => $doctor?->clinic_email,
                'specialty' => $doctor?->specialty,
                'license_number' => $doctor?->license_number,
                'logo_data_uri' => $doctor?->logoDataUri(),
                'signature_data_uri' => $doctor?->signatureDataUri(),
                'stamp_data_uri' => $doctor?->stampDataUri(),
            ],
            'patient' => [
                'full_name' => $patient?->full_name ?? 'Paciente',
                'document_id' => $patient?->document_id,
                'birth_date' => $patient?->birth_date?->format('d/m/Y'),
                'age' => $patient?->birth_date ? $patient->birth_date->age.' años' : null,
                'sex' => $patient?->sex,
                'blood_type' => $patient?->blood_type,
                'phone' => $patient?->phone,
                'email' => $patient?->email,
                'allergies' => $patient?->allergies ?? [],
                'background_notes' => $patient?->background_notes,
            ],
            'consultation' => [
                'id' => $consultation->id,
                'chief_complaint' => $consultation->chief_complaint,
                'symptoms' => $consultation->symptoms,
                'vital_signs' => $consultation->vital_signs ?? [],
                'diagnosis' => $consultation->diagnosis,
                'cie10_codes' => $consultation->cie10_codes ?? [],
                'observations' => $consultation->observations,
                'signed_at' => $consultation->signed_at
                    ? ClinicTime::toClinic($consultation->signed_at, $doctor)->format('d/m/Y H:i')
                    : null,
            ],
            'prescription' => [
                'notes' => $prescription?->notes,
                'items' => $prescription?->items->map(fn ($item) => [
                    'medication' => $item->medication,
                    'dosage' => $item->dosage,
                    'frequency' => $item->frequency,
                    'duration' => $item->duration,
                    'instructions' => $item->instructions,
                ])->values()->all() ?? [],
            ],
            'extra' => [
                'study_groups' => self::defaultStudyGroups(),
                'selected_studies' => $selectedStudies,
                'other_studies' => trim((string) ($input['other_studies'] ?? '')),
                'instructions' => trim((string) ($input['instructions'] ?? '')),
                'rest_days' => $restDays,
                'start_date' => $startDate->format('d/m/Y'),
                'end_date' => $endDate->format('d/m/Y'),
                'certificate_notes' => trim((string) ($input['certificate_notes'] ?? '')),
                'referred_to' => trim((string) ($input['referred_to'] ?? '')),
                'urgency' => in_array($input['urgency'] ?? 'normal', ['normal', 'urgente'], true)
                    ? (string) ($input['urgency'] ?? 'normal')
                    : 'normal',
                'referral_reason' => trim((string) ($input['referral_reason'] ?? '')),
            ],
        ];
    }

    public static function filename(Consultation $consultation, ClinicalPdfType $type): string
    {
        $patientSlug = Str::slug($consultation->patient?->full_name ?? 'paciente');

        return "{$type->filePrefix()}-{$patientSlug}-{$consultation->id}.pdf";
    }

    public static function qrSvg(string $content): string
    {
        try {
            $svg = (new Writer(
                new ImageRenderer(
                    new RendererStyle(64, 0, null, null, Fill::uniformColor(new Rgb(255, 255, 255), new Rgb(15, 23, 42))),
                    new SvgImageBackEnd,
                ),
            ))->writeString($content);

            return trim(substr($svg, (int) strpos($svg, "\n") + 1));
        } catch (\Throwable) {
            return '';
        }
    }

    public static function qrDataUri(string $svg): string
    {
        if ($svg === '') {
            return '';
        }

        return 'data:image/svg+xml;base64,'.base64_encode($svg);
    }
}
