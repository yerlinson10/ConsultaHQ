<?php

namespace App\Models;

use App\Enums\UserRole;
use App\Traits\Auditable;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

#[Fillable(['name', 'email', 'password', 'role', 'role_id', 'is_active', 'license_number'])]
#[Hidden(['password', 'remember_token'])]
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
}
