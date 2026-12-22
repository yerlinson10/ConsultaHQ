<?php

namespace App\Enums;

enum Currency: string
{
    case DOP = 'DOP';
    case USD = 'USD';

    public function label(): string
    {
        return match ($this) {
            self::DOP => 'Peso Dominicano (RD$)',
            self::USD => 'Dólar Estadounidense (US$)',
        };
    }

    public function symbol(): string
    {
        return match ($this) {
            self::DOP => 'RD$',
            self::USD => 'US$',
        };
    }

    /**
     * @return list<array{value: string, label: string, symbol: string}>
     */
    public static function options(): array
    {
        return array_map(
            fn (self $currency) => [
                'value' => $currency->value,
                'label' => $currency->label(),
                'symbol' => $currency->symbol(),
            ],
            self::cases(),
        );
    }

    public static function formatCents(int $cents, string $currencyCode = 'DOP'): string
    {
        $currency = self::tryFrom(strtoupper($currencyCode)) ?? self::DOP;
        $formatted = number_format($cents / 100, 2, '.', ',');

        return "{$currency->symbol()} {$formatted}";
    }
}
