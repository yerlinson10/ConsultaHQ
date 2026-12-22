<?php

namespace App\Http\Requests;

use App\Enums\Currency;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateDoctorProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->isDoctor();
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'clinic_name' => ['nullable', 'string', 'max:180'],
            'clinic_address' => ['nullable', 'string', 'max:500'],
            'clinic_phone' => ['nullable', 'string', 'max:30'],
            'clinic_rnc' => ['nullable', 'string', 'max:50'],
            'clinic_email' => ['nullable', 'email', 'max:255'],
            'clinic_website' => ['nullable', 'string', 'max:255'],
            'specialty' => ['nullable', 'string', 'max:120'],
            'default_currency' => ['sometimes', Rule::enum(Currency::class)],
            'timezone' => ['sometimes', 'string', 'timezone:all'],
            'license_number' => ['nullable', 'string', 'max:80'],
            'signature' => ['nullable', 'image', 'mimes:png,jpg,jpeg,webp', 'max:2048'],
            'stamp' => ['nullable', 'image', 'mimes:png,jpg,jpeg,webp', 'max:2048'],
            'clinic_logo' => ['nullable', 'image', 'mimes:png,jpg,jpeg,webp', 'max:2048'],
            'remove_signature' => ['sometimes', 'boolean'],
            'remove_stamp' => ['sometimes', 'boolean'],
            'remove_clinic_logo' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'signature.image' => 'La firma digital debe ser una imagen válida (PNG, JPG o WebP).',
            'signature.max' => 'La firma digital no puede superar los 2 MB.',
            'stamp.image' => 'El sello debe ser una imagen válida (PNG, JPG o WebP).',
            'stamp.max' => 'El sello no puede superar los 2 MB.',
            'clinic_logo.image' => 'El logotipo debe ser una imagen válida (PNG, JPG o WebP).',
            'clinic_logo.max' => 'El logotipo no puede superar los 2 MB.',
            'clinic_email.email' => 'Ingresa un correo electrónico válido para el consultorio.',
        ];
    }
}
