<?php

namespace App\Http\Controllers;

use App\Enums\AppointmentStatus;
use App\Enums\MedicalTemplateType;
use App\Http\Requests\SaveConsultationRequest;
use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\GeneratedDocument;
use App\Models\Insurer;
use App\Models\MedicalService;
use App\Models\MedicalTemplate;
use App\Models\Patient;
use App\Models\PatientDocument;
use App\Models\Prescription;
use App\Services\PatientGeneralReportService;
use App\Support\RichText;
use App\Support\RichTextSanitizer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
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

    public function updateLabStudies(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'studies' => ['present', 'array', 'max:200'],
            'studies.*' => ['required', 'string', 'max:150'],
        ], [
            'studies.present' => 'La lista de analíticas es obligatoria.',
            'studies.array' => 'Formato inválido para la lista de analíticas.',
            'studies.max' => 'Puedes guardar hasta 200 analíticas en tu lista.',
            'studies.*.string' => 'Cada analítica debe ser un texto válido.',
            'studies.*.max' => 'Cada analítica no puede superar los 150 caracteres.',
        ]);

        $normalized = [];
        $seen = [];

        foreach ($validated['studies'] as $raw) {
            $name = trim(preg_replace('/\s+/', ' ', (string) $raw) ?? '');
            if ($name === '') {
                continue;
            }
            $key = mb_strtolower($name);
            if (isset($seen[$key])) {
                continue;
            }
            $seen[$key] = true;
            $normalized[] = $name;
        }

        $request->user()->update([
            'lab_studies_catalog' => $normalized,
        ]);

        return response()->json([
            'studies' => $normalized,
        ]);
    }

    public function show(Request $request, Consultation $consultation): Response
    {
        Gate::authorize('view', $consultation);

        $consultation->loadMissing(['patient', 'appointment', 'prescription.items', 'signedBy:id,name']);

        return $this->renderWorkspace($request, $consultation->patient, $consultation->appointment, $consultation);
    }

    public function store(
        SaveConsultationRequest $request,
        PatientGeneralReportService $reportService,
    ): RedirectResponse {
        Gate::authorize('create', Consultation::class);

        $doctor = $request->user();
        $appointmentId = $request->filled('appointment_id') ? (int) $request->input('appointment_id') : null;

        $result = DB::transaction(function () use ($request, $doctor, $appointmentId, $reportService): array {
            if ($appointmentId !== null) {
                Appointment::query()->whereKey($appointmentId)->lockForUpdate()->first();
                $existing = Consultation::query()->where('appointment_id', $appointmentId)->first();
                if ($existing) {
                    return ['consultation' => $existing, 'already_existed' => true];
                }
            }

            $defaultCurrency = BillingController::clinicDefaultCurrency($doctor);
            $feeCents = $request->has('fee_cents') && $request->input('fee_cents') !== null && $request->input('fee_cents') !== ''
                ? (int) $request->input('fee_cents')
                : null;
            $discountCents = (int) $request->input('discount_cents', 0);
            $insuranceCents = (int) $request->input('insurance_coverage_cents', 0);
            $insurerId = $request->filled('insurer_id') ? (int) $request->input('insurer_id') : null;
            $serviceId = $request->filled('medical_service_id') ? (int) $request->input('medical_service_id') : null;
            $currency = $request->filled('currency') ? $request->string('currency')->toString() : $defaultCurrency;

            $vitalSigns = $this->normalizeVitalSigns($request->input('vital_signs'));
            $cie10Codes = $request->input('cie10_codes');

            $consultation = Consultation::query()->create([
                'appointment_id' => $appointmentId,
                'patient_id' => (int) $request->input('patient_id'),
                'doctor_id' => $doctor->id,
                'chief_complaint' => RichTextSanitizer::sanitize($request->string('chief_complaint')->trim()->toString()) ?? $request->string('chief_complaint')->trim()->toString(),
                'symptoms' => $request->filled('symptoms') ? RichTextSanitizer::sanitize($request->string('symptoms')->trim()->toString()) : null,
                'vital_signs' => $vitalSigns,
                'diagnosis' => RichTextSanitizer::sanitize($request->input('diagnosis')),
                'cie10_codes' => is_array($cie10Codes) && $cie10Codes !== [] ? $cie10Codes : null,
                'observations' => RichTextSanitizer::sanitize($request->input('observations')),
                'medical_service_id' => $serviceId,
                'fee_cents' => $feeCents,
                'discount_cents' => $discountCents,
                'insurance_coverage_cents' => $insuranceCents,
                'insurer_id' => $insurerId,
                'currency' => $currency,
            ]);

            $this->syncPrescription($consultation, $request);

            $isClosingConsultation = $appointmentId === null || $request->boolean('complete_appointment');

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

                    if ($request->has('fee_cents') || $request->has('medical_service_id')) {
                        $updates['medical_service_id'] = $serviceId;
                        $updates['fee_cents'] = $feeCents;
                        $updates['discount_cents'] = $discountCents;
                        $updates['insurance_coverage_cents'] = $insuranceCents;
                        $updates['insurer_id'] = $insurerId;
                        $updates['currency'] = $currency;
                    }

                    if ($updates !== []) {
                        $appointment->update($updates);
                    }
                }
            }

            if ($isClosingConsultation) {
                $reportService->appendConsultation($consultation, $doctor);
            }

            return ['consultation' => $consultation, 'already_existed' => false];
        });

        /** @var Consultation $consultation */
        $consultation = $result['consultation'];

        if ($result['already_existed']) {
            return redirect()
                ->route('consultations.show', $consultation)
                ->with('success', 'Esta cita ya tenía una consulta registrada.');
        }

        $message = $request->boolean('complete_appointment')
            ? 'Consulta guardada, cita finalizada y agregada al informe médico general.'
            : 'Consulta y receta guardadas correctamente.';

        return redirect()
            ->route('consultations.show', $consultation)
            ->with('success', $message);
    }

    public function update(
        SaveConsultationRequest $request,
        Consultation $consultation,
        PatientGeneralReportService $reportService,
    ): RedirectResponse {
        Gate::authorize('update', $consultation);

        if ($consultation->isSigned()) {
            return back()->with('error', 'Esta consulta está firmada y bloqueada. Registra una enmienda (addendum) para añadir notas.');
        }

        DB::transaction(function () use ($request, $consultation, $reportService): void {
            $billingUpdates = [];
            if ($request->has('fee_cents') || $request->has('medical_service_id')) {
                $billingUpdates = [
                    'medical_service_id' => $request->filled('medical_service_id') ? (int) $request->input('medical_service_id') : null,
                    'fee_cents' => $request->input('fee_cents') !== null && $request->input('fee_cents') !== ''
                        ? (int) $request->input('fee_cents')
                        : null,
                    'discount_cents' => (int) $request->input('discount_cents', 0),
                    'insurance_coverage_cents' => (int) $request->input('insurance_coverage_cents', 0),
                    'insurer_id' => $request->filled('insurer_id') ? (int) $request->input('insurer_id') : null,
                    'currency' => $request->filled('currency')
                        ? $request->string('currency')->toString()
                        : ($consultation->currency ?: BillingController::clinicDefaultCurrency($request->user())),
                ];
            }

            $extraClinical = [];
            if ($request->has('vital_signs')) {
                $extraClinical['vital_signs'] = $this->normalizeVitalSigns($request->input('vital_signs'));
            }
            if ($request->has('cie10_codes')) {
                $codes = $request->input('cie10_codes');
                $extraClinical['cie10_codes'] = is_array($codes) && $codes !== [] ? $codes : null;
            }

            $consultation->update(array_merge([
                'chief_complaint' => RichTextSanitizer::sanitize($request->string('chief_complaint')->trim()->toString()) ?? $request->string('chief_complaint')->trim()->toString(),
                'symptoms' => $request->filled('symptoms') ? RichTextSanitizer::sanitize($request->string('symptoms')->trim()->toString()) : null,
                'diagnosis' => RichTextSanitizer::sanitize($request->input('diagnosis')),
                'observations' => RichTextSanitizer::sanitize($request->input('observations')),
            ], $extraClinical, $billingUpdates));

            $this->syncPrescription($consultation, $request);

            if ($consultation->appointment) {
                $apptUpdates = $billingUpdates;
                if ($request->boolean('complete_appointment')) {
                    $apptUpdates['status'] = AppointmentStatus::Completed;
                    if ($consultation->appointment->consultation_started_at === null) {
                        $apptUpdates['consultation_started_at'] = now();
                    }
                }

                if ($apptUpdates !== []) {
                    $consultation->appointment->update($apptUpdates);
                }

                if ($request->boolean('complete_appointment')) {
                    $reportService->appendConsultation($consultation, $request->user());
                }
            }
        });

        $message = $request->boolean('complete_appointment')
            ? 'Consulta actualizada, cita finalizada y agregada al informe médico general.'
            : 'Consulta actualizada correctamente.';

        return back()->with('success', $message);
    }

    /**
     * Medico-legal signing: locks the consultation note against silent retroactive edits.
     */
    public function sign(Request $request, Consultation $consultation): RedirectResponse
    {
        Gate::authorize('update', $consultation);

        if ($consultation->isSigned()) {
            return back()->with('success', 'Esta consulta ya estaba firmada.');
        }

        $consultation->update([
            'signed_at' => now(),
            'signed_by' => $request->user()->id,
        ]);

        return back()->with('success', 'Consulta firmada y cerrada médico-legalmente.');
    }

    /**
     * Appends an immutable, timestamped addendum to a signed consultation.
     */
    public function addAddendum(Request $request, Consultation $consultation): RedirectResponse
    {
        Gate::authorize('update', $consultation);

        $validated = $request->validate([
            'note' => ['required', 'string', 'min:3', 'max:5000'],
        ], [
            'note.required' => 'Escribe el contenido de la enmienda.',
        ]);

        $addenda = is_array($consultation->addenda) ? $consultation->addenda : [];
        $addenda[] = [
            'id' => (string) Str::uuid(),
            'note' => trim($validated['note']),
            'author_id' => $request->user()->id,
            'author_name' => $request->user()->name,
            'created_at' => now()->toIso8601String(),
        ];

        $consultation->update(['addenda' => $addenda]);

        return back()->with('success', 'Enmienda registrada en la historia clínica.');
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

    /**
     * @return array<string, float|int>|null
     */
    private function normalizeVitalSigns(mixed $raw): ?array
    {
        if (! is_array($raw)) {
            return null;
        }

        $keys = [
            'bp_systolic',
            'bp_diastolic',
            'heart_rate',
            'respiratory_rate',
            'temperature_c',
            'spo2',
            'weight_kg',
            'height_cm',
            'bmi',
        ];

        $clean = [];
        foreach ($keys as $key) {
            if (isset($raw[$key]) && $raw[$key] !== '' && $raw[$key] !== null && is_numeric($raw[$key])) {
                $clean[$key] = round((float) $raw[$key], 2);
            }
        }

        if (isset($clean['weight_kg'], $clean['height_cm']) && $clean['height_cm'] > 0) {
            $heightM = $clean['height_cm'] / 100;
            $clean['bmi'] = round($clean['weight_kg'] / ($heightM * $heightM), 1);
        }

        return $clean === [] ? null : $clean;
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
            ->limit(50)
            ->get()
            ->map(fn (Consultation $c) => [
                'id' => $c->id,
                'doctor_name' => $c->doctor?->name ?? '—',
                'chief_complaint' => RichText::plainText($c->chief_complaint),
                'symptoms' => RichText::plainText($c->symptoms),
                'vital_signs' => $c->vital_signs,
                'cie10_codes' => $c->cie10_codes ?? [],
                'diagnosis' => RichText::plainText($c->diagnosis),
                'diagnosis_html' => RichTextSanitizer::toHtml($c->diagnosis),
                'observations' => RichText::plainText($c->observations),
                'observations_html' => RichTextSanitizer::toHtml($c->observations),
                'signed_at' => $c->signed_at?->toIso8601String(),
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
            ->limit(50)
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
            ->limit(50)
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

        $defaultCurrency = BillingController::clinicDefaultCurrency($doctor);
        $services = MedicalService::query()
            ->active()
            ->with('insurerCoverages:id,medical_service_id,insurer_id,coverage_cents')
            ->orderBy('name')
            ->get()
            ->map(fn (MedicalService $s) => [
                'id' => $s->id,
                'name' => $s->name,
                'code' => $s->code,
                'default_price_cents' => $s->default_price_cents,
                'currency' => $s->currency,
                'default_duration_minutes' => $s->default_duration_minutes,
                'insurer_coverages' => $s->insurerCoverages
                    ->mapWithKeys(fn ($c) => [(string) $c->insurer_id => $c->coverage_cents])
                    ->all(),
            ]);

        $insurers = Insurer::query()
            ->active()
            ->orderBy('name')
            ->get(['id', 'name', 'code'])
            ->map(fn (Insurer $ins) => [
                'id' => $ins->id,
                'name' => $ins->name,
                'code' => $ins->code,
                'is_active' => true,
            ]);

        // Recently prescribed medications by this doctor for fast autocomplete
        $recentMedications = DB::table('prescription_items')
            ->join('prescriptions', 'prescriptions.id', '=', 'prescription_items.prescription_id')
            ->where('prescriptions.doctor_id', $doctor->id)
            ->select('prescription_items.medication', DB::raw('MAX(prescription_items.dosage) as dosage'), DB::raw('MAX(prescription_items.frequency) as frequency'), DB::raw('MAX(prescription_items.duration) as duration'))
            ->groupBy('prescription_items.medication')
            ->orderByRaw('COUNT(*) DESC')
            ->limit(40)
            ->get()
            ->map(fn ($row) => [
                'medication' => (string) $row->medication,
                'dosage' => (string) ($row->dosage ?? ''),
                'frequency' => (string) ($row->frequency ?? ''),
                'duration' => (string) ($row->duration ?? ''),
            ])
            ->values();

        return Inertia::render('Consultations/Workspace', [
            'patient' => [
                'id' => $patient->id,
                'full_name' => $patient->full_name,
                'document_id' => $patient->document_id,
                'birth_date' => $patient->birth_date?->format('Y-m-d'),
                'age' => $patient->age,
                'sex' => $patient->sex,
                'blood_type' => $patient->blood_type,
                'phone' => $patient->phone,
                'email' => $patient->email,
                'insurer_id' => $patient->insurer_id,
                'insurance_provider' => $patient->insurance_provider,
                'allergies' => $patient->allergies ?? [],
                'chronic_conditions' => $patient->chronic_conditions ?? [],
                'habitual_medications' => $patient->habitual_medications ?? [],
                'background_notes' => $patient->background_notes,
            ],
            'doctorClinic' => [
                'id' => $doctor->id,
                'name' => $doctor->name,
                'clinic_name' => $doctor->clinic_name ?: config('app.name', 'ConsultaHQ'),
                'specialty' => $doctor->specialty,
            ],
            'appointment' => $appointment ? [
                'id' => $appointment->id,
                'scheduled_at' => $appointment->scheduled_at?->format('Y-m-d\TH:i:s'),
                'status' => $appointment->status->value,
                'status_label' => $appointment->status->label(),
                'reason' => $appointment->reason,
                'medical_service_id' => $appointment->medical_service_id,
                'fee_cents' => $appointment->fee_cents,
                'discount_cents' => $appointment->discount_cents,
                'insurance_coverage_cents' => $appointment->insurance_coverage_cents,
                'insurer_id' => $appointment->insurer_id,
                'paid_cents' => $appointment->paidCents(),
                'balance_cents' => $appointment->balanceCents(),
                'currency' => $appointment->currency ?: $defaultCurrency,
                'payment_status' => $appointment->paymentStatus(),
            ] : null,
            'consultation' => $activeConsultation ? [
                'id' => $activeConsultation->id,
                'appointment_id' => $activeConsultation->appointment_id,
                'chief_complaint' => $activeConsultation->chief_complaint ?? '',
                'symptoms' => $activeConsultation->symptoms ?? '',
                'vital_signs' => $activeConsultation->vital_signs ?? [],
                'diagnosis' => $activeConsultation->diagnosis ?? '',
                'cie10_codes' => $activeConsultation->cie10_codes ?? [],
                'observations' => $activeConsultation->observations ?? '',
                'signed_at' => $activeConsultation->signed_at?->toIso8601String(),
                'signed_by_name' => $activeConsultation->signedBy?->name,
                'addenda' => $activeConsultation->addenda ?? [],
                'medical_service_id' => $activeConsultation->medical_service_id ?? $appointment?->medical_service_id,
                'fee_cents' => $activeConsultation->fee_cents ?? $appointment?->fee_cents,
                'discount_cents' => $activeConsultation->discount_cents ?: ($appointment?->discount_cents ?? 0),
                'insurance_coverage_cents' => $activeConsultation->insurance_coverage_cents ?: ($appointment?->insurance_coverage_cents ?? 0),
                'insurer_id' => $activeConsultation->insurer_id ?? $appointment?->insurer_id ?? $patient->insurer_id,
                'paid_cents' => $activeConsultation->paidCents(),
                'balance_cents' => $activeConsultation->balanceCents(),
                'currency' => $activeConsultation->currency ?: ($appointment?->currency ?: $defaultCurrency),
                'payment_status' => $activeConsultation->paymentStatus(),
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
            'services' => $services,
            'insurers' => $insurers,
            'defaultCurrency' => $defaultCurrency,
            'timelineConsultations' => $pastConsultations,
            'timelineDocuments' => $documents,
            'timelineGeneratedDocuments' => $generatedDocuments,
            'noteTemplates' => $templates->whereIn('type', [
                MedicalTemplateType::ConsultationNote->value,
                MedicalTemplateType::LabOrder->value,
            ])->values(),
            'prescriptionTemplates' => $templates->where('type', MedicalTemplateType::PrescriptionCombo->value)->values(),
            'hasPreviousPrescription' => $hasPreviousPrescription,
            'recentMedications' => $recentMedications,
            'labStudiesCatalog' => $doctor->labStudiesCatalog(),
        ]);
    }
}
