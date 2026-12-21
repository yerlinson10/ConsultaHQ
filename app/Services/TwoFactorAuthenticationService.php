<?php

namespace App\Services;

use App\Models\User;
use BaconQrCode\Renderer\Color\Rgb;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\Fill;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Support\Str;
use PragmaRX\Google2FA\Google2FA;

class TwoFactorAuthenticationService
{
    private Google2FA $engine;

    public function __construct()
    {
        $this->engine = new Google2FA;
    }

    public function generateSecretKey(): string
    {
        return $this->engine->generateSecretKey(32);
    }

    public function qrCodeUrl(User $user, string $secret): string
    {
        $issuer = (string) config('app.name', 'ConsultaHQ');

        return $this->engine->getQRCodeUrl($issuer, $user->email, $secret);
    }

    public function qrCodeSvg(User $user, string $secret): string
    {
        $svg = (new Writer(
            new ImageRenderer(
                new RendererStyle(192, 1, null, null, Fill::uniformColor(new Rgb(255, 255, 255), new Rgb(15, 23, 42))),
                new SvgImageBackEnd,
            ),
        ))->writeString($this->qrCodeUrl($user, $secret));

        return trim(substr($svg, (int) strpos($svg, "\n") + 1));
    }

    public function verify(string $secret, string $code): bool
    {
        $normalized = preg_replace('/\s+/', '', $code) ?? '';
        if ($normalized === '' || ! ctype_digit($normalized)) {
            return false;
        }

        return (bool) $this->engine->verifyKey($secret, $normalized, 1);
    }

    /**
     * @return list<string>
     */
    public function generateRecoveryCodes(int $count = 8): array
    {
        $codes = [];
        for ($i = 0; $i < $count; $i++) {
            $codes[] = strtoupper(Str::random(5).'-'.Str::random(5));
        }

        return $codes;
    }

    public function consumeRecoveryCode(User $user, string $code): bool
    {
        $normalized = strtoupper(trim($code));
        if ($normalized === '') {
            return false;
        }

        $codes = $user->two_factor_recovery_codes ?? [];
        if (! is_array($codes) || $codes === []) {
            return false;
        }

        foreach ($codes as $index => $storedCode) {
            if (is_string($storedCode) && hash_equals(strtoupper($storedCode), $normalized)) {
                unset($codes[$index]);
                $user->forceFill([
                    'two_factor_recovery_codes' => array_values($codes),
                ])->save();

                return true;
            }
        }

        return false;
    }
}
