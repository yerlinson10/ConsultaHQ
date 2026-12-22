<?php

namespace Tests\Feature;

use App\Enums\AppointmentStatus;
use App\Enums\UserRole;
use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\Insurer;
use App\Models\MedicalService;
use App\Models\Patient;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class BillingAndServicesTest extends TestCase
{
    use RefreshDatabase;

    private function createDoctor(): User
    {
        return User::factory()->create([
            'role' => UserRole::Doctor,
            'is_active' => true,
            'default_currency' => 'DOP',
        ]);
    }

    private function createSecretaria(): User
    {
        return User::factory()->create([
            'role' => UserRole::Secretaria,
            'is_active' => true,
        ]);
    }

    private function createPatient(): Patient
    {
        return Patient::query()->create([
            'first_name' => 'Ana',
            'last_name' => 'Martínez',
            'document_id' => '001-1234567-8',
            'phone' => '809-555-0199',
            'insurance_provider' => 'ARS Humano',
        ]);
    }

    public function test_doctor_can_manage_tarifario_and_secretaria_is_forbidden(): void
    {
        $doctor = $this->createDoctor();
        $secretaria = $this->createSecretaria();

        // Secretaria cannot create service
        $this->actingAs($secretaria)
            ->post('/billing/services', [
                'name' => 'Primera consulta',
                'code' => 'CONS-01',
                'default_price_cents' => 250000,
                'currency' => 'DOP',
                'default_duration_minutes' => 30,
            ])
            ->assertForbidden();

        // Doctor creates service
        $this->actingAs($doctor)
            ->post('/billing/services', [
                'name' => 'Primera consulta',
                'code' => 'cons-01',
                'description' => 'Evaluación inicial completa',
                'default_price_cents' => 250000,
                'currency' => 'DOP',
                'default_duration_minutes' => 45,
            ])
            ->assertRedirect();

        $service = MedicalService::query()->firstOrFail();
        $this->assertSame('CONS-01', $service->code);
        $this->assertSame(250000, $service->default_price_cents);
        $this->assertSame('DOP', $service->currency);

        // Doctor updates service
        $this->actingAs($doctor)
            ->put("/billing/services/{$service->id}", [
                'name' => 'Primera consulta especializada',
                'code' => 'CONS-01',
                'default_price_cents' => 300000,
                'currency' => 'DOP',
                'default_duration_minutes' => 45,
                'is_active' => true,
            ])
            ->assertRedirect();

        $this->assertSame(300000, $service->fresh()->default_price_cents);

        // Doctor deletes service
        $this->actingAs($doctor)
            ->delete("/billing/services/{$service->id}")
            ->assertRedirect();

        $this->assertSoftDeleted('medical_services', ['id' => $service->id]);
    }

    public function test_doctor_can_update_clinic_default_currency(): void
    {
        $doctor = $this->createDoctor();

        $this->actingAs($doctor)
            ->post('/settings/clinic', [
                'clinic_name' => 'Consultorio Central',
                'default_currency' => 'USD',
            ])
            ->assertRedirect();

        $this->assertSame('USD', $doctor->fresh()->default_currency);
    }

    public function test_appointment_and_consultation_fees_sync_and_appear_as_pending_in_billing(): void
    {
        $doctor = $this->createDoctor();
        $patient = $this->createPatient();
        $service = MedicalService::query()->create([
            'doctor_id' => $doctor->id,
            'name' => 'Control mensual',
            'default_price_cents' => 200000,
            'currency' => 'DOP',
            'default_duration_minutes' => 30,
        ]);

        // Schedule appointment with fee, discount, and ARS coverage
        $this->actingAs($doctor)
            ->post('/appointments', [
                'patient_id' => $patient->id,
                'doctor_id' => $doctor->id,
                'scheduled_at' => now()->addHour()->format('Y-m-d\TH:i'),
                'duration_minutes' => 30,
                'reason' => 'Control mensual',
                'medical_service_id' => $service->id,
                'fee_cents' => 200000,
                'discount_cents' => 20000,
                'insurance_coverage_cents' => 50000,
                'currency' => 'DOP',
            ])
            ->assertRedirect();

        $appointment = Appointment::query()->firstOrFail();
        $this->assertSame(130000, $appointment->patientDueCents());
        $this->assertSame(130000, $appointment->balanceCents());
        $this->assertSame('pending', $appointment->paymentStatus());

        // Doctor adjusts fee during consultation and it syncs back to the appointment
        $this->actingAs($doctor)
            ->post('/consultations', [
                'appointment_id' => $appointment->id,
                'patient_id' => $patient->id,
                'chief_complaint' => 'Control de presión arterial',
                'medical_service_id' => $service->id,
                'fee_cents' => 250000,
                'discount_cents' => 0,
                'insurance_coverage_cents' => 50000,
                'currency' => 'DOP',
                'complete_appointment' => true,
            ])
            ->assertRedirect();

        $consultation = Consultation::query()->firstOrFail();
        $this->assertSame(250000, $consultation->fee_cents);
        $this->assertSame(200000, $appointment->fresh()->patientDueCents());

        // Billing page lists it under pendingCharges
        $this->actingAs($doctor)
            ->get('/billing')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Billing')
                ->where('summary.pending_count', 1)
                ->where('summary.pending_total_cents', 200000)
                ->has('pendingCharges', 1)
            );
    }

    public function test_secretaria_can_record_partial_and_full_payments_with_cash_change_and_receipt(): void
    {
        $doctor = $this->createDoctor();
        $secretaria = $this->createSecretaria();
        $patient = $this->createPatient();

        $appointment = Appointment::query()->create([
            'patient_id' => $patient->id,
            'doctor_id' => $doctor->id,
            'scheduled_at' => now(),
            'duration_minutes' => 30,
            'status' => AppointmentStatus::Completed,
            'reason' => 'Primera consulta',
            'fee_cents' => 200000,
            'discount_cents' => 0,
            'insurance_coverage_cents' => 0,
            'currency' => 'DOP',
        ]);

        // Partial payment (abono) in cash with change
        $this->actingAs($secretaria)
            ->post('/billing/payments', [
                'patient_id' => $patient->id,
                'appointment_id' => $appointment->id,
                'concept' => 'Primera consulta (abono)',
                'subtotal_cents' => 200000,
                'discount_cents' => 0,
                'insurance_coverage_cents' => 0,
                'amount_cents' => 100000,
                'amount_received_cents' => 150000,
                'currency' => 'DOP',
                'method' => 'cash',
            ])
            ->assertRedirect(route('billing'));

        $firstPayment = Payment::query()->firstOrFail();
        $this->assertStringStartsWith('REC-'.now()->format('Y').'-', $firstPayment->receipt_number);
        $this->assertSame(50000, $firstPayment->change_cents);
        $this->assertSame('partial', $appointment->fresh()->paymentStatus());
        $this->assertSame(100000, $appointment->fresh()->balanceCents());

        // Second payment completes the balance via card
        $this->actingAs($secretaria)
            ->post('/billing/payments', [
                'patient_id' => $patient->id,
                'appointment_id' => $appointment->id,
                'concept' => 'Primera consulta (saldo)',
                'subtotal_cents' => 200000,
                'amount_cents' => 100000,
                'currency' => 'DOP',
                'method' => 'card',
                'reference' => 'AUTH-8821',
            ])
            ->assertRedirect(route('billing'));

        $this->assertSame('paid', $appointment->fresh()->paymentStatus());
        $this->assertSame(0, $appointment->fresh()->balanceCents());

        // Printable receipt renders cleanly
        $this->actingAs($secretaria)
            ->get("/billing/payments/{$firstPayment->id}/receipt")
            ->assertOk()
            ->assertSee($firstPayment->receipt_number)
            ->assertSee('Ana Martínez');
    }

    public function test_only_doctor_can_void_payment_and_balance_restores(): void
    {
        $doctor = $this->createDoctor();
        $secretaria = $this->createSecretaria();
        $patient = $this->createPatient();

        $appointment = Appointment::query()->create([
            'patient_id' => $patient->id,
            'doctor_id' => $doctor->id,
            'scheduled_at' => now(),
            'duration_minutes' => 30,
            'status' => AppointmentStatus::Completed,
            'fee_cents' => 150000,
            'currency' => 'DOP',
        ]);

        $payment = Payment::query()->create([
            'patient_id' => $patient->id,
            'appointment_id' => $appointment->id,
            'recorded_by' => $secretaria->id,
            'receipt_number' => 'REC-2026-0001',
            'concept' => 'Consulta general',
            'subtotal_cents' => 150000,
            'amount_cents' => 150000,
            'currency' => 'DOP',
            'method' => 'cash',
            'status' => 'paid',
            'paid_at' => now(),
        ]);

        $this->assertSame('paid', $appointment->fresh()->paymentStatus());

        // Secretaria cannot void
        $this->actingAs($secretaria)
            ->post("/billing/payments/{$payment->id}/void", [
                'void_reason' => 'Error de caja',
            ])
            ->assertForbidden();

        // Doctor voids payment
        $this->actingAs($doctor)
            ->post("/billing/payments/{$payment->id}/void", [
                'void_reason' => 'Cobro duplicado por error',
            ])
            ->assertRedirect();

        $payment->refresh();
        $this->assertSame('void', $payment->status);
        $this->assertSame($doctor->id, $payment->voided_by);
        $this->assertSame('Cobro duplicado por error', $payment->void_reason);
        $this->assertSame('pending', $appointment->fresh()->paymentStatus());
        $this->assertSame(150000, $appointment->fresh()->balanceCents());
    }

    public function test_insurer_quick_create_and_service_coverages_sync(): void
    {
        $doctor = $this->createDoctor();
        $secretaria = $this->createSecretaria();

        // Secretaria can quick-create an insurer
        $quickResponse = $this->actingAs($secretaria)
            ->postJson('/billing/insurers/quick', [
                'name' => 'ARS Humano',
            ])
            ->assertCreated()
            ->assertJsonPath('name', 'ARS Humano');

        $humanoId = (int) $quickResponse->json('id');

        // Duplicate quick-create (case-insensitive) reuses existing insurer instead of duplicating
        $this->actingAs($doctor)
            ->postJson('/billing/insurers/quick', [
                'name' => 'ars humano',
            ])
            ->assertOk()
            ->assertJsonPath('id', $humanoId);

        $senasa = Insurer::query()->create(['name' => 'SeNaSa', 'code' => 'SEN']);

        // Doctor creates a service with per-insurer coverages
        $this->actingAs($doctor)
            ->post('/billing/services', [
                'name' => 'Consulta cardiología',
                'code' => 'CARD-01',
                'default_price_cents' => 300000,
                'currency' => 'DOP',
                'default_duration_minutes' => 30,
                'coverages' => [
                    ['insurer_id' => $humanoId, 'coverage_cents' => 200000],
                    ['insurer_id' => $senasa->id, 'coverage_cents' => 150000],
                ],
            ])
            ->assertRedirect();

        $service = MedicalService::query()->with('insurerCoverages')->firstOrFail();
        $this->assertCount(2, $service->insurerCoverages);

        // Billing page exposes insurer_coverages map and insurers list
        $this->actingAs($doctor)
            ->get('/billing')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Billing')
                ->has('insurers', 2)
                ->where("services.0.insurer_coverages.{$humanoId}", 200000)
                ->where("services.0.insurer_coverages.{$senasa->id}", 150000)
            );

        // Creating a patient with insurer_id syncs insurance_provider automatically
        $this->actingAs($secretaria)
            ->post('/patients', [
                'first_name' => 'Carlos',
                'last_name' => 'Ramírez',
                'document_id' => '001-9876543-2',
                'phone' => '809-555-0200',
                'insurer_id' => $humanoId,
            ])
            ->assertRedirect();

        $patient = Patient::query()->where('document_id', '001-9876543-2')->firstOrFail();
        $this->assertSame($humanoId, $patient->insurer_id);
        $this->assertSame('ARS Humano', $patient->insurance_provider);

        // Secretaria cannot delete an insurer, doctor can
        $this->actingAs($secretaria)
            ->delete("/billing/insurers/{$senasa->id}")
            ->assertForbidden();

        $this->actingAs($doctor)
            ->delete("/billing/insurers/{$senasa->id}")
            ->assertRedirect();

        $this->assertSoftDeleted('insurers', ['id' => $senasa->id]);
    }
}
