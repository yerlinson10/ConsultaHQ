<?php

namespace App\Models;

use App\Traits\Auditable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\MorphMany;

#[Fillable([
    'appointment_id',
    'patient_id',
    'doctor_id',
    'chief_complaint',
    'symptoms',
    'vital_signs',
    'diagnosis',
    'cie10_codes',
    'observations',
    'medical_service_id',
    'fee_cents',
    'discount_cents',
    'insurance_coverage_cents',
    'insurer_id',
    'currency',
    'general_report_synced_at',
    'signed_at',
    'signed_by',
    'addenda',
])]
class Consultation extends Model
{
    use Auditable;

    private ?int $cachedPaidCents = null;

    protected function casts(): array
    {
        return [
            'vital_signs' => 'array',
            'cie10_codes' => 'array',
            'addenda' => 'array',
            'fee_cents' => 'integer',
            'discount_cents' => 'integer',
            'insurance_coverage_cents' => 'integer',
            'general_report_synced_at' => 'datetime',
            'signed_at' => 'datetime',
        ];
    }

    public function appointment(): BelongsTo
    {
        return $this->belongsTo(Appointment::class);
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function doctor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'doctor_id');
    }

    public function signedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'signed_by');
    }

    public function isSigned(): bool
    {
        return $this->signed_at !== null;
    }

    public function prescription(): HasOne
    {
        return $this->hasOne(Prescription::class);
    }

    public function generatedDocuments(): HasMany
    {
        return $this->hasMany(GeneratedDocument::class);
    }

    public function medicalService(): BelongsTo
    {
        return $this->belongsTo(MedicalService::class);
    }

    public function insurer(): BelongsTo
    {
        return $this->belongsTo(Insurer::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function patientDueCents(): int
    {
        if ($this->fee_cents === null) {
            return 0;
        }

        return max(0, $this->fee_cents - (int) $this->discount_cents - (int) $this->insurance_coverage_cents);
    }

    public function paidCents(bool $fresh = false): int
    {
        if (! $fresh && $this->cachedPaidCents !== null) {
            return $this->cachedPaidCents;
        }

        $currency = $this->currency ?: null;

        $direct = $this->relationLoaded('payments')
            ? (int) $this->payments
                ->where('status', 'paid')
                ->when($currency !== null, fn ($c) => $c->filter(fn ($p) => ! $p->currency || $p->currency === $currency))
                ->sum('amount_cents')
            : (int) $this->payments()
                ->where('status', 'paid')
                ->when($currency !== null, fn ($q) => $q->where('currency', $currency))
                ->sum('amount_cents');

        if ($this->appointment_id !== null) {
            $appointmentPaid = (int) Payment::query()
                ->where('appointment_id', $this->appointment_id)
                ->whereNull('consultation_id')
                ->where('status', 'paid')
                ->when($currency !== null, fn ($q) => $q->where('currency', $currency))
                ->sum('amount_cents');

            return $this->cachedPaidCents = $direct + $appointmentPaid;
        }

        return $this->cachedPaidCents = $direct;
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

    public function auditLogs(): MorphMany
    {
        return $this->morphMany(AuditLog::class, 'auditable');
    }
}
