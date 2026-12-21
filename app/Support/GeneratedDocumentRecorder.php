<?php

namespace App\Support;

use App\Enums\ClinicalPdfType;
use App\Models\Consultation;
use App\Models\GeneratedDocument;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class GeneratedDocumentRecorder
{
    public const PRIVATE_DISK = 'local';

    /**
     * Persists the rendered PDF bytes to private storage and records it on the patient.
     *
     * @param  array<string, mixed>  $metadata
     */
    public static function record(
        Consultation $consultation,
        ClinicalPdfType $type,
        string $pdfBytes,
        int $generatedByUserId,
        array $metadata = [],
    ): GeneratedDocument {
        $storagePath = "generated-documents/{$consultation->patient_id}/".Str::uuid().'.pdf';

        Storage::disk(self::PRIVATE_DISK)->put($storagePath, $pdfBytes);

        return GeneratedDocument::query()->create([
            'patient_id' => $consultation->patient_id,
            'consultation_id' => $consultation->id,
            'generated_by' => $generatedByUserId,
            'type' => $type,
            'title' => $type->label().' — '.now()->format('d/m/Y'),
            'file_path' => $storagePath,
            'file_size' => strlen($pdfBytes),
            'metadata' => self::cleanMetadata($type, $metadata),
            'emitted_at' => now(),
        ]);
    }

    /**
     * @param  array<string, mixed>  $metadata
     * @return array<string, mixed>
     */
    private static function cleanMetadata(ClinicalPdfType $type, array $metadata): array
    {
        return match ($type) {
            ClinicalPdfType::MedicalCertificate => array_filter([
                'rest_days' => isset($metadata['rest_days']) ? (int) $metadata['rest_days'] : null,
                'start_date' => $metadata['start_date'] ?? null,
                'certificate_notes' => $metadata['certificate_notes'] ?? null,
            ], fn ($v) => $v !== null && $v !== ''),
            ClinicalPdfType::LabOrder => array_filter([
                'studies' => $metadata['studies'] ?? null,
                'other_studies' => $metadata['other_studies'] ?? null,
                'instructions' => $metadata['instructions'] ?? null,
            ], fn ($v) => $v !== null && $v !== '' && $v !== []),
            ClinicalPdfType::Referral => array_filter([
                'referred_to' => $metadata['referred_to'] ?? null,
                'urgency' => $metadata['urgency'] ?? null,
                'referral_reason' => $metadata['referral_reason'] ?? null,
            ], fn ($v) => $v !== null && $v !== ''),
            ClinicalPdfType::Prescription, ClinicalPdfType::MedicalReport => array_filter([
                'channel' => $metadata['channel'] ?? 'pdf',
                'recipient_email' => $metadata['recipient_email'] ?? null,
            ], fn ($v) => $v !== null && $v !== ''),
        };
    }
}
