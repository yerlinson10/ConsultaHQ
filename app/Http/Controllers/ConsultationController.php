<?php

namespace App\Http\Controllers;

use App\Enums\AppointmentStatus;
use App\Enums\MedicalTemplateType;
use App\Http\Requests\SaveConsultationRequest;
use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\GeneratedDocument;
use App\Models\MedicalTemplate;
use App\Models\Patient;
use App\Models\PatientDocument;
use App\Models\Prescription;
use App\Support\RichText;
use App\Support\RichTextSanitizer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ConsultationController extends Controller
{
    public function openForAppointment(Request $request, Appointment $appointment): Response
    {
        Gate::authorize('create', Consultation::class);

        $existing = Consultation::query()
            ->where('appointment_id', $appointment->id)
            ->with('prescription.items')
            ->first();

        if ($existing) {
            return $this->renderWorkspace($request, $existing->patient, $appointment, $existing);
        }

        return $this->renderWorkspace($request, $appointment->patient, $appointment, null);
    }

    public function createForPatient(Request $request, Patient $patient): Response
    {
        Gate::authorize('create', Consultation::class);

        return $this->renderWorkspace($request, $patient, null, null);
    }

    public function show(Request $request, Consultation $consultation): Response
    {
        Gate::authorize('view', $consultation);

        $consultation->loadMissing(['patient', 'appointment', 'prescription.items']);

        return $this->renderWorkspace($request, $consultation->patient, $consultation->appointment, $consultation);
    }

    public function store(SaveConsultationRequest $request): RedirectResponse
    {
        Gate::authorize('create', Consultation::class);

        $doctor = $request->user();
        $appointmentId = $request->filled('appointment_id') ? (int) $request->input('appointment_id') : null;

        if ($appointmentId !== null) {
            $existing = Consultation::query()->where('appointment_id', $appointmentId)->first();
            if ($existing) {
                return redirect()
                    ->route('consultations.show', $existing)
                    ->with('success', 'Esta cita ya tenía una consulta registrada.');
            }
        }

        $consultation = DB::transaction(function () use ($request, $doctor, $appointmentId): Consultation {
            $consultation = Consultation::query()->create([
                'appointment_id' => $appointmentId,
                'patient_id' => (int) $request->input('patient_id'),
                'doctor_id' => $doctor->id,
                'chief_complaint' => $request->string('chief_complaint')->trim()->toString(),
                'symptoms' => $request->filled('symptoms') ? $request->string('symptoms')->trim()->toString() : null,
                'diagnosis' => RichTextSanitizer::sanitize($request->input('diagnosis')),
                'observations' => RichTextSanitizer::sanitize($request->input('observations')),
            ]);

            $this->syncPrescription($consultation, $request);

            // Auto-append consultation summary to the patient's general medical report.
            $patient = Patient::query()->find($consultation->patient_id);
            if ($patient && ($consultation->diagnosis || $consultation->observations)) {
                $lines = [
                    '--- Consulta del '.now()->format('d/m/Y').' ('.$doctor->name.') ---',
                ];
                if ($text = RichText::plainText($consultation->chief_complaint)) {
                    $lines[] = "Motivo: {$text}";
                }
                if ($text = RichText::plainText($consultation->symptoms)) {
                    $lines[] = "Síntomas: {$text}";
                }
                if ($text = RichText::plainText($consultation->diagnosis)) {
                    $lines[] = "Diagnóstico: {$text}";
                }
                if ($text = RichText::plainText($consultation->observations)) {
                    $lines[] = "Informe / Evolución:\n{$text}";
                }
                $entry = implode("\n", $lines);
                $existingReport = trim((string) $patient->general_report);
                $patient->update([
                    'general_report' => $existingReport !== '' ? "{$existingReport}\n\n{$entry}" : $entry,
                ]);
            }

            if ($appointmentId !== null) {
                $appointment = Appointment::query()->find($appointmentId);
                if ($appointment) {
                    $complete = $request->boolean('complete_appointment');
                    $updates = [];

                    if ($complete) {
                        $updates['status'] = AppointmentStatus::Completed;
                    } elseif (in_array($appointment->status, [
                        AppointmentStatus::Scheduled,
                        AppointmentStatus::Confirmed,
                        AppointmentStatus::WaitingRoom,
                    ], true)) {
                        $updates['status'] = AppointmentStatus::InConsultation;
                    }

                    if ($appointment->consultation_started_at === null) {
                        $updates['consultation_started_at'] = now();
                    }

                    if ($updates !== []) {
                        $appointment->update($updates);
                    }
                }
            }

            return $consultation;
        });

        $message = $request->boolean('complete_appointment')
            ? 'Consulta guardada y cita finalizada.'
            : 'Consulta y receta guardadas correctamente.';

        return redirect()
            ->route('consultations.show', $consultation)
            ->with('success', $message);
    }

    public function update(SaveConsultationRequest $request, Consultation $consultation): RedirectResponse
    {
        Gate::authorize('update', $consultation);

        DB::transaction(function () use ($request, $consultation): void {
            $consultation->update([
                'chief_complaint' => $request->string('chief_complaint')->trim()->toString(),
                'symptoms' => $request->filled('symptoms') ? $request->string('symptoms')->trim()->toString() : null,
                'diagnosis' => RichTextSanitizer::sanitize($request->input('diagnosis')),
                'observations' => RichTextSanitizer::sanitize($request->input('observations')),
            ]);

            $this->syncPrescription($consultation, $request);

            if ($request->boolean('complete_appointment') && $consultation->appointment) {
                $updates = ['status' => AppointmentStatus::Completed];
                if ($consultation->appointment->consultation_started_at === null) {
                    $updates['consultation_started_at'] = now();
                }
                $consultation->appointment->update($updates);
            }
        });

        $message = $request->boolean('complete_appointment')
            ? 'Consulta actualizada y cita finalizada.'
            : 'Consulta actualizada correctamente.';

        return back()->with('success', $message);
    }

    public function duplicateLatestPrescription(Request $request, Patient $patient): JsonResponse
    {
        Gate::authorize('duplicateLatest', Prescription::class);

        $excludeConsultationId = $request->integer('exclude_consultation_id') ?: null;

        $prescription = Prescription::query()
            ->where('patient_id', $patient->id)
            ->whereHas('items')
            ->when(
                $excludeConsultationId !== null,
                fn ($query) => $query->where('consultation_id', '!=', $excludeConsultationId),
            )
            ->with('items')
            ->latest('created_at')
            ->latest('id')
            ->first();

        if (! $prescription) {
            return response()->json([
                'found' => false,
                'notes' => null,
                'items' => [],
            ]);
        }

        return response()->json([
            'found' => true,
            'prescription_id' => $prescription->id,
            'created_at' => $prescription->created_at?->toIso8601String(),
            'notes' => $prescription->notes,
            'items' => $prescription->items->map(fn ($item) => [
                'medication' => $item->medication,
                'dosage' => $item->dosage ?? '',
                'frequency' => $item->frequency ?? '',
                'duration' => $item->duration ?? '',
                'instructions' => $item->instructions ?? '',
            ])->values(),
        ]);
    }

    private function syncPrescription(Consultation $consultation, SaveConsultationRequest $request): void
    {
        $items = $request->input('prescription_items', []);
        $notes = $request->filled('prescription_notes')
            ? $request->string('prescription_notes')->trim()->toString()
            : null;

        $prescription = $consultation->prescription;

        if ($items === [] && $notes === null) {
            if ($prescription) {
                $prescription->items()->delete();
                $prescription->delete();
            }

            return;
        }

        if (! $prescription) {
            $prescription = $consultation->prescription()->create([
                'patient_id' => $consultation->patient_id,
                'doctor_id' => $request->user()->id,
                'notes' => $notes,
            ]);
        } else {
            $prescription->update(['notes' => $notes]);
            $prescription->items()->delete();
        }

        foreach ($items as $item) {
            $prescription->items()->create([
                'medication' => trim((string) $item['medication']),
                'dosage' => isset($item['dosage']) && trim((string) $item['dosage']) !== '' ? trim((string) $item['dosage']) : null,
                'frequency' => isset($item['frequency']) && trim((string) $item['frequency']) !== '' ? trim((string) $item['frequency']) : null,
                'duration' => isset($item['duration']) && trim((string) $item['duration']) !== '' ? trim((string) $item['duration']) : null,
                'instructions' => isset($item['instructions']) && trim((string) $item['instructions']) !== '' ? trim((string) $item['instructions']) : null,
            ]);
        }
    }

    private function renderWorkspace(
        Request $request,
        Patient $patient,
        ?Appointment $appointment,
        ?Consultation $activeConsultation,
    ): Response {
        $doctor = $request->user();

        $pastConsultations = Consultation::query()
            ->where('patient_id', $patient->id)
            ->when($activeConsultation, fn ($q) => $q->whereKeyNot($activeConsultation->id))
            ->with(['doctor:id,name', 'prescription.items'])
            ->latest('created_at')
            ->latest('id')
            ->get()
            ->map(fn (Consultation $c) => [
                'id' => $c->id,
                'doctor_name' => $c->doctor?->name ?? '—',
                'chief_complaint' => RichText::plainText($c->chief_complaint),
                'symptoms' => RichText::plainText($c->symptoms),
                'diagnosis' => RichText::plainText($c->diagnosis),
                'observations' => RichText::plainText($c->observations),
                'created_at' => $c->created_at?->toIso8601String(),
                'prescription_notes' => $c->prescription?->notes,
                'prescription_items' => $c->prescription?->items->map(fn ($item) => [
                    'medication' => $item->medication,
                    'dosage' => $item->dosage ?? '',
                    'frequency' => $item->frequency ?? '',
                    'duration' => $item->duration ?? '',
                    'instructions' => $item->instructions ?? '',
                ])->values()->all() ?? [],
            ]);

        $documents = $patient->documents()
            ->visibleTo($doctor)
            ->with('uploader:id,name')
            ->latest()
            ->get()
            ->map(fn (PatientDocument $doc) => [
                'id' => $doc->id,
                'title' => $doc->title,
                'category' => $doc->category->value,
                'category_label' => $doc->category->label(),
                'is_clinical_sensitive' => $doc->is_clinical_sensitive,
                'mime_type' => $doc->mime_type,
                'file_size' => $doc->file_size,
                'notes' => $doc->notes,
                'uploader_name' => $doc->uploader?->name ?? '—',
                'created_at' => $doc->created_at?->toIso8601String(),
                'preview_url' => route('patients.documents.preview', [$patient, $doc]),
                'download_url' => route('patients.documents.download', [$patient, $doc]),
                'can_delete' => false,
                'can_toggle_sensitivity' => false,
            ]);

        $templates = MedicalTemplate::query()
            ->where('doctor_id', $doctor->id)
            ->orderBy('name')
            ->get()
            ->map(fn (MedicalTemplate $t) => [
                'id' => $t->id,
                'type' => $t->type->value,
                'type_label' => $t->type->label(),
                'name' => $t->name,
                'content' => $t->content ?? [],
                'updated_at' => $t->updated_at?->toIso8601String(),
            ]);

        $hasPreviousPrescription = Prescription::query()
            ->where('patient_id', $patient->id)
            ->whereHas('items')
            ->when($activeConsultation, fn ($q) => $q->where('consultation_id', '!=', $activeConsultation->id))
            ->exists();

        $generatedDocuments = $patient->generatedDocuments()
            ->with('generator:id,name')
            ->latest('emitted_at')
            ->latest('id')
            ->get()
            ->map(fn (GeneratedDocument $doc) => [
                'id' => $doc->id,
                'consultation_id' => $doc->consultation_id,
                'type' => $doc->type->value,
                'type_label' => $doc->type->label(),
                'title' => $doc->title,
                'file_size' => $doc->file_size,
                'metadata' => $doc->metadata ?? [],
                'generator_name' => $doc->generator?->name ?? '—',
                'emitted_at' => $doc->emitted_at?->toIso8601String(),
                'preview_url' => route('patients.generated-documents.preview', [$patient, $doc]),
                'download_url' => route('patients.generated-documents.download', [$patient, $doc]),
            ]);

        return Inertia::render('Consultations/Workspace', [
            'patient' => [
                'id' => $patient->id,
                'full_name' => $patient->full_name,
                'document_id' => $patient->document_id,
                'birth_date' => $patient->birth_date?->format('Y-m-d'),
                'phone' => $patient->phone,
                'email' => $patient->email,
                'insurance_provider' => $patient->insurance_provider,
                'allergies' => $patient->allergies ?? [],
                'background_notes' => $patient->background_notes,
            ],
            'doctorClinic' => [
                'name' => $doctor->name,
                'clinic_name' => $doctor->clinic_name ?: config('app.name', 'ConsultaHQ'),
                'specialty' => $doctor->specialty,
            ],
            'appointment' => $appointment ? [
                'id' => $appointment->id,
                'scheduled_at' => $appointment->scheduled_at?->toIso8601String(),
                'status' => $appointment->status->value,
                'status_label' => $appointment->status->label(),
                'reason' => $appointment->reason,
            ] : null,
            'consultation' => $activeConsultation ? [
                'id' => $activeConsultation->id,
                'appointment_id' => $activeConsultation->appointment_id,
                'chief_complaint' => $activeConsultation->chief_complaint ?? '',
                'symptoms' => $activeConsultation->symptoms ?? '',
                'diagnosis' => $activeConsultation->diagnosis ?? '',
                'observations' => $activeConsultation->observations ?? '',
                'prescription_notes' => $activeConsultation->prescription?->notes ?? '',
                'prescription_items' => $activeConsultation->prescription?->items->map(fn ($item) => [
                    'medication' => $item->medication,
                    'dosage' => $item->dosage ?? '',
                    'frequency' => $item->frequency ?? '',
                    'duration' => $item->duration ?? '',
                    'instructions' => $item->instructions ?? '',
                ])->values()->all() ?? [],
                'updated_at' => $activeConsultation->updated_at?->toIso8601String(),
            ] : null,
            'timelineConsultations' => $pastConsultations,
            'timelineDocuments' => $documents,
            'timelineGeneratedDocuments' => $generatedDocuments,
            'noteTemplates' => $templates->whereIn('type', [
                MedicalTemplateType::ConsultationNote->value,
                MedicalTemplateType::LabOrder->value,
            ])->values(),
            'prescriptionTemplates' => $templates->where('type', MedicalTemplateType::PrescriptionCombo->value)->values(),
            'hasPreviousPrescription' => $hasPreviousPrescription,
        ]);
    }
}
