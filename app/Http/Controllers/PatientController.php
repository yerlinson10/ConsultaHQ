<?php

namespace App\Http\Controllers;

use App\Contracts\PdfRendererInterface;
use App\Enums\ClinicalPdfType;
use App\Enums\DocumentCategory;
use App\Http\Requests\StorePatientRequest;
use App\Http\Requests\UpdatePatientRequest;
use App\Models\Consultation;
use App\Models\GeneratedDocument;
use App\Models\Insurer;
use App\Models\Patient;
use App\Models\PatientDocument;
use App\Services\PatientGeneralReportService;
use App\Support\ClinicTime;
use App\Support\GeneratedDocumentRecorder;
use App\Support\RichText;
use App\Support\RichTextSanitizer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class PatientController extends Controller
{
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Patient::class);

        $search = trim((string) $request->query('search', ''));
        $insurerId = $request->filled('insurer_id') ? (int) $request->query('insurer_id') : null;
        $onlyAllergies = $request->boolean('only_allergies');

        $patients = Patient::query()
            ->search($search)
            ->when($insurerId !== null, fn ($q) => $q->where('insurer_id', $insurerId))
            ->when($onlyAllergies, fn ($q) => $q->whereNotNull('allergies')->where('allergies', '!=', '[]'))
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->paginate(15)
            ->withQueryString()
            ->through(fn (Patient $patient) => [
                'id' => $patient->id,
                'first_name' => $patient->first_name,
                'last_name' => $patient->last_name,
                'full_name' => $patient->full_name,
                'document_id' => $patient->document_id,
                'birth_date' => $patient->birth_date?->format('Y-m-d'),
                'age' => $patient->age,
                'sex' => $patient->sex,
                'phone' => $patient->phone,
                'email' => $patient->email,
                'insurer_id' => $patient->insurer_id,
                'insurance_provider' => $patient->insurance_provider,
                'has_allergies' => $patient->hasAllergies(),
                'allergies' => $patient->allergies ?? [],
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

        return Inertia::render('Patients/Index', [
            'patients' => $patients,
            'insurers' => $insurers,
            'filters' => [
                'search' => $search,
                'insurer_id' => $insurerId ? (string) $insurerId : '',
                'only_allergies' => $onlyAllergies,
            ],
            'can' => [
                'create' => Gate::allows('create', Patient::class),
                'view_clinical' => (bool) $request->user()?->canAccessClinicalData(),
            ],
        ]);
    }

    /**
     * Async search endpoint for Command Palette (Cmd+K), Agenda, Waitlist, and Billing patient pickers.
     */
    public function search(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Patient::class);

        $term = trim((string) $request->query('q', ''));
        $limit = min(50, max(5, (int) $request->query('limit', 20)));

        $results = Patient::query()
            ->search($term)
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->limit($limit)
            ->get(['id', 'first_name', 'last_name', 'document_id', 'phone', 'insurer_id', 'insurance_provider', 'allergies'])
            ->map(fn (Patient $p) => [
                'id' => $p->id,
                'name' => $p->full_name,
                'document_id' => $p->document_id,
                'phone' => $p->phone,
                'insurer_id' => $p->insurer_id,
                'insurance_provider' => $p->insurance_provider,
                'has_allergies' => $p->hasAllergies(),
            ]);

        return response()->json(['patients' => $results]);
    }

    public function store(StorePatientRequest $request): RedirectResponse
    {
        Gate::authorize('create', Patient::class);

        $data = $request->validated();

        if (! $request->user()?->canAccessClinicalData()) {
            unset($data['background_notes'], $data['chronic_conditions'], $data['habitual_medications']);
        } elseif (isset($data['background_notes'])) {
            $data['background_notes'] = RichTextSanitizer::sanitize($data['background_notes']);
        }

        if (! empty($data['insurer_id'])) {
            $insurerName = Insurer::query()->whereKey((int) $data['insurer_id'])->value('name');
            if (is_string($insurerName) && $insurerName !== '') {
                $data['insurance_provider'] = $insurerName;
            }
        }

        $patient = Patient::query()->create($data);

        return redirect()
            ->route('patients.show', $patient)
            ->with('success', 'Paciente registrado correctamente.');
    }

    public function quickStore(StorePatientRequest $request): JsonResponse
    {
        Gate::authorize('create', Patient::class);

        $data = $request->validated();
        unset($data['background_notes'], $data['chronic_conditions'], $data['habitual_medications']);

        if (! empty($data['insurer_id'])) {
            $insurerName = Insurer::query()->whereKey((int) $data['insurer_id'])->value('name');
            if (is_string($insurerName) && $insurerName !== '') {
                $data['insurance_provider'] = $insurerName;
            }
        }

        $patient = Patient::query()->create($data);

        return response()->json([
            'id' => $patient->id,
            'name' => $patient->full_name,
            'document_id' => $patient->document_id,
            'insurer_id' => $patient->insurer_id,
            'insurance_provider' => $patient->insurance_provider,
        ], 201);
    }

    public function show(Request $request, Patient $patient): Response
    {
        Gate::authorize('view', $patient);

        $user = $request->user();
        $canViewClinical = (bool) $user?->canAccessClinicalData();

        $documents = $patient->documents()
            ->visibleTo($user)
            ->with('uploader:id,name,role')
            ->latest()
            ->limit(100)
            ->get()
            ->map(fn (PatientDocument $document) => [
                'id' => $document->id,
                'title' => $document->title,
                'category' => $document->category->value,
                'category_label' => $document->category->label(),
                'is_clinical_sensitive' => $document->is_clinical_sensitive,
                'mime_type' => $document->mime_type,
                'file_size' => $document->file_size,
                'notes' => $document->notes,
                'uploader_name' => $document->uploader?->name ?? '—',
                'created_at' => $document->created_at?->toIso8601String(),
                'preview_url' => route('patients.documents.preview', [$patient, $document]),
                'download_url' => route('patients.documents.download', [$patient, $document]),
                'can_delete' => Gate::forUser($user)->allows('delete', $document),
                'can_toggle_sensitivity' => Gate::forUser($user)->allows('toggleSensitivity', $document),
            ]);

        $generatedDocuments = $canViewClinical
            ? $patient->generatedDocuments()
                ->with('generator:id,name')
                ->latest('emitted_at')
                ->latest('id')
                ->limit(100)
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
                ])
                ->all()
            : [];

        $consultationModels = $canViewClinical
            ? $patient->consultations()
                ->with(['doctor:id,name', 'prescription.items:id,prescription_id,medication'])
                ->latest('created_at')
                ->latest('id')
                ->limit(100)
                ->get()
            : collect();

        $consultations = $consultationModels
            ->map(fn (Consultation $c) => [
                'id' => $c->id,
                'doctor_name' => $c->doctor?->name ?? '—',
                'chief_complaint' => RichText::plainText($c->chief_complaint),
                'diagnosis' => RichText::plainText($c->diagnosis),
                'observations' => RichText::plainText($c->observations),
                'vital_signs' => $c->vital_signs,
                'cie10_codes' => $c->cie10_codes ?? [],
                'signed_at' => $c->signed_at?->toIso8601String(),
                'prescription_count' => $c->prescription?->items->count() ?? 0,
                'created_at' => $c->created_at?->toIso8601String(),
                'general_report_synced_at' => $c->general_report_synced_at?->toIso8601String(),
                'url' => route('consultations.show', $c),
                'report_pdf_url' => route('consultations.pdf', [$c, 'medical_report']),
            ])
            ->all();

        $vitalsHistory = $consultationModels
            ->filter(fn (Consultation $c) => is_array($c->vital_signs) && $c->vital_signs !== [])
            ->reverse()
            ->values()
            ->map(fn (Consultation $c) => [
                'consultation_id' => $c->id,
                'date' => $c->created_at?->format('d/m/y') ?? '',
                'iso_date' => $c->created_at?->toIso8601String(),
                'vital_signs' => $c->vital_signs,
            ])
            ->all();

        $patient->loadMissing('generalReportUpdatedBy:id,name');

        return Inertia::render('Patients/Show', [
            'patient' => [
                'id' => $patient->id,
                'first_name' => $patient->first_name,
                'last_name' => $patient->last_name,
                'full_name' => $patient->full_name,
                'document_id' => $patient->document_id,
                'birth_date' => $patient->birth_date?->format('Y-m-d'),
                'age' => $patient->age,
                'sex' => $patient->sex,
                'blood_type' => $patient->blood_type,
                'phone' => $patient->phone,
                'email' => $patient->email,
                'address' => $patient->address,
                'insurance_provider' => $patient->insurance_provider,
                'insurer_id' => $patient->insurer_id,
                'insurance_number' => $patient->insurance_number,
                'emergency_contact_name' => $patient->emergency_contact_name,
                'emergency_contact_phone' => $patient->emergency_contact_phone,
                'allergies' => $patient->allergies ?? [],
                'chronic_conditions' => $canViewClinical ? ($patient->chronic_conditions ?? []) : [],
                'habitual_medications' => $canViewClinical ? ($patient->habitual_medications ?? []) : [],
                'background_notes' => $canViewClinical ? $patient->background_notes : null,
                'general_report' => $canViewClinical && $patient->general_report !== null
                    ? RichTextSanitizer::toHtml($patient->general_report)
                    : null,
                'general_report_version' => $canViewClinical ? (int) $patient->general_report_version : 0,
                'general_report_updated_at' => $canViewClinical ? $patient->general_report_updated_at?->toIso8601String() : null,
                'general_report_updated_by_name' => $canViewClinical ? $patient->generalReportUpdatedBy?->name : null,
                'unsynced_consultations_count' => $canViewClinical
                    ? $patient->consultations()->whereNull('general_report_synced_at')->count()
                    : 0,
                'created_at' => $patient->created_at?->toIso8601String(),
                'updated_at' => $patient->updated_at?->toIso8601String(),
            ],
            'documents' => $documents,
            'consultations' => $consultations,
            'vitalsHistory' => $vitalsHistory,
            'generatedDocuments' => $generatedDocuments,
            'documentCategories' => DocumentCategory::options(),
            'insurers' => Insurer::query()
                ->active()
                ->orderBy('name')
                ->get(['id', 'name', 'code'])
                ->map(fn (Insurer $ins) => [
                    'id' => $ins->id,
                    'name' => $ins->name,
                    'code' => $ins->code,
                    'is_active' => true,
                ]),
            'can' => [
                'update' => Gate::forUser($user)->allows('update', $patient),
                'delete' => Gate::forUser($user)->allows('delete', $patient),
                'view_clinical' => $canViewClinical,
                'mark_sensitive' => (bool) $user?->isDoctor(),
            ],
        ]);
    }

    public function update(UpdatePatientRequest $request, Patient $patient): RedirectResponse
    {
        Gate::authorize('update', $patient);

        $data = $request->validated();

        if (! $request->user()?->canAccessClinicalData()) {
            unset($data['background_notes'], $data['chronic_conditions'], $data['habitual_medications']);
        } elseif (isset($data['background_notes'])) {
            $data['background_notes'] = RichTextSanitizer::sanitize($data['background_notes']);
        }

        if (! empty($data['insurer_id'])) {
            $insurerName = Insurer::query()->whereKey((int) $data['insurer_id'])->value('name');
            if (is_string($insurerName) && $insurerName !== '') {
                $data['insurance_provider'] = $insurerName;
            }
        }

        $patient->update($data);

        return back()->with('success', 'Datos del paciente actualizados.');
    }

    public function destroy(Patient $patient): RedirectResponse
    {
        Gate::authorize('delete', $patient);

        $patient->delete();

        return redirect()
            ->route('patients.index')
            ->with('success', 'Paciente eliminado del directorio.');
    }

    public function updateGeneralReport(
        Request $request,
        Patient $patient,
        PatientGeneralReportService $reportService,
    ): RedirectResponse {
        Gate::authorize('update', $patient);
        abort_unless($request->user()?->canAccessClinicalData(), 403);

        $validated = $request->validate([
            'general_report' => ['nullable', 'string', 'max:50000'],
            'general_report_version' => ['required', 'integer', 'min:0'],
        ]);

        $result = $reportService->updateManually(
            $patient,
            $validated['general_report'] ?? null,
            (int) $validated['general_report_version'],
            $request->user(),
        );

        if ($result['conflict']) {
            $latestPatient = $result['patient'];
            $updatedBy = $latestPatient->generalReportUpdatedBy?->name ?? 'otro usuario o una consulta finalizada';

            return back()->withErrors([
                'general_report_conflict' => "El informe fue modificado por {$updatedBy} mientras editabas. Revisa la versión más reciente para combinar o decidir qué conservar.",
            ]);
        }

        return back()->with('success', 'Informe médico general actualizado.');
    }

    public function syncGeneralReport(
        Request $request,
        Patient $patient,
        PatientGeneralReportService $reportService,
    ): RedirectResponse {
        Gate::authorize('view', $patient);
        abort_unless($request->user()?->canAccessClinicalData(), 403);

        $result = $reportService->syncPendingConsultations($patient, $request->user());

        if ($result['appended_count'] === 0) {
            return back()->with('success', 'El informe médico general ya está al día con todas las consultas.');
        }

        $count = $result['appended_count'];
        $label = $count === 1 ? '1 consulta pendiente' : "{$count} consultas pendientes";

        return back()->with('success', "Se agregó {$label} al informe sin borrar el contenido existente.");
    }

    public function appendConsultationToGeneralReport(
        Request $request,
        Patient $patient,
        Consultation $consultation,
        PatientGeneralReportService $reportService,
    ): RedirectResponse {
        Gate::authorize('update', $patient);
        abort_unless($request->user()?->canAccessClinicalData(), 403);
        abort_unless($consultation->patient_id === $patient->id, 404);

        $result = $reportService->reappendConsultation($patient, $consultation, $request->user());

        if (! $result['appended']) {
            return back()->with('error', 'La consulta seleccionada no tiene contenido clínico para agregar al informe.');
        }

        $date = ($consultation->created_at ?? now())->format('d/m/Y');

        return back()->with('success', "Se volvió a agregar la información de la consulta del {$date} al final del informe.");
    }

    public function generalReportPdf(
        Request $request,
        Patient $patient,
        PdfRendererInterface $pdfService,
    ): HttpResponse {
        Gate::authorize('view', $patient);
        abort_unless($request->user()?->canAccessClinicalData(), 403);

        $doctor = $request->user();
        $clinicNow = ClinicTime::now($doctor);
        $folio = 'INF-GEN-'.$patient->id.'-'.$clinicNow->format('YmdHis');

        $viewData = [
            'documentTitle' => 'Informe médico general',
            'documentFolio' => $folio,
            'issuedAtLabel' => 'Fecha de emisión',
            'issuedAt' => $clinicNow->format('d/m/Y'),
            'validUntil' => $clinicNow->copy()->addDays(30)->format('d/m/Y'),
            'doctor' => [
                'name' => $doctor->name,
                'email' => $doctor->email,
                'clinic_name' => $doctor->clinic_name,
                'clinic_address' => $doctor->clinic_address,
                'clinic_phone' => $doctor->clinic_phone,
                'clinic_rnc' => $doctor->clinic_rnc,
                'clinic_email' => $doctor->clinic_email,
                'specialty' => $doctor->specialty,
                'license_number' => $doctor->license_number,
                'logo_data_uri' => $doctor->logoDataUri(),
                'signature_data_uri' => $doctor->signatureDataUri(),
                'stamp_data_uri' => $doctor->stampDataUri(),
            ],
            'patient' => [
                'full_name' => $patient->full_name,
                'document_id' => $patient->document_id,
                'birth_date' => $patient->birth_date?->format('d/m/Y'),
                'age' => $patient->birth_date ? $patient->birth_date->age.' años' : null,
                'phone' => $patient->phone,
                'email' => $patient->email,
                'allergies' => $patient->allergies ?? [],
                'background_notes' => $patient->background_notes,
            ],
            'generalReport' => $patient->general_report,
        ];

        $pdfBytes = $pdfService->renderView('pdf.patient-general-report', $viewData);
        $filename = 'informe-general-'.Str::slug($patient->full_name).'.pdf';

        $storagePath = "generated-documents/{$patient->id}/".Str::uuid().'.pdf';
        Storage::disk(GeneratedDocumentRecorder::PRIVATE_DISK)->put($storagePath, $pdfBytes);
        GeneratedDocument::query()->create([
            'patient_id' => $patient->id,
            'consultation_id' => $patient->consultations()->latest('id')->value('id'),
            'generated_by' => $doctor->id,
            'type' => ClinicalPdfType::MedicalReport,
            'title' => 'Informe médico general — '.$clinicNow->format('d/m/Y'),
            'file_path' => $storagePath,
            'file_size' => strlen($pdfBytes),
            'metadata' => ['scope' => 'general', 'folio' => $folio],
            'emitted_at' => now(),
        ]);

        $disposition = $request->boolean('download') ? 'attachment' : 'inline';

        return response($pdfBytes, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "{$disposition}; filename=\"{$filename}\"",
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
