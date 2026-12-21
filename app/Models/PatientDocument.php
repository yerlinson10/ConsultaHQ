<?php

namespace App\Models;

use App\Enums\DocumentCategory;
use App\Traits\Auditable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

#[Fillable([
    'patient_id',
    'uploaded_by',
    'title',
    'category',
    'is_clinical_sensitive',
    'file_path',
    'mime_type',
    'file_size',
    'notes',
])]
class PatientDocument extends Model
{
    use Auditable;

    protected function casts(): array
    {
        return [
            'category' => DocumentCategory::class,
            'is_clinical_sensitive' => 'boolean',
            'file_size' => 'integer',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    public function auditLogs(): MorphMany
    {
        return $this->morphMany(AuditLog::class, 'auditable');
    }

    public function scopeVisibleTo(Builder $query, User $user): Builder
    {
        if ($user->canAccessClinicalData()) {
            return $query;
        }

        return $query->where('is_clinical_sensitive', false);
    }
}
