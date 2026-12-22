<?php

namespace App\Http\Requests;

use App\Enums\AppointmentStatus;
use App\Enums\Currency;
use App\Enums\UserRole;
use App\Models\Appointment;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreAppointmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if (! $this->filled('doctor_id')) {
            $defaultDoctorId = User::query()
                ->where('role', UserRole::Doctor->value)
                ->where('is_active', true)
                ->orderBy('id')
                ->value('id');

            if ($defaultDoctorId !== null) {
                $this->merge(['doctor_id' => $defaultDoctorId]);
            }
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'patient_id' => ['required', 'integer', 'exists:patients,id'],
            'doctor_id' => [
                'required',
                'integer',
                Rule::exists('users', 'id')->where(
                    fn ($query) => $query->where('role', UserRole::Doctor->value)->where('is_active', true),
                ),
            ],
            'scheduled_at' => ['required', 'date'],
            'duration_minutes' => ['required', 'integer', 'min:5', 'max:240'],
            'status' => ['sometimes', Rule::enum(AppointmentStatus::class)],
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

                $status = AppointmentStatus::tryFrom((string) $this->input('status', AppointmentStatus::Scheduled->value))
                    ?? AppointmentStatus::Scheduled;

                if (! $status->blocksTimeSlot()) {
                    return;
                }

                $start = Carbon::parse($this->string('scheduled_at')->toString());
                $duration = (int) $this->input('duration_minutes', 30);
                $doctorId = (int) $this->input('doctor_id');

                $doctor = User::query()->find($doctorId);
                if ($doctor && ($violation = $doctor->consultationScheduleViolation($start, $duration)) !== null) {
                    $validator->errors()->add('scheduled_at', $violation);

                    return;
                }

                if (Appointment::hasDoctorOverlap($doctorId, $start, $duration)) {
                    $validator->errors()->add(
                        'scheduled_at',
                        'El médico ya tiene una cita que se solapa con ese horario.',
                    );
                }
            },
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'patient_id.required' => 'Selecciona un paciente.',
            'doctor_id.required' => 'Selecciona un médico.',
            'doctor_id.exists' => 'El médico seleccionado no es válido o está inactivo.',
            'scheduled_at.required' => 'Indica la fecha y hora de la cita.',
            'duration_minutes.min' => 'La duración mínima es de 5 minutos.',
            'duration_minutes.max' => 'La duración máxima es de 240 minutos.',
        ];
    }
}
