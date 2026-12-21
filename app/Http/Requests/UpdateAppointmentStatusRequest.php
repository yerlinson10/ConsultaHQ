<?php

namespace App\Http\Requests;

use App\Enums\AppointmentStatus;
use App\Models\Appointment;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateAppointmentStatusRequest extends FormRequest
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
            'status' => ['required', Rule::enum(AppointmentStatus::class)],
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
                $newStatus = AppointmentStatus::tryFrom($this->string('status')->toString());

                if (! $appointment || ! $newStatus) {
                    return;
                }

                if (! $appointment->status->blocksTimeSlot() && $newStatus->blocksTimeSlot()) {
                    if (Appointment::hasDoctorOverlap(
                        $appointment->doctor_id,
                        $appointment->scheduled_at,
                        $appointment->duration_minutes ?: 30,
                        $appointment->id,
                    )) {
                        $validator->errors()->add(
                            'status',
                            'No se puede reactivar esta cita porque el horario ya está ocupado.',
                        );
                    }
                }
            },
        ];
    }
}
