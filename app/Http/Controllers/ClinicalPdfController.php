<?php

namespace App\Http\Controllers;

use App\Contracts\PdfRendererInterface;
use App\Enums\ClinicalPdfType;
use App\Jobs\SendClinicalDocumentEmailJob;
use App\Models\Consultation;
use App\Support\ClinicalPdfPayloadBuilder;
use App\Support\GeneratedDocumentRecorder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class ClinicalPdfController extends Controller
{
    public function show(
        Request $request,
        Consultation $consultation,
        string $type,
        PdfRendererInterface $pdfService,
    ): Response {
        Gate::authorize('view', $consultation);

        $pdfType = ClinicalPdfType::tryFrom($type);
        abort_if($pdfType === null, 404);

        $allowedKeys = [
            'studies',
            'other_studies',
            'instructions',
            'rest_days',
            'start_date',
            'certificate_notes',
            'referred_to',
            'urgency',
            'referral_reason',
            'download',
        ];
        $query = $request->only($allowedKeys);
        $viewData = ClinicalPdfPayloadBuilder::build($consultation, $pdfType, $query);
        $filename = ClinicalPdfPayloadBuilder::filename($consultation, $pdfType);
        $pdfBytes = $pdfService->renderView($pdfType->viewName(), $viewData);

        GeneratedDocumentRecorder::record(
            consultation: $consultation,
            type: $pdfType,
            pdfBytes: $pdfBytes,
            generatedByUserId: $request->user()->id,
            metadata: array_merge($query, [
                'channel' => $request->boolean('download') ? 'download' : 'preview',
                'folio' => $viewData['documentFolio'] ?? null,
            ]),
        );

        $disposition = $request->boolean('download') ? 'attachment' : 'inline';

        return response($pdfBytes, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "{$disposition}; filename=\"{$filename}\"",
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function sendEmail(
        Request $request,
        Consultation $consultation,
        string $type,
    ): RedirectResponse {
        Gate::authorize('view', $consultation);

        $pdfType = ClinicalPdfType::tryFrom($type);
        abort_if($pdfType === null, 404);

        $validated = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'message' => ['nullable', 'string', 'max:1000'],
            'studies' => ['nullable', 'array'],
            'other_studies' => ['nullable', 'string', 'max:1000'],
            'instructions' => ['nullable', 'string', 'max:1000'],
            'rest_days' => ['nullable', 'integer', 'min:1', 'max:365'],
            'start_date' => ['nullable', 'date'],
            'certificate_notes' => ['nullable', 'string', 'max:1000'],
            'referred_to' => ['nullable', 'string', 'max:255'],
            'urgency' => ['nullable', 'in:normal,urgente'],
            'referral_reason' => ['nullable', 'string', 'max:1000'],
        ]);

        SendClinicalDocumentEmailJob::dispatch(
            consultationId: $consultation->id,
            documentType: $pdfType->value,
            recipientEmail: $validated['email'],
            payload: $validated,
            customMessage: $validated['message'] ?? null,
            requestedByUserId: $request->user()->id,
        );

        return back()->with(
            'success',
            "Envío de «{$pdfType->label()}» encolado para {$validated['email']}.",
        );
    }
}
