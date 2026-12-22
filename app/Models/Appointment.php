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
    'medical_service_id',
    'fee_cents',
    'discount_cents',
    'insurance_coverage_cents',
    'insurer_id',
    'currency',
    'notes',
    'confirmation_token',
    'confirmed_at',
    'reminder_24h_sent_at',
    'reminder_2h_sent_at',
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
            'confirmed_at' => 'datetime',
            'reminder_24h_sent_at' => 'datetime',
            'reminder_2h_sent_at' => 'datetime',
            'fee_cents' => 'integer',
            'discount_cents' => 'integer',
            'insurance_coverage_cents' => 'integer',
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

    public function medicalService(): BelongsTo
    {
        return $this->belongsTo(MedicalService::class);
    }

    public function insurer(): BelongsTo
    {
        return $this->belongsTo(Insurer::class);
    }

    public function patientDueCents(): int
    {
        if ($this->fee_cents === null) {
            return 0;
        }

        return max(0, $this->fee_cents - (int) $this->discount_cents - (int) $this->insurance_coverage_cents);
    }

    public function paidCents(): int
    {
        $currency = $this->currency ?: null;

        if ($this->relationLoaded('payments')) {
            return (int) $this->payments
                ->where('status', 'paid')
                ->when($currency !== null, fn ($c) => $c->filter(fn ($p) => ! $p->currency || $p->currency === $currency))
                ->sum('amount_cents');
        }

        return (int) $this->payments()
            ->where('status', 'paid')
            ->when($currency !== null, fn ($q) => $q->where('currency', $currency))
            ->sum('amount_cents');
    }

    public function balanceCents(): int
    {
        return max(0, $this->patientDueCents() - $this->paidCents());
    }

    public function paymentStatus(): string
    {
        if ($this->fee_cents === null) {
            return $this->paidCents() > 0 ? 'paid' : 'unbilled';
        }

        $due = $this->patientDueCents();
        $paid = $this->paidCents();

        if ($due === 0 || $paid >= $due) {
            return 'paid';
        }

        return $paid > 0 ? 'partial' : 'pending';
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
