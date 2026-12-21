<?php

namespace App\Http\Requests;

use App\Models\Patient;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePatientRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('allergies') && is_array($this->input('allergies'))) {
            $cleaned = array_values(array_unique(array_filter(
                array_map(fn ($item) => is_string($item) ? trim($item) : '', $this->input('allergies')),
                fn (string $item) => $item !== '',
            )));

            $this->merge([
                'allergies' => $cleaned === [] ? null : $cleaned,
            ]);
        }

        if ($this->has('document_id') && is_string($this->input('document_id'))) {
            $this->merge([
                'document_id' => trim($this->input('document_id')),
            ]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var Patient|null $patient */
        $patient = $this->route('patient');

        return [
            'first_name' => ['required', 'string', 'max:120'],
            'last_name' => ['required', 'string', 'max:120'],
            'document_id' => [
                'required',
                'string',
                'max:50',
                Rule::unique('patients', 'document_id')->ignore($patient?->id),
            ],
            'birth_date' => ['nullable', 'date', 'before_or_equal:today'],
            'phone' => ['required', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string', 'max:500'],
            'insurance_provider' => ['nullable', 'string', 'max:120'],
            'insurance_number' => ['nullable', 'string', 'max:80'],
            'emergency_contact_name' => ['nullable', 'string', 'max:120'],
            'emergency_contact_phone' => ['nullable', 'string', 'max:30'],
            'allergies' => ['nullable', 'array'],
            'allergies.*' => ['string', 'max:100'],
            'background_notes' => ['nullable', 'string', 'max:5000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'first_name.required' => 'El nombre es obligatorio.',
            'last_name.required' => 'El apellido es obligatorio.',
            'document_id.required' => 'La cédula o documento de identidad es obligatorio.',
            'document_id.unique' => 'Ya existe otro paciente registrado con esta cédula/ID.',
            'phone.required' => 'El teléfono es obligatorio.',
            'birth_date.before_or_equal' => 'La fecha de nacimiento no puede ser futura.',
            'email.email' => 'Ingresa un correo electrónico válido.',
        ];
    }
}
