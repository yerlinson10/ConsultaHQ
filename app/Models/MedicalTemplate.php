<?php

namespace App\Models;

use App\Enums\MedicalTemplateType;
use App\Traits\Auditable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

#[Fillable(['doctor_id', 'type', 'name', 'content'])]
class MedicalTemplate extends Model
{
    use Auditable;

    protected function casts(): array
    {
        return [
            'type' => MedicalTemplateType::class,
            'content' => 'array',
        ];
    }

    public function doctor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'doctor_id');
    }

    public function auditLogs(): MorphMany
    {
        return $this->morphMany(AuditLog::class, 'auditable');
    }
}
