<?php

namespace App\Http\Requests;

use App\Enums\UserRole;
use App\Enums\WaitlistStatus;
use App\Models\Appointment;
use App\Models\User;
use App\Models\WaitlistEntry;
use Carbon\Carbon;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class ConvertWaitlistEntryRequest extends FormRequest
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
            'doctor_id' => [
                'required',
                'integer',
                Rule::exists('users', 'id')->where(
                    fn ($query) => $query->where('role', UserRole::Doctor->value)->where('is_active', true),
                ),
            ],
            'scheduled_at' => ['required', 'date'],
            'duration_minutes' => ['required', 'integer', 'min:5', 'max:240'],
            'reason' => ['nullable', 'string', 'max:255'],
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

                /** @var WaitlistEntry|null $entry */
                $entry = $this->route('waitlistEntry');

                if (! $entry || $entry->status !== WaitlistStatus::Waiting) {
                    $validator->errors()->add(
                        'waitlist_entry',
                        'Solo se pueden convertir entradas que estén en espera.',
                    );

                    return;
                }

                $start = Carbon::parse($this->string('scheduled_at')->toString());
                $duration = (int) $this->input('duration_minutes', 30);
                $doctorId = (int) $this->input('doctor_id');

                $doctor = User::query()->find($doctorId);
                if ($doctor) {
                    $violation = $doctor->consultationScheduleViolation($start, $duration);
                    if ($violation !== null) {
                        $validator->errors()->add('scheduled_at', $violation);

                        return;
                    }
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
}
