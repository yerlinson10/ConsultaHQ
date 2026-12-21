<?php

namespace App\Models;

use App\Enums\ClinicalPdfType;
use App\Traits\Auditable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

#[Fillable([
    'patient_id',
    'consultation_id',
    'generated_by',
    'type',
    'title',
    'file_path',
    'file_size',
    'metadata',
    'emitted_at',
])]
class GeneratedDocument extends Model
{
    use Auditable;

    protected function casts(): array
    {
        return [
            'type' => ClinicalPdfType::class,
            'file_size' => 'integer',
            'metadata' => 'array',
            'emitted_at' => 'datetime',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function consultation(): BelongsTo
    {
        return $this->belongsTo(Consultation::class);
    }

    public function generator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'generated_by');
    }

    public function auditLogs(): MorphMany
    {
        return $this->morphMany(AuditLog::class, 'auditable');
    }
}
