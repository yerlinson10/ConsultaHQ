<?php

namespace App\Support;

use App\Enums\UserRole;
use App\Models\User;
use Carbon\Carbon;
use Carbon\CarbonInterface;

class ClinicTime
{
    public const DEFAULT_TIMEZONE = 'America/Santo_Domingo';

    /**
     * @return list<array{value: string, label: string}>
     */
    public static function timezoneOptions(): array
    {
        return [
            ['value' => 'America/Santo_Domingo', 'label' => 'República Dominicana (AST, UTC-4)'],
            ['value' => 'America/Puerto_Rico', 'label' => 'Puerto Rico (AST, UTC-4)'],
            ['value' => 'America/New_York', 'label' => 'Estados Unidos Este (EST/EDT)'],
            ['value' => 'America/Bogota', 'label' => 'Colombia / Perú / Ecuador (UTC-5)'],
            ['value' => 'America/Mexico_City', 'label' => 'México Centro (CST/CDT)'],
            ['value' => 'America/Panama', 'label' => 'Panamá (EST, UTC-5)'],
            ['value' => 'America/Caracas', 'label' => 'Venezuela (VET, UTC-4)'],
            ['value' => 'America/Argentina/Buenos_Aires', 'label' => 'Argentina (ART, UTC-3)'],
            ['value' => 'America/Santiago', 'label' => 'Chile (CLT/CLST)'],
            ['value' => 'Europe/Madrid', 'label' => 'España (CET/CEST)'],
            ['value' => 'UTC', 'label' => 'UTC'],
        ];
    }

    public static function timezone(?User $user = null): string
    {
        if ($user?->timezone && in_array($user->timezone, timezone_identifiers_list(), true)) {
            return $user->timezone;
        }

        $doctorTz = User::query()
            ->where('role', UserRole::Doctor->value)
            ->where('is_active', true)
            ->orderBy('id')
            ->value('timezone');

        if (is_string($doctorTz) && $doctorTz !== '' && in_array($doctorTz, timezone_identifiers_list(), true)) {
            return $doctorTz;
        }

        return self::DEFAULT_TIMEZONE;
    }

    public static function now(?User $user = null): Carbon
    {
        return Carbon::now(self::timezone($user));
    }

    public static function todayString(?User $user = null): string
    {
        return self::now($user)->toDateString();
    }

    /**
     * Returns [startUtc, endUtc] covering "today" in the clinic's timezone.
     *
     * @return array{0: Carbon, 1: Carbon}
     */
    public static function todayUtcRange(?User $user = null): array
    {
        $now = self::now($user);
        $appTz = (string) config('app.timezone', 'UTC');

        return [
            $now->copy()->startOfDay()->setTimezone($appTz),
            $now->copy()->endOfDay()->setTimezone($appTz),
        ];
    }

    public static function toClinic(CarbonInterface $dt, ?User $user = null): Carbon
    {
        return Carbon::instance($dt)->setTimezone(self::timezone($user));
    }
}
