<?php

namespace App\Http\Requests;

use App\Enums\Currency;
use App\Models\Appointment;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class SaveConsultationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('prescription_items') && is_array($this->input('prescription_items'))) {
            $items = array_values(array_filter(
                $this->input('prescription_items'),
                fn ($item) => is_array($item) && trim((string) ($item['medication'] ?? '')) !== '',
            ));

            $this->merge([
                'prescription_items' => $items,
            ]);
        }

        if ($this->has('cie10_codes') && is_array($this->input('cie10_codes'))) {
            $codes = array_values(array_filter(
                array_map(function ($item) {
                    if (! is_array($item)) {
                        return null;
                    }
                    $code = strtoupper(trim((string) ($item['code'] ?? '')));
                    $description = trim((string) ($item['description'] ?? ''));

                    return $code !== '' ? ['code' => $code, 'description' => $description] : null;
                }, $this->input('cie10_codes')),
            ));

            $this->merge(['cie10_codes' => $codes]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $isStore = $this->isMethod('post');

        return [
            'appointment_id' => ['nullable', 'integer', 'exists:appointments,id'],
            'patient_id' => [$isStore ? 'required' : 'sometimes', 'integer', 'exists:patients,id'],
            'chief_complaint' => ['required', 'string', 'max:2000'],
            'symptoms' => ['nullable', 'string', 'max:5000'],
            'vital_signs' => ['nullable', 'array'],
            'vital_signs.bp_systolic' => ['nullable', 'numeric', 'min:40', 'max:300'],
            'vital_signs.bp_diastolic' => ['nullable', 'numeric', 'min:20', 'max:200'],
            'vital_signs.heart_rate' => ['nullable', 'numeric', 'min:20', 'max:260'],
            'vital_signs.respiratory_rate' => ['nullable', 'numeric', 'min:4', 'max:80'],
            'vital_signs.temperature_c' => ['nullable', 'numeric', 'min:30', 'max:45'],
            'vital_signs.spo2' => ['nullable', 'numeric', 'min:40', 'max:100'],
            'vital_signs.weight_kg' => ['nullable', 'numeric', 'min:0.5', 'max:400'],
            'vital_signs.height_cm' => ['nullable', 'numeric', 'min:20', 'max:260'],
            'vital_signs.bmi' => ['nullable', 'numeric', 'min:5', 'max:120'],
            'diagnosis' => ['nullable', 'string', 'max:15000'],
            'cie10_codes' => ['nullable', 'array', 'max:20'],
            'cie10_codes.*.code' => ['required', 'string', 'max:16'],
            'cie10_codes.*.description' => ['nullable', 'string', 'max:255'],
            'observations' => ['nullable', 'string', 'max:50000'],
            'medical_service_id' => ['nullable', 'integer', 'exists:medical_services,id'],
            'fee_cents' => ['nullable', 'integer', 'min:0', 'max:1000000000'],
            'discount_cents' => ['nullable', 'integer', 'min:0', 'max:1000000000'],
            'insurance_coverage_cents' => ['nullable', 'integer', 'min:0', 'max:1000000000'],
            'insurer_id' => ['nullable', 'integer', 'exists:insurers,id'],
            'currency' => ['nullable', Rule::enum(Currency::class)],
            'complete_appointment' => ['sometimes', 'boolean'],
            'prescription_notes' => ['nullable', 'string', 'max:2000'],
            'prescription_items' => ['nullable', 'array'],
            'prescription_items.*.medication' => ['required', 'string', 'max:200'],
            'prescription_items.*.dosage' => ['nullable', 'string', 'max:120'],
            'prescription_items.*.frequency' => ['nullable', 'string', 'max:120'],
            'prescription_items.*.duration' => ['nullable', 'string', 'max:120'],
            'prescription_items.*.instructions' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                if ($this->filled('appointment_id') && $this->filled('patient_id')) {
                    $apptPatientId = Appointment::query()
                        ->whereKey((int) $this->input('appointment_id'))
                        ->value('patient_id');

                    if ($apptPatientId !== null && (int) $apptPatientId !== (int) $this->input('patient_id')) {
                        $validator->errors()->add('appointment_id', 'La cita seleccionada no corresponde al paciente indicado.');
                    }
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
            'patient_id.required' => 'El paciente es obligatorio.',
            'chief_complaint.required' => 'Indica el motivo de la consulta.',
            'prescription_items.*.medication.required' => 'Cada medicamento debe tener un nombre.',
        ];
    }
}
