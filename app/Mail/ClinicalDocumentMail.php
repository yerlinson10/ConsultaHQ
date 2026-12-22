<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ClinicalDocumentMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly string $documentLabel,
        public readonly string $filename,
        public readonly string $pdfBytes,
        public readonly string $patientName,
        public readonly string $doctorName,
        public readonly string $clinicName,
        public readonly ?string $customMessage = null,
        public readonly ?string $clinicPhone = null,
        public readonly ?string $clinicAddress = null,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "{$this->documentLabel} — {$this->clinicName}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.clinical-document',
            text: 'emails.clinical-document-text',
        );
    }

    /**
     * @return list<Attachment>
     */
    public function attachments(): array
    {
        return [
            Attachment::fromData(fn () => $this->pdfBytes, $this->filename)
                ->withMime('application/pdf'),
        ];
    }
}
