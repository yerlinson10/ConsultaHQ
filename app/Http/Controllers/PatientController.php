<?php

namespace App\Http\Controllers;

use App\Enums\DocumentCategory;
use App\Http\Requests\StorePatientRequest;
use App\Http\Requests\UpdatePatientRequest;
use App\Models\GeneratedDocument;
use App\Models\Patient;
use App\Models\PatientDocument;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class PatientController extends Controller
{
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Patient::class);

        $search = trim((string) $request->query('search', ''));

        $patients = Patient::query()
            ->search($search)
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
                'phone' => $patient->phone,
                'email' => $patient->email,
                'insurance_provider' => $patient->insurance_provider,
                'has_allergies' => $patient->hasAllergies(),
                'allergies' => $patient->allergies ?? [],
            ]);

        return Inertia::render('Patients/Index', [
            'patients' => $patients,
            'filters' => [
                'search' => $search,
            ],
            'can' => [
                'create' => Gate::allows('create', Patient::class),
                'view_clinical' => (bool) $request->user()?->canAccessClinicalData(),
            ],
        ]);
    }

    public function store(StorePatientRequest $request): RedirectResponse
    {
        Gate::authorize('create', Patient::class);

        $data = $request->validated();

        if (! $request->user()?->canAccessClinicalData()) {
            unset($data['background_notes']);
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
        unset($data['background_notes']);

        $patient = Patient::query()->create($data);

        return response()->json([
            'id' => $patient->id,
            'name' => $patient->full_name,
            'document_id' => $patient->document_id,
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

        return Inertia::render('Patients/Show', [
            'patient' => [
                'id' => $patient->id,
                'first_name' => $patient->first_name,
                'last_name' => $patient->last_name,
                'full_name' => $patient->full_name,
                'document_id' => $patient->document_id,
                'birth_date' => $patient->birth_date?->format('Y-m-d'),
                'phone' => $patient->phone,
                'email' => $patient->email,
                'address' => $patient->address,
                'insurance_provider' => $patient->insurance_provider,
                'insurance_number' => $patient->insurance_number,
                'emergency_contact_name' => $patient->emergency_contact_name,
                'emergency_contact_phone' => $patient->emergency_contact_phone,
                'allergies' => $patient->allergies ?? [],
                'background_notes' => $canViewClinical ? $patient->background_notes : null,
                'created_at' => $patient->created_at?->toIso8601String(),
                'updated_at' => $patient->updated_at?->toIso8601String(),
            ],
            'documents' => $documents,
            'generatedDocuments' => $generatedDocuments,
            'documentCategories' => DocumentCategory::options(),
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
            unset($data['background_notes']);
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
}
