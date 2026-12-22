<?php

namespace App\Models;

use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Support\ClinicTime;
use App\Traits\Auditable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

#[Fillable([
    'patient_id',
    'appointment_id',
    'consultation_id',
    'medical_service_id',
    'recorded_by',
    'receipt_number',
    'concept',
    'subtotal_cents',
    'discount_cents',
    'insurance_coverage_cents',
    'amount_cents',
    'amount_received_cents',
    'change_cents',
    'currency',
    'method',
    'reference',
    'insurance_provider',
    'insurer_id',
    'authorization_number',
    'ncf_number',
    'ars_claim_status',
    'ars_claimed_at',
    'ars_paid_at',
    'notes',
    'status',
    'paid_at',
    'voided_at',
    'voided_by',
    'void_reason',
])]
class Payment extends Model
{
    use Auditable;

    protected function casts(): array
    {
        return [
            'subtotal_cents' => 'integer',
            'discount_cents' => 'integer',
            'insurance_coverage_cents' => 'integer',
            'amount_cents' => 'integer',
            'amount_received_cents' => 'integer',
            'change_cents' => 'integer',
            'paid_at' => 'datetime',
            'voided_at' => 'datetime',
            'ars_claimed_at' => 'datetime',
            'ars_paid_at' => 'datetime',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function appointment(): BelongsTo
    {
        return $this->belongsTo(Appointment::class);
    }

    public function consultation(): BelongsTo
    {
        return $this->belongsTo(Consultation::class);
    }

    public function medicalService(): BelongsTo
    {
        return $this->belongsTo(MedicalService::class);
    }

    public function insurer(): BelongsTo
    {
        return $this->belongsTo(Insurer::class);
    }

    public function recordedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }

    public function voidedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'voided_by');
    }

    public function auditLogs(): MorphMany
    {
        return $this->morphMany(AuditLog::class, 'auditable');
    }

    public function methodLabel(): string
    {
        return PaymentMethod::tryFrom((string) $this->method)?->label() ?? ucfirst((string) $this->method);
    }

    public function statusLabel(): string
    {
        return PaymentStatus::tryFrom((string) $this->status)?->label() ?? ucfirst((string) $this->status);
    }

    public function arsClaimStatusLabel(): string
    {
        return match ($this->ars_claim_status) {
            'pending' => 'Pendiente',
            'submitted' => 'Enviada a ARS',
            'paid' => 'Pagada por ARS',
            'rejected' => 'Glosada / Rechazada',
            default => 'Sin reclamo',
        };
    }

    public static function generateReceiptNumber(): string
    {
        $year = ClinicTime::now()->format('Y');
        $prefix = "REC-{$year}-";

        $latest = self::query()
            ->where('receipt_number', 'like', "{$prefix}%")
            ->lockForUpdate()
            ->orderByDesc('id')
            ->value('receipt_number');

        $nextNumber = 1;
        if (is_string($latest) && preg_match('/(\d+)$/', $latest, $matches) === 1) {
            $nextNumber = ((int) $matches[1]) + 1;
        }

        return sprintf('%s%04d', $prefix, $nextNumber);
    }
}
