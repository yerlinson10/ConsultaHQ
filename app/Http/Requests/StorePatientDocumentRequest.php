<?php

namespace App\Http\Requests;

use App\Enums\DocumentCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StorePatientDocumentRequest extends FormRequest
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
            'title' => ['required', 'string', 'max:180'],
            'category' => ['required', Rule::enum(DocumentCategory::class)],
            'file' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:10240'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'is_clinical_sensitive' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'title.required' => 'El título del documento es obligatorio.',
            'category.required' => 'Selecciona una categoría.',
            'file.required' => 'Debes seleccionar un archivo PDF o imagen.',
            'file.mimes' => 'Solo se permiten archivos PDF, JPG, JPEG, PNG o WebP.',
            'file.max' => 'El archivo no puede superar los 10 MB.',
        ];
    }
}
