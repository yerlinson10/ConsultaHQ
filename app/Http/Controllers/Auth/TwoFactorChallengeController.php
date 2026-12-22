<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\TwoFactorAuthenticationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class TwoFactorChallengeController extends Controller
{
    public function __construct(
        private TwoFactorAuthenticationService $twoFactor,
    ) {}

    public function create(Request $request): Response|RedirectResponse
    {
        if (! $this->hasValidPendingChallenge($request)) {
            $request->session()->forget(['login.id', 'login.remember', 'login.expires_at']);

            return redirect()->route('login');
        }

        return Inertia::render('Auth/TwoFactorChallenge');
    }

    public function store(Request $request): RedirectResponse
    {
        if (! $this->hasValidPendingChallenge($request)) {
            $request->session()->forget(['login.id', 'login.remember', 'login.expires_at']);

            return redirect()->route('login')->with('error', 'La sesión de verificación expiró. Inicia sesión nuevamente.');
        }

        $userId = $request->session()->get('login.id');
        $throttleKey = "two-factor-challenge:{$userId}";

        if (RateLimiter::tooManyAttempts($throttleKey, 5)) {
            $seconds = RateLimiter::availableIn($throttleKey);

            throw ValidationException::withMessages([
                'code' => "Demasiados intentos fallidos. Espera {$seconds} segundos para volver a intentar.",
            ]);
        }

        $user = User::query()->find($userId);
        if (! $user || ! $user->is_active || ! $user->hasEnabledTwoFactorAuthentication()) {
            $request->session()->forget(['login.id', 'login.remember', 'login.expires_at']);

            return redirect()->route('login');
        }

        $code = trim((string) $request->input('code', ''));
        $recoveryCode = trim((string) $request->input('recovery_code', ''));

        if ($recoveryCode !== '') {
            if (! $this->twoFactor->consumeRecoveryCode($user, $recoveryCode)) {
                RateLimiter::hit($throttleKey, 60);

                throw ValidationException::withMessages([
                    'recovery_code' => 'El código de recuperación no es válido.',
                ]);
            }
        } elseif ($code !== '') {
            if (! $this->twoFactor->verifyForLogin($user, $code)) {
                RateLimiter::hit($throttleKey, 60);

                throw ValidationException::withMessages([
                    'code' => 'El código de autenticación no es válido o ha expirado.',
                ]);
            }
        } else {
            throw ValidationException::withMessages([
                'code' => 'Ingresa tu código de 6 dígitos o un código de recuperación.',
            ]);
        }

        RateLimiter::clear($throttleKey);

        $remember = (bool) $request->session()->pull('login.remember', false);
        $request->session()->forget(['login.id', 'login.expires_at']);

        Auth::login($user, $remember);
        $request->session()->regenerate();

        return redirect()->intended('/dashboard');
    }

    private function hasValidPendingChallenge(Request $request): bool
    {
        if (! $request->session()->has('login.id')) {
            return false;
        }

        $expiresAt = $request->session()->get('login.expires_at');
        if ($expiresAt !== null && now()->timestamp > (int) $expiresAt) {
            return false;
        }

        return true;
    }
}
