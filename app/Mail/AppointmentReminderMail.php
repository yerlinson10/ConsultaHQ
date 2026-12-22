<?php

namespace App\Mail;

use App\Models\Appointment;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class AppointmentReminderMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly Appointment $appointment,
        public readonly string $windowLabel,
        public readonly string $confirmUrl,
    ) {}

    public function envelope(): Envelope
    {
        $clinicName = $this->appointment->doctor?->clinic_name ?: config('app.name', 'ConsultaHQ');

        return new Envelope(
            subject: "Recordatorio de cita médica ({$this->windowLabel}) — {$clinicName}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.appointment-reminder',
        );
    }
}
