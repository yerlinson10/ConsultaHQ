<?php

namespace App\Services;

use App\Enums\AppointmentStatus;
use App\Models\Appointment;
use App\Models\User;
use App\Support\ClinicTime;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;

class IcalFeedService
{
    /**
     * Build a full RFC 5545 iCalendar feed for the given user.
     *
     * @param  Collection<int, Appointment>  $appointments
     */
    public function buildFeed(
        Collection $appointments,
        string $calendarName,
        ?string $timezone = null,
        bool $privacyMode = false,
    ): string {
        $tz = $timezone ?: ClinicTime::DEFAULT_TIMEZONE;
        $lines = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//ConsultaHQ//Agenda Medica//ES',
            'CALSCALE:GREGORIAN',
            'METHOD:PUBLISH',
            'X-WR-CALNAME:'.$this->escapeText($calendarName),
            'X-WR-TIMEZONE:'.$tz,
            'REFRESH-INTERVAL;VALUE=DURATION:PT15M',
            'X-PUBLISHED-TTL:PT15M',
        ];

        foreach ($appointments as $appointment) {
            $lines = array_merge($lines, $this->buildEventLines($appointment, $privacyMode));
        }

        $lines[] = 'END:VCALENDAR';

        return implode("\r\n", array_map(fn (string $line) => $this->foldLine($line), $lines))."\r\n";
    }

    public function buildSingleEvent(Appointment $appointment): string
    {
        $appointment->loadMissing(['patient:id,first_name,last_name', 'doctor:id,name,clinic_name,clinic_address,timezone']);

        $calendarName = $appointment->doctor?->clinic_name ?: config('app.name', 'ConsultaHQ');

        return $this->buildFeed(
            collect([$appointment]),
            $calendarName,
            ClinicTime::timezone($appointment->doctor),
        );
    }

    /**
     * Query appointments visible to a user for their subscription feed.
     *
     * @return Collection<int, Appointment>
     */
    public function appointmentsForUser(User $user, bool $allDoctors = false): Collection
    {
        $query = Appointment::query()
            ->with([
                'patient:id,first_name,last_name',
                'doctor:id,name,clinic_name,clinic_address',
            ])
            ->whereBetween('scheduled_at', [now()->subMonths(2), now()->addMonths(6)])
            ->orderBy('scheduled_at');

        if ($user->isDoctor() && ! $allDoctors) {
            $query->where('doctor_id', $user->id);
        }

        return $query->get();
    }

    /**
     * @return list<string>
     */
    private function buildEventLines(Appointment $appointment, bool $privacyMode = false): array
    {
        $start = $appointment->scheduled_at->copy()->utc();
        $end = $appointment->endsAt()->copy()->utc();
        $updated = ($appointment->updated_at ?? $appointment->created_at ?? now())->copy()->utc();
        $host = parse_url((string) config('app.url', 'http://localhost'), PHP_URL_HOST) ?: 'consultahq.local';

        $doctorName = $appointment->doctor?->name ?? 'Médico';

        if ($privacyMode) {
            $summary = 'Cita médica reservada #'.$appointment->id;
            $descriptionParts = [
                'Médico: '.$doctorName,
                'Estado: '.$appointment->status->label(),
                'Duración: '.($appointment->duration_minutes ?: 30).' min',
            ];
        } else {
            $patientName = $appointment->patient?->full_name ?? 'Paciente';
            $reason = $appointment->reason ? ' — '.$appointment->reason : '';
            $summary = 'Cita: '.$patientName.$reason;

            $descriptionParts = [
                'Paciente: '.$patientName,
                'Médico: '.$doctorName,
                'Estado: '.$appointment->status->label(),
                'Duración: '.($appointment->duration_minutes ?: 30).' min',
            ];

            if ($appointment->reason) {
                $descriptionParts[] = 'Motivo: '.$appointment->reason;
            }

            if ($appointment->notes) {
                $descriptionParts[] = 'Notas: '.$appointment->notes;
            }
        }

        $icalStatus = match ($appointment->status) {
            AppointmentStatus::Cancelled => 'CANCELLED',
            AppointmentStatus::Scheduled => 'TENTATIVE',
            default => 'CONFIRMED',
        };

        $lines = [
            'BEGIN:VEVENT',
            'UID:appointment-'.$appointment->id.'@'.$host,
            'DTSTAMP:'.$this->formatUtc($updated),
            'LAST-MODIFIED:'.$this->formatUtc($updated),
            'DTSTART:'.$this->formatUtc($start),
            'DTEND:'.$this->formatUtc($end),
            'SUMMARY:'.$this->escapeText($summary),
            'DESCRIPTION:'.$this->escapeText(implode("\n", $descriptionParts)),
            'STATUS:'.$icalStatus,
            'CATEGORIES:ConsultaHQ,Cita Médica',
        ];

        $location = $appointment->doctor?->clinic_address ?: $appointment->doctor?->clinic_name;
        if ($location) {
            $lines[] = 'LOCATION:'.$this->escapeText($location);
        }

        $lines[] = 'END:VEVENT';

        return $lines;
    }

    private function formatUtc(CarbonInterface $date): string
    {
        return $date->copy()->utc()->format('Ymd\THis\Z');
    }

    private function escapeText(string $value): string
    {
        $normalized = str_replace(["\r\n", "\r"], "\n", $value);

        return str_replace(
            ['\\', ';', ',', "\n"],
            ['\\\\', '\\;', '\\,', '\\n'],
            $normalized,
        );
    }

    /**
     * Fold lines to max 75 octets per RFC 5545 Section 3.1.
     */
    private function foldLine(string $line): string
    {
        if (strlen($line) <= 75) {
            return $line;
        }

        $result = '';
        $chunk = '';
        $length = mb_strlen($line, 'UTF-8');

        for ($i = 0; $i < $length; $i++) {
            $char = mb_substr($line, $i, 1, 'UTF-8');
            $limit = $result === '' ? 75 : 74;

            if (strlen($chunk.$char) > $limit) {
                $result .= ($result === '' ? '' : "\r\n ").$chunk;
                $chunk = $char;
            } else {
                $chunk .= $char;
            }
        }

        if ($chunk !== '') {
            $result .= ($result === '' ? '' : "\r\n ").$chunk;
        }

        return $result;
    }
}
