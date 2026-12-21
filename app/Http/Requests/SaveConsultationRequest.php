<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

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
            'diagnosis' => ['nullable', 'string', 'max:15000'],
            'observations' => ['nullable', 'string', 'max:50000'],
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
