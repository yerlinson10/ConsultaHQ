<?php

namespace App\Services;

use App\Models\Consultation;
use App\Models\Patient;
use App\Models\User;
use App\Support\RichText;
use App\Support\RichTextSanitizer;
use Illuminate\Support\Facades\DB;

class PatientGeneralReportService
{
    public function formatConsultationEntry(Consultation $consultation): ?string
    {
        $consultation->loadMissing('doctor:id,name');

        $chiefComplaint = RichText::plainText($consultation->chief_complaint);
        $symptoms = RichText::plainText($consultation->symptoms);
        $diagnosisHtml = RichTextSanitizer::toHtml($consultation->diagnosis);
        $observationsHtml = RichTextSanitizer::toHtml($consultation->observations);

        $hasDiagnosis = $diagnosisHtml !== '' && RichText::plainText($diagnosisHtml) !== '';
        $hasObservations = $observationsHtml !== '' && RichText::plainText($observationsHtml) !== '';

        if ($chiefComplaint === '' && $symptoms === '' && ! $hasDiagnosis && ! $hasObservations) {
            return null;
        }

        $date = ($consultation->created_at ?? now())->format('d/m/Y');
        $doctorName = $consultation->doctor?->name ?? 'Médico';

        $blocks = [
            '<h3>Consulta del '.e($date).' — '.e($doctorName).'</h3>',
        ];

        if ($chiefComplaint !== '') {
            $blocks[] = '<p><strong>Motivo:</strong> '.nl2br(e($chiefComplaint), false).'</p>';
        }
        if ($symptoms !== '') {
            $blocks[] = '<p><strong>Síntomas:</strong> '.nl2br(e($symptoms), false).'</p>';
        }
        if ($hasDiagnosis) {
            $blocks[] = '<p><strong>Diagnóstico:</strong></p>'.$diagnosisHtml;
        }
        if ($hasObservations) {
            $blocks[] = '<p><strong>Informe / Evolución:</strong></p>'.$observationsHtml;
        }

        return implode('', $blocks);
    }

    /**
     * Atomically appends a consultation summary to the patient's general report
     * without overwriting any existing content. Safe under concurrent writes.
     */
    public function appendConsultation(Consultation $consultation, ?User $actor = null): bool
    {
        return DB::transaction(function () use ($consultation, $actor): bool {
            // Lock patient first, then consultation, to keep lock ordering consistent across all writers.
            $lockedPatient = Patient::query()
                ->whereKey($consultation->patient_id)
                ->lockForUpdate()
                ->first();

            if (! $lockedPatient) {
                return false;
            }

            $lockedConsultation = Consultation::query()
                ->whereKey($consultation->id)
                ->with('doctor:id,name')
                ->lockForUpdate()
                ->first();

            if (! $lockedConsultation || $lockedConsultation->general_report_synced_at !== null) {
                return false;
            }

            $entry = $this->formatConsultationEntry($lockedConsultation);
            if ($entry === null) {
                return false;
            }

            $now = now();
            $existingHtml = RichTextSanitizer::toHtml($lockedPatient->general_report);

            if ($existingHtml !== '' && str_contains($existingHtml, $entry)) {
                $lockedConsultation->forceFill(['general_report_synced_at' => $now])->save();

                return false;
            }

            $nextReport = $existingHtml !== '' ? "{$existingHtml}<hr>{$entry}" : $entry;

            $lockedPatient->update([
                'general_report' => $nextReport,
                'general_report_version' => ((int) $lockedPatient->general_report_version) + 1,
                'general_report_updated_at' => $now,
                'general_report_updated_by' => $actor?->id ?? $lockedConsultation->doctor_id,
            ]);

            $lockedConsultation->forceFill(['general_report_synced_at' => $now])->save();

            return true;
        });
    }

    /**
     * Non-destructively appends only consultations that have not yet been added
     * to the patient's general report. Never erases existing manual or synced content.
     *
     * @return array{appended_count: int, patient: Patient}
     */
    public function syncPendingConsultations(Patient $patient, ?User $actor = null): array
    {
        return DB::transaction(function () use ($patient, $actor): array {
            $lockedPatient = Patient::query()
                ->whereKey($patient->id)
                ->lockForUpdate()
                ->firstOrFail();

            $pendingConsultations = Consultation::query()
                ->where('patient_id', $lockedPatient->id)
                ->whereNull('general_report_synced_at')
                ->with('doctor:id,name')
                ->orderBy('created_at')
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            $currentHtml = RichTextSanitizer::toHtml($lockedPatient->general_report);
            $appendedCount = 0;
            $now = now();

            foreach ($pendingConsultations as $consultation) {
                $entry = $this->formatConsultationEntry($consultation);
                if ($entry === null) {
                    continue;
                }

                if ($currentHtml !== '' && str_contains($currentHtml, $entry)) {
                    $consultation->forceFill(['general_report_synced_at' => $now])->save();

                    continue;
                }

                $currentHtml = $currentHtml !== '' ? "{$currentHtml}<hr>{$entry}" : $entry;
                $consultation->forceFill(['general_report_synced_at' => $now])->save();
                $appendedCount++;
            }

            if ($appendedCount > 0) {
                $lockedPatient->update([
                    'general_report' => $currentHtml,
                    'general_report_version' => ((int) $lockedPatient->general_report_version) + 1,
                    'general_report_updated_at' => $now,
                    'general_report_updated_by' => $actor?->id,
                ]);
            }

            return [
                'appended_count' => $appendedCount,
                'patient' => $lockedPatient->fresh(['generalReportUpdatedBy:id,name']),
            ];
        });
    }

    /**
     * Explicitly re-appends a specific consultation's rich-text summary to the
     * patient's general report, even if it was previously synced or partially deleted.
     * Always appends without erasing any existing report content.
     *
     * @return array{appended: bool, patient: Patient}
     */
    public function reappendConsultation(Patient $patient, Consultation $consultation, ?User $actor = null): array
    {
        return DB::transaction(function () use ($patient, $consultation, $actor): array {
            $lockedPatient = Patient::query()
                ->whereKey($patient->id)
                ->lockForUpdate()
                ->firstOrFail();

            $lockedConsultation = Consultation::query()
                ->whereKey($consultation->id)
                ->where('patient_id', $lockedPatient->id)
                ->with('doctor:id,name')
                ->lockForUpdate()
                ->firstOrFail();

            $entry = $this->formatConsultationEntry($lockedConsultation);
            if ($entry === null) {
                return [
                    'appended' => false,
                    'patient' => $lockedPatient->fresh(['generalReportUpdatedBy:id,name']),
                ];
            }

            $now = now();
            $currentHtml = RichTextSanitizer::toHtml($lockedPatient->general_report);
            $nextReport = $currentHtml !== '' ? "{$currentHtml}<hr>{$entry}" : $entry;

            $lockedPatient->update([
                'general_report' => $nextReport,
                'general_report_version' => ((int) $lockedPatient->general_report_version) + 1,
                'general_report_updated_at' => $now,
                'general_report_updated_by' => $actor?->id ?? $lockedConsultation->doctor_id,
            ]);

            $lockedConsultation->forceFill(['general_report_synced_at' => $now])->save();

            return [
                'appended' => true,
                'patient' => $lockedPatient->fresh(['generalReportUpdatedBy:id,name']),
            ];
        });
    }

    /**
     * Updates the patient's general report using optimistic locking combined with
     * a database row lock so concurrent edits from other users or closing
     * consultations are never silently overwritten.
     *
     * @return array{conflict: bool, patient: Patient}
     */
    public function updateManually(
        Patient $patient,
        ?string $content,
        int $expectedVersion,
        ?User $actor = null,
    ): array {
        return DB::transaction(function () use ($patient, $content, $expectedVersion, $actor): array {
            $lockedPatient = Patient::query()
                ->whereKey($patient->id)
                ->lockForUpdate()
                ->firstOrFail();

            $currentVersion = (int) $lockedPatient->general_report_version;

            if ($currentVersion !== $expectedVersion) {
                $lockedPatient->loadMissing('generalReportUpdatedBy:id,name');

                return [
                    'conflict' => true,
                    'patient' => $lockedPatient,
                ];
            }

            $normalized = RichTextSanitizer::sanitize($content);

            $lockedPatient->update([
                'general_report' => $normalized,
                'general_report_version' => $currentVersion + 1,
                'general_report_updated_at' => now(),
                'general_report_updated_by' => $actor?->id,
            ]);

            return [
                'conflict' => false,
                'patient' => $lockedPatient->fresh(['generalReportUpdatedBy:id,name']),
            ];
        });
    }
}
