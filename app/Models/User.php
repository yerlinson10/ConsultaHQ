<?php

namespace App\Models;

use App\Enums\UserRole;
use App\Traits\Auditable;
use Carbon\CarbonInterface;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\Storage;

#[Fillable([
    'name',
    'email',
    'phone',
    'password',
    'role',
    'role_id',
    'is_active',
    'appearance',
    'license_number',
    'clinic_name',
    'clinic_address',
    'clinic_phone',
    'specialty',
    'signature_path',
    'stamp_path',
    'calendar_feed_token',
    'calendar_feed_created_at',
    'consultation_schedule',
    'two_factor_secret',
    'two_factor_recovery_codes',
    'two_factor_confirmed_at',
])]
#[Hidden([
    'password',
    'remember_token',
    'calendar_feed_token',
    'two_factor_secret',
    'two_factor_recovery_codes',
])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use Auditable, HasFactory, Notifiable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'role' => UserRole::class,
            'is_active' => 'boolean',
            'calendar_feed_created_at' => 'datetime',
            'consultation_schedule' => 'array',
            'two_factor_secret' => 'encrypted',
            'two_factor_recovery_codes' => 'encrypted:array',
            'two_factor_confirmed_at' => 'datetime',
        ];
    }

    public function roleModel(): BelongsTo
    {
        return $this->belongsTo(Role::class, 'role_id');
    }

    public function appointments(): HasMany
    {
        return $this->hasMany(Appointment::class, 'doctor_id');
    }

    public function clinicalRecords(): HasMany
    {
        return $this->hasMany(ClinicalRecord::class, 'doctor_id');
    }

    public function medicalReports(): HasMany
    {
        return $this->hasMany(MedicalReport::class, 'doctor_id');
    }

    public function isDoctor(): bool
    {
        return $this->role === UserRole::Doctor && $this->is_active;
    }

    public function isSecretaria(): bool
    {
        return $this->role === UserRole::Secretaria && $this->is_active;
    }

    public function canAccessClinicalData(): bool
    {
        return $this->is_active && $this->role->canAccessClinicalData();
    }

    public function hasEnabledTwoFactorAuthentication(): bool
    {
        return ! empty($this->two_factor_secret) && $this->two_factor_confirmed_at !== null;
    }

    public function signatureDataUri(): ?string
    {
        return $this->fileToDataUri($this->signature_path);
    }

    public function stampDataUri(): ?string
    {
        return $this->fileToDataUri($this->stamp_path);
    }

    private function fileToDataUri(?string $path): ?string
    {
        if (! $path) {
            return null;
        }

        $disk = Storage::disk('local');
        if (! $disk->exists($path)) {
            return null;
        }

        $contents = $disk->get($path);
        $mime = $disk->mimeType($path) ?: 'image/png';

        return 'data:'.$mime.';base64,'.base64_encode($contents);
    }

    /**
     * @return list<string>
     */
    public function permissionSlugs(): array
    {
        if (! $this->is_active) {
            return [];
        }

        if ($this->role_id !== null) {
            $slugs = $this->roleModel()
                ->with('permissions:id,slug')
                ->first()
                ?->permissions
                ->pluck('slug')
                ->values()
                ->all();

            if (is_array($slugs) && $slugs !== []) {
                return $slugs;
            }
        }

        return $this->role->defaultPermissions();
    }

    public function hasPermission(string $permission): bool
    {
        return in_array($permission, $this->permissionSlugs(), true);
    }

    /**
     * Default consultation schedule (Mon–Fri 08:00–18:00, Sat/Sun disabled).
     *
     * @return array{configured: bool, slot_minutes: int, days: array<string, array{enabled: bool, start: string, end: string}>}
     */
    public static function defaultConsultationSchedule(): array
    {
        return [
            'configured' => false,
            'slot_minutes' => 30,
            'days' => [
                '1' => ['enabled' => true, 'start' => '08:00', 'end' => '18:00'],
                '2' => ['enabled' => true, 'start' => '08:00', 'end' => '18:00'],
                '3' => ['enabled' => true, 'start' => '08:00', 'end' => '18:00'],
                '4' => ['enabled' => true, 'start' => '08:00', 'end' => '18:00'],
                '5' => ['enabled' => true, 'start' => '08:00', 'end' => '18:00'],
                '6' => ['enabled' => false, 'start' => '08:00', 'end' => '13:00'],
                '7' => ['enabled' => false, 'start' => '08:00', 'end' => '13:00'],
            ],
        ];
    }

    /**
     * Normalized consultation schedule for this doctor.
     *
     * @return array{configured: bool, slot_minutes: int, days: array<string, array{enabled: bool, start: string, end: string}>}
     */
    public function effectiveConsultationSchedule(): array
    {
        $defaults = self::defaultConsultationSchedule();
        $saved = $this->consultation_schedule;

        if (! is_array($saved) || ! isset($saved['days']) || ! is_array($saved['days'])) {
            return $defaults;
        }

        $days = [];
        for ($d = 1; $d <= 7; $d++) {
            $key = (string) $d;
            $raw = $saved['days'][$key] ?? $defaults['days'][$key];
            $days[$key] = [
                'enabled' => (bool) ($raw['enabled'] ?? false),
                'start' => (string) ($raw['start'] ?? '08:00'),
                'end' => (string) ($raw['end'] ?? '18:00'),
            ];
        }

        return [
            'configured' => true,
            'slot_minutes' => (int) ($saved['slot_minutes'] ?? 30),
            'days' => $days,
        ];
    }

    /**
     * Returns an error message if [start, start + duration] falls outside the doctor's configured consultation schedule,
     * or null when valid (or when the doctor hasn't configured a custom schedule yet).
     */
    public function consultationScheduleViolation(CarbonInterface $start, int $durationMinutes): ?string
    {
        if (! is_array($this->consultation_schedule)) {
            return null;
        }

        $schedule = $this->effectiveConsultationSchedule();
        $dayKey = (string) $start->dayOfWeekIso;
        $dayConfig = $schedule['days'][$dayKey] ?? null;

        if (! $dayConfig || ! $dayConfig['enabled']) {
            return 'El día seleccionado no es un día de consulta configurado para este médico.';
        }

        $startTime = $start->format('H:i');
        $endTime = $start->copy()->addMinutes($durationMinutes)->format('H:i');
        $crossesMidnight = $start->copy()->addMinutes($durationMinutes)->toDateString() !== $start->toDateString();

        if ($startTime < $dayConfig['start'] || $endTime > $dayConfig['end'] || $crossesMidnight) {
            return "El horario de consulta para este día es de {$dayConfig['start']} a {$dayConfig['end']}.";
        }

        return null;
    }
}
