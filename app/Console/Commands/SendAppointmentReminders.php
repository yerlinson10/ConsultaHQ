<?php

namespace App\Console\Commands;

use App\Enums\AppointmentStatus;
use App\Mail\AppointmentReminderMail;
use App\Models\Appointment;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class SendAppointmentReminders extends Command
{
    protected $signature = 'appointments:send-reminders';

    protected $description = 'Envía recordatorios automáticos por correo 24h y 2h antes de cada cita médica.';

    public function handle(): int
    {
        $sent = 0;

        $sent += $this->dispatchWindow(
            from: now()->addHours(23),
            to: now()->addHours(25),
            column: 'reminder_24h_sent_at',
            windowLabel: 'en 24 horas',
        );

        $sent += $this->dispatchWindow(
            from: now()->addMinutes(90),
            to: now()->addMinutes(150),
            column: 'reminder_2h_sent_at',
            windowLabel: 'en 2 horas',
        );

        $this->info("Recordatorios enviados: {$sent}");

        return self::SUCCESS;
    }

    private function dispatchWindow(\DateTimeInterface $from, \DateTimeInterface $to, string $column, string $windowLabel): int
    {
        $appointments = Appointment::query()
            ->with(['patient', 'doctor'])
            ->whereIn('status', [AppointmentStatus::Scheduled->value, AppointmentStatus::Confirmed->value])
            ->whereBetween('scheduled_at', [$from, $to])
            ->whereNull($column)
            ->get();

        $count = 0;
        foreach ($appointments as $appointment) {
            $email = $appointment->patient?->email;
            if (! $email) {
                continue;
            }

            if (! $appointment->confirmation_token) {
                $appointment->update(['confirmation_token' => Str::random(40)]);
            }

            $confirmUrl = route('appointments.confirm', ['token' => $appointment->confirmation_token]);

            Mail::to($email)->queue(new AppointmentReminderMail($appointment, $windowLabel, $confirmUrl));

            $appointment->update([$column => now()]);
            $count++;
        }

        return $count;
    }
}
