<?php

namespace App\Console\Commands;

use App\Enums\AppointmentStatus;
use App\Models\Appointment;
use App\Support\ClinicTime;
use Illuminate\Console\Command;

class CloseStaleWaitingRoom extends Command
{
    protected $signature = 'appointments:close-stale-waiting';

    protected $description = 'Marca como no asistida las citas dejadas en sala de espera de días anteriores.';

    public function handle(): int
    {
        $today = ClinicTime::todayString();

        $updated = Appointment::query()
            ->where('status', AppointmentStatus::WaitingRoom->value)
            ->whereDate('scheduled_at', '<', $today)
            ->update(['status' => AppointmentStatus::NoShow->value]);

        $this->info("Citas antiguas en sala de espera cerradas: {$updated}");

        return self::SUCCESS;
    }
}
