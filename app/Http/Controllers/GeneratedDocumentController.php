<?php

namespace App\Http\Controllers;

use App\Models\GeneratedDocument;
use App\Models\Patient;
use App\Support\GeneratedDocumentRecorder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class GeneratedDocumentController extends Controller
{
    public function preview(Patient $patient, GeneratedDocument $generatedDocument): StreamedResponse
    {
        abort_unless($generatedDocument->patient_id === $patient->id, 404);
        Gate::authorize('view', $generatedDocument);

        $disk = Storage::disk(GeneratedDocumentRecorder::PRIVATE_DISK);
        abort_unless($disk->exists($generatedDocument->file_path), 404);

        $filename = $this->safeFilename($generatedDocument);

        return $disk->response($generatedDocument->file_path, $filename, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "inline; filename=\"{$filename}\"",
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function download(Patient $patient, GeneratedDocument $generatedDocument): StreamedResponse
    {
        abort_unless($generatedDocument->patient_id === $patient->id, 404);
        Gate::authorize('view', $generatedDocument);

        $disk = Storage::disk(GeneratedDocumentRecorder::PRIVATE_DISK);
        abort_unless($disk->exists($generatedDocument->file_path), 404);

        return $disk->download($generatedDocument->file_path, $this->safeFilename($generatedDocument), [
            'Content-Type' => 'application/pdf',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function destroy(Patient $patient, GeneratedDocument $generatedDocument): RedirectResponse
    {
        abort_unless($generatedDocument->patient_id === $patient->id, 404);
        Gate::authorize('delete', $generatedDocument);

        $disk = Storage::disk(GeneratedDocumentRecorder::PRIVATE_DISK);
        if ($disk->exists($generatedDocument->file_path)) {
            $disk->delete($generatedDocument->file_path);
        }

        $generatedDocument->delete();

        return back()->with('success', 'Documento emitido eliminado del historial.');
    }

    private function safeFilename(GeneratedDocument $document): string
    {
        $slug = Str::slug($document->title) ?: $document->type->filePrefix().'-'.$document->id;

        return "{$slug}.pdf";
    }
}
