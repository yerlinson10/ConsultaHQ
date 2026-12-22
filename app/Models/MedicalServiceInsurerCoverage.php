<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'medical_service_id',
    'insurer_id',
    'coverage_cents',
])]
class MedicalServiceInsurerCoverage extends Model
{
    protected function casts(): array
    {
        return [
            'coverage_cents' => 'integer',
        ];
    }

    public function medicalService(): BelongsTo
    {
        return $this->belongsTo(MedicalService::class);
    }

    public function insurer(): BelongsTo
    {
        return $this->belongsTo(Insurer::class);
    }
}
