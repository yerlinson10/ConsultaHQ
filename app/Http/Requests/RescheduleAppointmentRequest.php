<?php

namespace App\Http\Requests;

use App\Enums\Currency;
use App\Enums\UserRole;
use App\Models\Appointment;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class RescheduleAppointmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'doctor_id' => [
                'sometimes',
                'integer',
                Rule::exists('users', 'id')->where(
                    fn ($query) => $query->where('role', UserRole::Doctor->value)->where('is_active', true),
                ),
            ],
            'scheduled_at' => ['required', 'date'],
            'duration_minutes' => ['sometimes', 'integer', 'min:5', 'max:240'],
            'reason' => ['nullable', 'string', 'max:255'],
            'medical_service_id' => ['nullable', 'integer', 'exists:medical_services,id'],
            'fee_cents' => ['nullable', 'integer', 'min:0', 'max:1000000000'],
            'discount_cents' => ['nullable', 'integer', 'min:0', 'max:1000000000'],
            'insurance_coverage_cents' => ['nullable', 'integer', 'min:0', 'max:1000000000'],
            'insurer_id' => ['nullable', 'integer', 'exists:insurers,id'],
            'currency' => ['nullable', Rule::enum(Currency::class)],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                /** @var Appointment|null $appointment */
                $appointment = $this->route('appointment');

                if (! $appointment || ! $appointment->status->blocksTimeSlot()) {
                    return;
                }

                $doctorId = (int) $this->input('doctor_id', $appointment->doctor_id);
                $start = Carbon::parse($this->string('scheduled_at')->toString());
                $duration = (int) $this->input('duration_minutes', $appointment->duration_minutes);

                $doctor = User::query()->find($doctorId);
                if ($doctor && ($violation = $doctor->consultationScheduleViolation($start, $duration)) !== null) {
                    $validator->errors()->add('scheduled_at', $violation);

                    return;
                }

                if (Appointment::hasDoctorOverlap($doctorId, $start, $duration, $appointment->id)) {
                    $validator->errors()->add(
                        'scheduled_at',
                        'El médico ya tiene una cita que se solapa con el nuevo horario.',
                    );
                }
            },
        ];
    }
}
