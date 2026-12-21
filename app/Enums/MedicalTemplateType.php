<?php

namespace App\Enums;

enum MedicalTemplateType: string
{
    case ConsultationNote = 'consultation_note';
    case PrescriptionCombo = 'prescription_combo';
    case LabOrder = 'lab_order';

    public function label(): string
    {
        return match ($this) {
            self::ConsultationNote => 'Informe / Consulta',
            self::PrescriptionCombo => 'Combo de receta',
            self::LabOrder => 'Orden de laboratorio',
        };
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    public static function options(): array
    {
        return array_map(
            fn (self $type) => [
                'value' => $type->value,
                'label' => $type->label(),
            ],
            self::cases(),
        );
    }
}
