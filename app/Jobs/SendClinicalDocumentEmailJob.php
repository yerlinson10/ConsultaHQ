<?php

namespace App\Jobs;

use App\Contracts\PdfRendererInterface;
use App\Enums\ClinicalPdfType;
use App\Mail\ClinicalDocumentMail;
use App\Models\Consultation;
use App\Support\ClinicalPdfPayloadBuilder;
use App\Support\GeneratedDocumentRecorder;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class SendClinicalDocumentEmailJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /**
     * Progressive retry backoff (seconds) so offline SMTP failures recover cleanly.
     *
     * @var list<int>
     */
    public array $backoff = [30, 120, 300];

    public int $timeout = 60;

    /**
     * @param  array<string, mixed>  $payload
     */
    public function __construct(
        public readonly int $consultationId,
        public readonly string $documentType,
        public readonly string $recipientEmail,
        public readonly array $payload = [],
        public readonly ?string $customMessage = null,
        public readonly ?int $requestedByUserId = null,
    ) {}

    public function handle(PdfRendererInterface $pdfService): void
    {
        $consultation = Consultation::query()
            ->with(['patient', 'doctor', 'prescription.items'])
            ->findOrFail($this->consultationId);

        $pdfType = ClinicalPdfType::from($this->documentType);
        $viewData = ClinicalPdfPayloadBuilder::build($consultation, $pdfType, $this->payload);
        $filename = ClinicalPdfPayloadBuilder::filename($consultation, $pdfType);

        $pdfBytes = $pdfService->renderView($pdfType->viewName(), $viewData);

        GeneratedDocumentRecorder::record(
            consultation: $consultation,
            type: $pdfType,
            pdfBytes: $pdfBytes,
            generatedByUserId: $this->requestedByUserId ?? $consultation->doctor_id,
            metadata: array_merge($this->payload, [
                'channel' => 'email',
                'recipient_email' => $this->recipientEmail,
                'folio' => $viewData['documentFolio'] ?? null,
            ]),
        );

        Mail::to($this->recipientEmail)->send(new ClinicalDocumentMail(
            documentLabel: $pdfType->label(),
            filename: $filename,
            pdfBytes: $pdfBytes,
            patientName: $viewData['patient']['full_name'],
            doctorName: $viewData['doctor']['name'],
            clinicName: $viewData['doctor']['clinic_name'] ?: config('app.name', 'ConsultaHQ'),
            customMessage: $this->customMessage,
            clinicPhone: $viewData['doctor']['clinic_phone'] ?? null,
            clinicAddress: $viewData['doctor']['clinic_address'] ?? null,
        ));
    }

    public function failed(\Throwable $exception): void
    {
        Log::warning('No se pudo enviar el documento clínico por correo electrónico.', [
            'consultation_id' => $this->consultationId,
            'document_type' => $this->documentType,
            'recipient_email' => $this->recipientEmail,
            'error' => $exception->getMessage(),
        ]);
    }
}
