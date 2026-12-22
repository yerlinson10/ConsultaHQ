<?php

namespace App\Http\Controllers\Settings;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class StaffController extends Controller
{
    public function index(Request $request): Response
    {
        $members = User::query()
            ->orderByDesc('is_active')
            ->orderBy('role')
            ->orderBy('name')
            ->get()
            ->map(fn (User $member) => [
                'id' => $member->id,
                'name' => $member->name,
                'email' => $member->email,
                'phone' => $member->phone,
                'role' => $member->role->value,
                'role_label' => $member->role->label(),
                'specialty' => $member->specialty,
                'license_number' => $member->license_number,
                'is_active' => $member->is_active,
                'two_factor_enabled' => $member->hasEnabledTwoFactorAuthentication(),
                'is_current_user' => $member->id === $request->user()->id,
                'created_at' => $member->created_at?->toIso8601String(),
            ]);

        return Inertia::render('Settings/Team', [
            'members' => $members,
            'roleOptions' => [
                ['value' => UserRole::Doctor->value, 'label' => UserRole::Doctor->label()],
                ['value' => UserRole::Secretaria->value, 'label' => UserRole::Secretaria->label()],
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:30'],
            'role' => ['required', Rule::enum(UserRole::class)],
            'specialty' => ['nullable', 'string', 'max:120'],
            'license_number' => ['nullable', 'string', 'max:80'],
            'password' => ['required', 'string', Password::min(8)],
        ], [
            'name.required' => 'El nombre completo es obligatorio.',
            'email.required' => 'El correo electrónico es obligatorio.',
            'email.unique' => 'Ya existe un usuario registrado con ese correo.',
            'password.required' => 'Define una contraseña inicial para el usuario.',
            'password.min' => 'La contraseña debe tener al menos 8 caracteres.',
        ]);

        $roleEnum = UserRole::from($validated['role']);
        $roleId = Role::query()->where('slug', $roleEnum->value)->value('id');
        $owner = $request->user();

        User::query()->create([
            'name' => trim($validated['name']),
            'email' => Str::lower(trim($validated['email'])),
            'phone' => isset($validated['phone']) && trim($validated['phone']) !== '' ? trim($validated['phone']) : null,
            'role' => $roleEnum,
            'role_id' => $roleId,
            'specialty' => $roleEnum === UserRole::Doctor ? ($validated['specialty'] ?? null) : null,
            'license_number' => $roleEnum === UserRole::Doctor ? ($validated['license_number'] ?? null) : null,
            'clinic_name' => $owner->clinic_name,
            'clinic_address' => $owner->clinic_address,
            'clinic_phone' => $owner->clinic_phone,
            'default_currency' => $owner->default_currency ?: 'DOP',
            'timezone' => $owner->timezone ?: 'America/Santo_Domingo',
            'password' => $validated['password'],
            'is_active' => true,
        ]);

        return back()->with('success', 'Miembro del equipo creado correctamente.');
    }

    public function update(Request $request, User $member): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:255', Rule::unique('users', 'email')->ignore($member->id)],
            'phone' => ['nullable', 'string', 'max:30'],
            'role' => ['required', Rule::enum(UserRole::class)],
            'specialty' => ['nullable', 'string', 'max:120'],
            'license_number' => ['nullable', 'string', 'max:80'],
            'password' => ['nullable', 'string', Password::min(8)],
        ]);

        if ($member->id === $request->user()->id && $validated['role'] !== $member->role->value) {
            return back()->with('error', 'No puedes cambiar tu propio rol activo.');
        }

        $roleEnum = UserRole::from($validated['role']);
        $roleId = Role::query()->where('slug', $roleEnum->value)->value('id');

        $updates = [
            'name' => trim($validated['name']),
            'email' => Str::lower(trim($validated['email'])),
            'phone' => isset($validated['phone']) && trim($validated['phone']) !== '' ? trim($validated['phone']) : null,
            'role' => $roleEnum,
            'role_id' => $roleId ?? $member->role_id,
            'specialty' => $roleEnum === UserRole::Doctor ? ($validated['specialty'] ?? null) : null,
            'license_number' => $roleEnum === UserRole::Doctor ? ($validated['license_number'] ?? null) : null,
        ];

        if (! empty($validated['password'])) {
            $updates['password'] = $validated['password'];
            $updates['remember_token'] = Str::random(60);
        }

        $member->update($updates);

        return back()->with('success', 'Datos del miembro actualizados.');
    }

    public function toggleActive(Request $request, User $member): RedirectResponse
    {
        if ($member->id === $request->user()->id) {
            return back()->with('error', 'No puedes desactivar tu propia cuenta.');
        }

        $member->update([
            'is_active' => ! $member->is_active,
            'remember_token' => Str::random(60),
        ]);

        $label = $member->is_active ? 'activada' : 'desactivada';

        return back()->with('success', "Cuenta de {$member->name} {$label} correctamente.");
    }
}
