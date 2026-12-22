<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UpdateConsultationScheduleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->isDoctor();
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'slot_minutes' => ['required', 'integer', 'in:15,20,30,45,60'],
            'days' => ['required', 'array'],
            'days.1' => ['required', 'array'],
            'days.2' => ['required', 'array'],
            'days.3' => ['required', 'array'],
            'days.4' => ['required', 'array'],
            'days.5' => ['required', 'array'],
            'days.6' => ['required', 'array'],
            'days.7' => ['required', 'array'],
            'days.*.enabled' => ['required', 'boolean'],
            'days.*.start' => ['required', 'date_format:H:i'],
            'days.*.end' => ['required', 'date_format:H:i'],
            'days.*.break_start' => ['nullable', 'date_format:H:i'],
            'days.*.break_end' => ['nullable', 'date_format:H:i'],
            'blocked_dates' => ['nullable', 'array', 'max:100'],
            'blocked_dates.*.date' => ['required', 'date_format:Y-m-d'],
            'blocked_dates.*.reason' => ['nullable', 'string', 'max:120'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $days = $this->input('days', []);
                $enabledCount = 0;

                foreach ($days as $dayKey => $cfg) {
                    if (! empty($cfg['enabled'])) {
                        $enabledCount++;
                        $start = (string) ($cfg['start'] ?? '');
                        $end = (string) ($cfg['end'] ?? '');

                        if ($start >= $end) {
                            $validator->errors()->add(
                                "days.{$dayKey}.end",
                                'La hora de cierre debe ser posterior a la hora de inicio.',
                            );

                            continue;
                        }

                        $bStart = isset($cfg['break_start']) && $cfg['break_start'] !== '' ? (string) $cfg['break_start'] : null;
                        $bEnd = isset($cfg['break_end']) && $cfg['break_end'] !== '' ? (string) $cfg['break_end'] : null;

                        if (($bStart !== null) !== ($bEnd !== null)) {
                            $validator->errors()->add(
                                "days.{$dayKey}.break_end",
                                'Indica tanto inicio como fin del receso, o deja ambos vacíos.',
                            );
                        } elseif ($bStart !== null && $bEnd !== null) {
                            if ($bEnd <= $bStart) {
                                $validator->errors()->add(
                                    "days.{$dayKey}.break_end",
                                    'El fin del receso debe ser posterior al inicio.',
                                );
                            } elseif ($bStart <= $start || $bEnd >= $end) {
                                $validator->errors()->add(
                                    "days.{$dayKey}.break_start",
                                    'El receso debe quedar dentro del horario de consulta.',
                                );
                            }
                        }
                    }
                }

                if ($enabledCount === 0) {
                    $validator->errors()->add(
                        'days',
                        'Debes habilitar al menos un día de consulta.',
                    );
                }
            },
        ];
    }
}
