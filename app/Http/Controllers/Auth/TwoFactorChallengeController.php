<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\TwoFactorAuthenticationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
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
        if (! $request->session()->has('login.id')) {
            return redirect()->route('login');
        }

        return Inertia::render('Auth/TwoFactorChallenge');
    }

    public function store(Request $request): RedirectResponse
    {
        $userId = $request->session()->get('login.id');
        if (! $userId) {
            return redirect()->route('login');
        }

        $user = User::query()->find($userId);
        if (! $user || ! $user->is_active || ! $user->hasEnabledTwoFactorAuthentication()) {
            $request->session()->forget(['login.id', 'login.remember']);

            return redirect()->route('login');
        }

        $code = trim((string) $request->input('code', ''));
        $recoveryCode = trim((string) $request->input('recovery_code', ''));

        $valid = false;
        if ($recoveryCode !== '') {
            $valid = $this->twoFactor->consumeRecoveryCode($user, $recoveryCode);
            if (! $valid) {
                throw ValidationException::withMessages([
                    'recovery_code' => 'El código de recuperación no es válido.',
                ]);
            }
        } elseif ($code !== '') {
            $valid = $this->twoFactor->verify((string) $user->two_factor_secret, $code);
            if (! $valid) {
                throw ValidationException::withMessages([
                    'code' => 'El código de autenticación no es válido o ha expirado.',
                ]);
            }
        } else {
            throw ValidationException::withMessages([
                'code' => 'Ingresa tu código de 6 dígitos o un código de recuperación.',
            ]);
        }

        $remember = (bool) $request->session()->pull('login.remember', false);
        $request->session()->forget('login.id');

        Auth::login($user, $remember);
        $request->session()->regenerate();

        return redirect()->intended('/dashboard');
    }
}
