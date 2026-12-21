<?php

namespace App\Enums;

enum AppointmentStatus: string
{
    case Scheduled = 'scheduled';
    case Confirmed = 'confirmed';
    case WaitingRoom = 'waiting_room';
    case InConsultation = 'in_consultation';
    case Completed = 'completed';
    case NoShow = 'no_show';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::Scheduled => 'Programada',
            self::Confirmed => 'Confirmada',
            self::WaitingRoom => 'Sala de espera',
            self::InConsultation => 'En consulta',
            self::Completed => 'Finalizada',
            self::NoShow => 'No asistió',
            self::Cancelled => 'Cancelada',
        };
    }

    public function blocksTimeSlot(): bool
    {
        return ! in_array($this, [self::Cancelled, self::NoShow], true);
    }

    /**
     * @return list<string>
     */
    public static function blockingValues(): array
    {
        return array_values(array_map(
            fn (self $status) => $status->value,
            array_filter(self::cases(), fn (self $status) => $status->blocksTimeSlot()),
        ));
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    public static function options(): array
    {
        return array_map(
            fn (self $status) => [
                'value' => $status->value,
                'label' => $status->label(),
            ],
            self::cases(),
        );
    }
}
