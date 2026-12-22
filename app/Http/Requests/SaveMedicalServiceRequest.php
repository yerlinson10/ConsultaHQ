<?php

namespace App\Http\Requests;

use App\Enums\Currency;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveMedicalServiceRequest extends FormRequest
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
            'name' => ['required', 'string', 'max:140'],
            'code' => ['nullable', 'string', 'max:40'],
            'description' => ['nullable', 'string', 'max:500'],
            'default_price_cents' => ['required', 'integer', 'min:0', 'max:1000000000'],
            'currency' => ['required', Rule::enum(Currency::class)],
            'default_duration_minutes' => ['required', 'integer', 'min:5', 'max:240'],
            'is_active' => ['sometimes', 'boolean'],
            'coverages' => ['nullable', 'array'],
            'coverages.*.insurer_id' => ['required', 'integer', 'exists:insurers,id'],
            'coverages.*.coverage_cents' => ['required', 'integer', 'min:0', 'max:1000000000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Indica el nombre del servicio o tipo de consulta.',
            'default_price_cents.required' => 'Indica la tarifa base.',
            'default_price_cents.min' => 'La tarifa no puede ser negativa.',
            'default_duration_minutes.min' => 'La duración mínima es de 5 minutos.',
        ];
    }
}
