<?php

namespace App\Support;

use App\Enums\ClinicalPdfType;
use App\Models\Consultation;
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
        $consultation->loadMissing(['patient', 'doctor', 'prescription.items']);

        $doctor = $consultation->doctor;
        $patient = $consultation->patient;
        $prescription = $consultation->prescription;

        $restDays = max(1, min(365, (int) ($input['rest_days'] ?? 3)));
        $startDate = isset($input['start_date']) && $input['start_date'] !== ''
            ? Carbon::parse((string) $input['start_date'])
            : now();
        $endDate = $startDate->copy()->addDays($restDays - 1);

        $selectedStudies = [];
        if (isset($input['studies'])) {
            $raw = is_array($input['studies'])
                ? $input['studies']
                : explode(',', (string) $input['studies']);
            $selectedStudies = array_values(array_filter(array_map('trim', $raw)));
        }

        return [
            'documentTitle' => $type->label(),
            'issuedAt' => now()->format('d/m/Y'),
            'validUntil' => now()->addDays(30)->format('d/m/Y'),
            'doctor' => [
                'name' => $doctor?->name ?? 'Médico',
                'email' => $doctor?->email,
                'clinic_name' => $doctor?->clinic_name,
                'clinic_address' => $doctor?->clinic_address,
                'clinic_phone' => $doctor?->clinic_phone,
                'specialty' => $doctor?->specialty,
                'license_number' => $doctor?->license_number,
                'signature_data_uri' => $doctor?->signatureDataUri(),
                'stamp_data_uri' => $doctor?->stampDataUri(),
            ],
            'patient' => [
                'full_name' => $patient?->full_name ?? 'Paciente',
                'document_id' => $patient?->document_id,
                'birth_date' => $patient?->birth_date?->format('d/m/Y'),
                'age' => $patient?->birth_date ? $patient->birth_date->age.' años' : null,
                'phone' => $patient?->phone,
                'email' => $patient?->email,
                'allergies' => $patient?->allergies ?? [],
                'background_notes' => $patient?->background_notes,
            ],
            'consultation' => [
                'id' => $consultation->id,
                'chief_complaint' => $consultation->chief_complaint,
                'symptoms' => $consultation->symptoms,
                'diagnosis' => $consultation->diagnosis,
                'observations' => $consultation->observations,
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
}
