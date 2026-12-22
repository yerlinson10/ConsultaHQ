<?php

namespace App\Http\Controllers;

use App\Http\Requests\StorePatientDocumentRequest;
use App\Models\Patient;
use App\Models\PatientDocument;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PatientDocumentController extends Controller
{
    private const PRIVATE_DISK = 'local';

    public function store(StorePatientDocumentRequest $request, Patient $patient): RedirectResponse
    {
        Gate::authorize('view', $patient);
        Gate::authorize('create', PatientDocument::class);

        $user = $request->user();
        $file = $request->file('file');
        $extension = strtolower($file->extension() ?: $file->guessExtension() ?: 'bin');
        $storagePath = "patient-documents/{$patient->id}/".Str::uuid().".{$extension}";

        Storage::disk(self::PRIVATE_DISK)->putFileAs(
            dirname($storagePath),
            $file,
            basename($storagePath),
        );

        $isSensitive = $user->isDoctor()
            ? $request->boolean('is_clinical_sensitive')
            : false;

        try {
            $patient->documents()->create([
                'uploaded_by' => $user->id,
                'title' => $request->string('title')->trim()->toString(),
                'category' => $request->string('category')->toString(),
                'is_clinical_sensitive' => $isSensitive,
                'file_path' => $storagePath,
                'mime_type' => $file->getMimeType() ?: 'application/octet-stream',
                'file_size' => $file->getSize() ?: 0,
                'notes' => $request->filled('notes')
                    ? $request->string('notes')->trim()->toString()
                    : null,
            ]);
        } catch (\Throwable $e) {
            Storage::disk(self::PRIVATE_DISK)->delete($storagePath);

            throw $e;
        }

        return back()->with('success', 'Documento subido correctamente.');
    }

    public function preview(Patient $patient, PatientDocument $document): StreamedResponse
    {
        abort_unless($document->patient_id === $patient->id, 404);
        Gate::authorize('view', $document);

        $disk = Storage::disk(self::PRIVATE_DISK);
        abort_unless($disk->exists($document->file_path), 404);

        $safeFilename = $this->safeDownloadName($document);

        return $disk->response(
            $document->file_path,
            $safeFilename,
            [
                'Content-Type' => $document->mime_type,
                'Content-Disposition' => 'inline; filename="'.$safeFilename.'"',
                'X-Content-Type-Options' => 'nosniff',
            ],
        );
    }

    public function download(Patient $patient, PatientDocument $document): StreamedResponse
    {
        abort_unless($document->patient_id === $patient->id, 404);
        Gate::authorize('download', $document);

        $disk = Storage::disk(self::PRIVATE_DISK);
        abort_unless($disk->exists($document->file_path), 404);

        return $disk->download(
            $document->file_path,
            $this->safeDownloadName($document),
            [
                'Content-Type' => $document->mime_type,
                'X-Content-Type-Options' => 'nosniff',
            ],
        );
    }

    public function toggleSensitivity(Request $request, Patient $patient, PatientDocument $document): RedirectResponse
    {
        abort_unless($document->patient_id === $patient->id, 404);
        Gate::authorize('toggleSensitivity', $document);

        $document->update([
            'is_clinical_sensitive' => ! $document->is_clinical_sensitive,
        ]);

        $message = $document->is_clinical_sensitive
            ? 'Documento marcado como clínico sensible (restringido al médico).'
            : 'Documento visible nuevamente para recepción.';

        return back()->with('success', $message);
    }

    public function destroy(Patient $patient, PatientDocument $document): RedirectResponse
    {
        abort_unless($document->patient_id === $patient->id, 404);
        Gate::authorize('delete', $document);

        $filePath = $document->file_path;
        $document->delete();

        $disk = Storage::disk(self::PRIVATE_DISK);
        if ($filePath && $disk->exists($filePath)) {
            $disk->delete($filePath);
        }

        return back()->with('success', 'Documento eliminado.');
    }

    private function safeDownloadName(PatientDocument $document): string
    {
        $base = Str::slug($document->title) ?: 'documento-'.$document->id;
        $ext = strtolower(pathinfo($document->file_path, PATHINFO_EXTENSION));

        return $ext !== '' ? "{$base}.{$ext}" : $base;
    }
}
