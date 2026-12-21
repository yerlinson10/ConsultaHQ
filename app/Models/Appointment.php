<?php

namespace App\Models;

use App\Enums\AppointmentStatus;
use App\Traits\Auditable;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\MorphMany;

#[Fillable([
    'patient_id',
    'doctor_id',
    'scheduled_at',
    'duration_minutes',
    'status',
    'waiting_room_arrived_at',
    'consultation_started_at',
    'reason',
    'notes',
    'created_by',
])]
class Appointment extends Model
{
    use Auditable;

    protected function casts(): array
    {
        return [
            'scheduled_at' => 'datetime',
            'duration_minutes' => 'integer',
            'status' => AppointmentStatus::class,
            'waiting_room_arrived_at' => 'datetime',
            'consultation_started_at' => 'datetime',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function doctor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'doctor_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function clinicalRecords(): HasMany
    {
        return $this->hasMany(ClinicalRecord::class);
    }

    public function consultation(): HasOne
    {
        return $this->hasOne(Consultation::class);
    }

    public function auditLogs(): MorphMany
    {
        return $this->morphMany(AuditLog::class, 'auditable');
    }

    public function endsAt(): CarbonInterface
    {
        return $this->scheduled_at->copy()->addMinutes($this->duration_minutes ?: 30);
    }

    /**
     * Checks whether the given doctor already has a blocking appointment overlapping [start, start + duration).
     */
    public static function hasDoctorOverlap(
        int $doctorId,
        CarbonInterface $start,
        int $durationMinutes,
        ?int $ignoreAppointmentId = null,
    ): bool {
        $end = $start->copy()->addMinutes($durationMinutes);

        $candidates = self::query()
            ->where('doctor_id', $doctorId)
            ->whereIn('status', AppointmentStatus::blockingValues())
            ->when($ignoreAppointmentId !== null, fn ($q) => $q->whereKeyNot($ignoreAppointmentId))
            ->where('scheduled_at', '<', $end)
            ->where('scheduled_at', '>=', $start->copy()->subDay())
            ->get(['id', 'scheduled_at', 'duration_minutes']);

        foreach ($candidates as $existing) {
            if ($existing->scheduled_at->lt($end) && $existing->endsAt()->gt($start)) {
                return true;
            }
        }

        return false;
    }
}
