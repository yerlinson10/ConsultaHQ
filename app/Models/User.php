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
    'clinic_rnc',
    'clinic_email',
    'clinic_website',
    'specialty',
    'default_currency',
    'timezone',
    'signature_path',
    'stamp_path',
    'clinic_logo_path',
    'calendar_feed_token',
    'calendar_feed_created_at',
    'ical_privacy_mode',
    'consultation_schedule',
    'schedule_blocked_dates',
    'lab_studies_catalog',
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
     * Default list of common lab studies offered when ordering analytics.
     *
     * @var list<string>
     */
    public const array DEFAULT_LAB_STUDIES = [
        'Hemograma completo',
        'Glucemia en ayunas',
        'Hemoglobina glicosilada (HbA1c)',
        'Perfil lipídico',
        'Creatinina / Urea',
        'Transaminasas (TGO / TGP)',
        'Examen general de orina',
        'Coprológico',
        'TSH / T4 libre',
        'Vitamina D',
        'Proteína C reactiva (PCR)',
        'Radiografía / Ecografía',
    ];

    /**
     * Sensitive fields excluded from audit_logs snapshots.
     *
     * @var list<string>
     */
    protected array $auditExclude = [
        'calendar_feed_token',
        'two_factor_secret',
        'two_factor_recovery_codes',
    ];

    /**
     * Per-request memoized permission slugs to prevent repeated SQL queries.
     *
     * @var list<string>|null
     */
    private ?array $cachedPermissionSlugs = null;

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
            'ical_privacy_mode' => 'boolean',
            'calendar_feed_created_at' => 'datetime',
            'consultation_schedule' => 'array',
            'schedule_blocked_dates' => 'array',
            'lab_studies_catalog' => 'array',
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

    /**
     * Returns the doctor's customized list of lab studies, or the defaults when unset.
     *
     * @return list<string>
     */
    public function labStudiesCatalog(): array
    {
        if (is_array($this->lab_studies_catalog)) {
            return array_values($this->lab_studies_catalog);
        }

        return self::DEFAULT_LAB_STUDIES;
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

    public function logoDataUri(): ?string
    {
        return $this->fileToDataUri($this->clinic_logo_path);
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

        if ($this->cachedPermissionSlugs !== null) {
            return $this->cachedPermissionSlugs;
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
                return $this->cachedPermissionSlugs = $slugs;
            }
        }

        return $this->cachedPermissionSlugs = $this->role->defaultPermissions();
    }

    public function hasPermission(string $permission): bool
    {
        return in_array($permission, $this->permissionSlugs(), true);
    }

    /**
     * Default consultation schedule (Mon–Fri 08:00–18:00, Sat/Sun disabled).
     *
     * @return array{configured: bool, slot_minutes: int, days: array<string, array{enabled: bool, start: string, end: string, break_start: ?string, break_end: ?string}>, blocked_dates: list<array{date: string, reason: string}>}
     */
    public static function defaultConsultationSchedule(): array
    {
        return [
            'configured' => false,
            'slot_minutes' => 30,
            'days' => [
                '1' => ['enabled' => true, 'start' => '08:00', 'end' => '18:00', 'break_start' => null, 'break_end' => null],
                '2' => ['enabled' => true, 'start' => '08:00', 'end' => '18:00', 'break_start' => null, 'break_end' => null],
                '3' => ['enabled' => true, 'start' => '08:00', 'end' => '18:00', 'break_start' => null, 'break_end' => null],
                '4' => ['enabled' => true, 'start' => '08:00', 'end' => '18:00', 'break_start' => null, 'break_end' => null],
                '5' => ['enabled' => true, 'start' => '08:00', 'end' => '18:00', 'break_start' => null, 'break_end' => null],
                '6' => ['enabled' => false, 'start' => '08:00', 'end' => '13:00', 'break_start' => null, 'break_end' => null],
                '7' => ['enabled' => false, 'start' => '08:00', 'end' => '13:00', 'break_start' => null, 'break_end' => null],
            ],
            'blocked_dates' => [],
        ];
    }

    /**
     * Normalized consultation schedule for this doctor.
     *
     * @return array{configured: bool, slot_minutes: int, days: array<string, array{enabled: bool, start: string, end: string, break_start: ?string, break_end: ?string}>, blocked_dates: list<array{date: string, reason: string}>}
     */
    public function effectiveConsultationSchedule(): array
    {
        $defaults = self::defaultConsultationSchedule();
        $saved = $this->consultation_schedule;
        $blockedDates = is_array($this->schedule_blocked_dates)
            ? array_values(array_filter($this->schedule_blocked_dates, fn ($b) => is_array($b) && ! empty($b['date'])))
            : [];

        if (! is_array($saved) || ! isset($saved['days']) || ! is_array($saved['days'])) {
            $defaults['blocked_dates'] = $blockedDates;

            return $defaults;
        }

        $days = [];
        for ($d = 1; $d <= 7; $d++) {
            $key = (string) $d;
            $raw = $saved['days'][$key] ?? $defaults['days'][$key];
            $breakStart = isset($raw['break_start']) && is_string($raw['break_start']) && trim($raw['break_start']) !== ''
                ? trim($raw['break_start'])
                : null;
            $breakEnd = isset($raw['break_end']) && is_string($raw['break_end']) && trim($raw['break_end']) !== ''
                ? trim($raw['break_end'])
                : null;

            $days[$key] = [
                'enabled' => (bool) ($raw['enabled'] ?? false),
                'start' => (string) ($raw['start'] ?? '08:00'),
                'end' => (string) ($raw['end'] ?? '18:00'),
                'break_start' => ($breakStart && $breakEnd && $breakEnd > $breakStart) ? $breakStart : null,
                'break_end' => ($breakStart && $breakEnd && $breakEnd > $breakStart) ? $breakEnd : null,
            ];
        }

        return [
            'configured' => true,
            'slot_minutes' => (int) ($saved['slot_minutes'] ?? 30),
            'days' => $days,
            'blocked_dates' => $blockedDates,
        ];
    }

    /**
     * Returns an error message if [start, start + duration] falls outside the doctor's configured consultation schedule,
     * inside a break window, or on a blocked date; returns null when valid.
     */
    public function consultationScheduleViolation(CarbonInterface $start, int $durationMinutes): ?string
    {
        $dateString = $start->toDateString();
        $blockedDates = is_array($this->schedule_blocked_dates) ? $this->schedule_blocked_dates : [];
        foreach ($blockedDates as $blocked) {
            if (is_array($blocked) && ($blocked['date'] ?? null) === $dateString) {
                $reason = trim((string) ($blocked['reason'] ?? ''));

                return $reason !== ''
                    ? "Fecha bloqueada ({$reason}). Selecciona otro día."
                    : 'La fecha seleccionada está bloqueada en el horario de consulta.';
            }
        }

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
        $crossesMidnight = $start->copy()->addMinutes($durationMinutes)->toDateString() !== $dateString;

        if ($startTime < $dayConfig['start'] || $endTime > $dayConfig['end'] || $crossesMidnight) {
            return "El horario de consulta para este día es de {$dayConfig['start']} a {$dayConfig['end']}.";
        }

        if ($dayConfig['break_start'] && $dayConfig['break_end']) {
            if ($startTime < $dayConfig['break_end'] && $endTime > $dayConfig['break_start']) {
                return "El horario seleccionado coincide con el receso ({$dayConfig['break_start']} a {$dayConfig['break_end']}).";
            }
        }

        return null;
    }
}
