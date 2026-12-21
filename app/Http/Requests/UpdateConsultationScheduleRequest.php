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
                        if (($cfg['start'] ?? '') >= ($cfg['end'] ?? '')) {
                            $validator->errors()->add(
                                "days.{$dayKey}.end",
                                'La hora de cierre debe ser posterior a la hora de inicio.',
                            );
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
