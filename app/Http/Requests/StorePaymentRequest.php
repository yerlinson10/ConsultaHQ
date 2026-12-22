<?php

namespace App\Http\Requests;

use App\Enums\Currency;
use App\Enums\PaymentMethod;
use App\Models\Appointment;
use App\Models\Consultation;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StorePaymentRequest extends FormRequest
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
            'patient_id' => ['required', 'integer', 'exists:patients,id'],
            'appointment_id' => ['nullable', 'integer', 'exists:appointments,id'],
            'consultation_id' => ['nullable', 'integer', 'exists:consultations,id'],
            'medical_service_id' => ['nullable', 'integer', 'exists:medical_services,id'],
            'concept' => ['required', 'string', 'max:200'],
            'subtotal_cents' => ['nullable', 'integer', 'min:0', 'max:1000000000'],
            'discount_cents' => ['nullable', 'integer', 'min:0', 'max:1000000000'],
            'insurance_coverage_cents' => ['nullable', 'integer', 'min:0', 'max:1000000000'],
            'amount_cents' => ['required', 'integer', 'min:1', 'max:1000000000'],
            'amount_received_cents' => ['nullable', 'integer', 'min:0', 'max:1000000000'],
            'currency' => ['required', Rule::enum(Currency::class)],
            'method' => ['required', Rule::enum(PaymentMethod::class)],
            'reference' => ['nullable', 'string', 'max:120'],
            'insurer_id' => ['nullable', 'integer', 'exists:insurers,id'],
            'insurance_provider' => ['nullable', 'string', 'max:120'],
            'authorization_number' => ['nullable', 'string', 'max:100'],
            'ncf_number' => ['nullable', 'string', 'max:50'],
            'ars_claim_status' => ['nullable', 'string', 'in:none,pending,submitted,paid,rejected'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'paid_at' => ['nullable', 'date'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $patientId = (int) $this->input('patient_id');

                if ($this->filled('appointment_id')) {
                    $apptPatientId = Appointment::query()
                        ->whereKey((int) $this->input('appointment_id'))
                        ->value('patient_id');

                    if ($apptPatientId !== null && (int) $apptPatientId !== $patientId) {
                        $validator->errors()->add('appointment_id', 'La cita seleccionada no pertenece a este paciente.');
                    }
                }

                if ($this->filled('consultation_id')) {
                    $consultPatientId = Consultation::query()
                        ->whereKey((int) $this->input('consultation_id'))
                        ->value('patient_id');

                    if ($consultPatientId !== null && (int) $consultPatientId !== $patientId) {
                        $validator->errors()->add('consultation_id', 'La consulta seleccionada no pertenece a este paciente.');
                    }
                }

                $amountCents = (int) $this->input('amount_cents');
                $subtotalCents = $this->filled('subtotal_cents') ? (int) $this->input('subtotal_cents') : null;
                $discountCents = (int) $this->input('discount_cents', 0);
                $insuranceCents = (int) $this->input('insurance_coverage_cents', 0);

                if ($subtotalCents !== null && $subtotalCents > 0 && ($discountCents + $insuranceCents) > $subtotalCents) {
                    $validator->errors()->add('discount_cents', 'El descuento y la cobertura ARS no pueden superar el subtotal.');
                }

                if ($this->input('method') === PaymentMethod::Cash->value && $this->filled('amount_received_cents')) {
                    $received = (int) $this->input('amount_received_cents');
                    if ($received > 0 && $received < $amountCents) {
                        $validator->errors()->add('amount_received_cents', 'El monto recibido en efectivo no puede ser menor al monto a cobrar.');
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
            'patient_id.required' => 'Selecciona un paciente para registrar el cobro.',
            'concept.required' => 'Indica el concepto del cobro.',
            'amount_cents.required' => 'Indica el monto a cobrar.',
            'amount_cents.min' => 'El monto a cobrar debe ser mayor que cero.',
            'method.required' => 'Selecciona el método de pago.',
        ];
    }
}
