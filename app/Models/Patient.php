<?php

namespace App\Models;

use App\Traits\Auditable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\DB;

#[Fillable([
    'first_name',
    'last_name',
    'document_id',
    'birth_date',
    'sex',
    'blood_type',
    'phone',
    'email',
    'address',
    'insurance_provider',
    'insurer_id',
    'insurance_number',
    'emergency_contact_name',
    'emergency_contact_phone',
    'allergies',
    'chronic_conditions',
    'habitual_medications',
    'background_notes',
    'general_report',
    'general_report_version',
    'general_report_updated_at',
    'general_report_updated_by',
])]
class Patient extends Model
{
    use Auditable, SoftDeletes;

    protected function casts(): array
    {
        return [
            'birth_date' => 'date',
            'allergies' => 'array',
            'chronic_conditions' => 'array',
            'habitual_medications' => 'array',
            'general_report_version' => 'integer',
            'general_report_updated_at' => 'datetime',
        ];
    }

    public function generalReportUpdatedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'general_report_updated_by');
    }

    public function insurer(): BelongsTo
    {
        return $this->belongsTo(Insurer::class);
    }

    public function appointments(): HasMany
    {
        return $this->hasMany(Appointment::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function clinicalRecords(): HasMany
    {
        return $this->hasMany(ClinicalRecord::class);
    }

    public function consultations(): HasMany
    {
        return $this->hasMany(Consultation::class);
    }

    public function prescriptions(): HasMany
    {
        return $this->hasMany(Prescription::class);
    }

    public function medicalReports(): HasMany
    {
        return $this->hasMany(MedicalReport::class);
    }

    public function documents(): HasMany
    {
        return $this->hasMany(PatientDocument::class);
    }

    public function generatedDocuments(): HasMany
    {
        return $this->hasMany(GeneratedDocument::class);
    }

    public function waitlistEntries(): HasMany
    {
        return $this->hasMany(WaitlistEntry::class);
    }

    public function auditLogs(): MorphMany
    {
        return $this->morphMany(AuditLog::class, 'auditable');
    }

    public function scopeSearch(Builder $query, ?string $term): Builder
    {
        $term = trim((string) $term);

        if ($term === '') {
            return $query;
        }

        $operator = DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';
        $pattern = "%{$term}%";

        return $query->where(function (Builder $subQuery) use ($operator, $pattern): void {
            $subQuery
                ->where('first_name', $operator, $pattern)
                ->orWhere('last_name', $operator, $pattern)
                ->orWhereRaw("(first_name || ' ' || last_name) {$operator} ?", [$pattern])
                ->orWhere('document_id', $operator, $pattern)
                ->orWhere('phone', $operator, $pattern);
        });
    }

    public function hasAllergies(): bool
    {
        return is_array($this->allergies) && count(array_filter($this->allergies)) > 0;
    }

    public function getFullNameAttribute(): string
    {
        return trim("{$this->first_name} {$this->last_name}");
    }

    public function getAgeAttribute(): ?int
    {
        return $this->birth_date?->age;
    }
}
