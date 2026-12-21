<?php

namespace App\Enums;

enum DocumentCategory: string
{
    case Laboratorio = 'laboratorio';
    case Imagen = 'imagen';
    case GreenCube = 'green_cube';
    case Otro = 'otro';

    public function label(): string
    {
        return match ($this) {
            self::Laboratorio => 'Laboratorio',
            self::Imagen => 'Imagenología',
            self::GreenCube => 'Green Cube',
            self::Otro => 'Otro',
        };
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    public static function options(): array
    {
        return array_map(
            fn (self $category) => [
                'value' => $category->value,
                'label' => $category->label(),
            ],
            self::cases(),
        );
    }
}
