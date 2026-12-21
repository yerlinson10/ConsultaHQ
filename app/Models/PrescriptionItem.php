<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'prescription_id',
    'medication',
    'dosage',
    'frequency',
    'duration',
    'instructions',
])]
class PrescriptionItem extends Model
{
    public function prescription(): BelongsTo
    {
        return $this->belongsTo(Prescription::class);
    }
}
