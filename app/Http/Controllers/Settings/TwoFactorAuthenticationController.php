<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Services\TwoFactorAuthenticationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class TwoFactorAuthenticationController extends Controller
{
    public function __construct(
        private TwoFactorAuthenticationService $twoFactor,
    ) {}

    public function show(Request $request): Response
    {
        $user = $request->user();
        $hasSecret = ! empty($user->two_factor_secret);
        $confirmed = $user->hasEnabledTwoFactorAuthentication();
        $pendingConfirmation = $hasSecret && ! $confirmed;

        $revealedUntil = (int) $request->session()->get('two_factor.recovery_codes_revealed_until', 0);
        $canViewRecoveryCodes = $confirmed && now()->timestamp <= $revealedUntil;

        return Inertia::render('Settings/TwoFactor', [
            'twoFactor' => [
                'enabled' => $confirmed,
                'pending_confirmation' => $pendingConfirmation,
                'confirmed_at' => $user->two_factor_confirmed_at?->toIso8601String(),
                'qr_code_svg' => $pendingConfirmation
                    ? $this->twoFactor->qrCodeSvg($user, (string) $user->two_factor_secret)
                    : null,
                'manual_secret' => $pendingConfirmation
                    ? (string) $user->two_factor_secret
                    : null,
                'recovery_codes_count' => $confirmed && is_array($user->two_factor_recovery_codes)
                    ? count($user->two_factor_recovery_codes)
                    : 0,
                'recovery_codes_revealed' => $canViewRecoveryCodes,
                'recovery_codes' => $canViewRecoveryCodes
                    ? ($user->two_factor_recovery_codes ?? [])
                    : [],
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $request->validate([
            'current_password' => ['required', 'string', 'current_password'],
        ], [
            'current_password.required' => 'Confirma tu contraseña actual para continuar.',
            'current_password.current_password' => 'La contraseña actual no es correcta.',
        ]);

        $user = $request->user();

        $user->forceFill([
            'two_factor_secret' => $this->twoFactor->generateSecretKey(),
            'two_factor_recovery_codes' => $this->twoFactor->generateRecoveryCodes(),
            'two_factor_confirmed_at' => null,
        ])->save();

        return back()->with('success', 'Escanea el código QR y confirma con el código de 6 dígitos para activar 2FA.');
    }

    public function confirm(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string'],
        ], [
            'code.required' => 'Ingresa el código de 6 dígitos de tu app autenticadora.',
        ]);

        $user = $request->user();

        if (empty($user->two_factor_secret)) {
            throw ValidationException::withMessages([
                'code' => 'Primero debes iniciar la configuración de verificación en dos pasos.',
            ]);
        }

        if (! $this->twoFactor->verify((string) $user->two_factor_secret, $validated['code'])) {
            throw ValidationException::withMessages([
                'code' => 'El código de verificación no es válido o ha expirado.',
            ]);
        }

        $user->forceFill([
            'two_factor_confirmed_at' => now(),
        ])->save();

        $request->session()->put('two_factor.recovery_codes_revealed_until', now()->addMinutes(5)->timestamp);

        return back()->with('success', 'Verificación en dos pasos activada correctamente. Guarda tus códigos de recuperación.');
    }

    public function revealRecoveryCodes(Request $request): RedirectResponse
    {
        $request->validate([
            'current_password' => ['required', 'string', 'current_password'],
        ], [
            'current_password.required' => 'Confirma tu contraseña actual para ver los códigos.',
            'current_password.current_password' => 'La contraseña actual no es correcta.',
        ]);

        $request->session()->put('two_factor.recovery_codes_revealed_until', now()->addMinutes(5)->timestamp);

        return back()->with('success', 'Códigos de recuperación desbloqueados por 5 minutos.');
    }

    public function regenerateRecoveryCodes(Request $request): RedirectResponse
    {
        $request->validate([
            'current_password' => ['required', 'string', 'current_password'],
        ], [
            'current_password.required' => 'Confirma tu contraseña actual para regenerar los códigos.',
            'current_password.current_password' => 'La contraseña actual no es correcta.',
        ]);

        $user = $request->user();

        if (! $user->hasEnabledTwoFactorAuthentication()) {
            return back()->with('error', 'La verificación en dos pasos no está activada.');
        }

        $user->forceFill([
            'two_factor_recovery_codes' => $this->twoFactor->generateRecoveryCodes(),
        ])->save();

        $request->session()->put('two_factor.recovery_codes_revealed_until', now()->addMinutes(5)->timestamp);

        return back()->with('success', 'Se generaron nuevos códigos de recuperación. Los anteriores ya no son válidos.');
    }

    public function destroy(Request $request): RedirectResponse
    {
        $request->validate([
            'current_password' => ['required', 'string', 'current_password'],
        ], [
            'current_password.required' => 'Confirma tu contraseña actual para desactivar 2FA.',
            'current_password.current_password' => 'La contraseña actual no es correcta.',
        ]);

        $user = $request->user();

        $user->forceFill([
            'two_factor_secret' => null,
            'two_factor_recovery_codes' => null,
            'two_factor_confirmed_at' => null,
        ])->save();

        $request->session()->forget('two_factor.recovery_codes_revealed_until');

        return back()->with('success', 'Verificación en dos pasos desactivada.');
    }
}
