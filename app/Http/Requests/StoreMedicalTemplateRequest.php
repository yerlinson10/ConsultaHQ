<?php

namespace App\Http\Requests;

use App\Enums\MedicalTemplateType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreMedicalTemplateRequest extends FormRequest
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
            'type' => ['required', Rule::enum(MedicalTemplateType::class)],
            'name' => ['required', 'string', 'max:180'],
            'content' => ['required', 'array'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'type.required' => 'Selecciona el tipo de plantilla.',
            'name.required' => 'El nombre de la plantilla es obligatorio.',
            'content.required' => 'El contenido de la plantilla es obligatorio.',
        ];
    }
}
