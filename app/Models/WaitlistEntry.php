<?php

namespace App\Models;

use App\Enums\WaitlistStatus;
use App\Traits\Auditable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

#[Fillable(['patient_id', 'preferred_date', 'notes', 'status'])]
class WaitlistEntry extends Model
{
    use Auditable;

    protected function casts(): array
    {
        return [
            'preferred_date' => 'date',
            'status' => WaitlistStatus::class,
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function auditLogs(): MorphMany
    {
        return $this->morphMany(AuditLog::class, 'auditable');
    }

    public function scopeWaiting(Builder $query): Builder
    {
        return $query->where('status', WaitlistStatus::Waiting->value);
    }
}
