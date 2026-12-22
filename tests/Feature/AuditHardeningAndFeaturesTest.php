<?php

namespace Tests\Feature;

use App\Enums\AppointmentStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\Appointment;
use App\Models\AuditLog;
use App\Models\Consultation;
use App\Models\Insurer;
use App\Models\Patient;
use App\Models\Payment;
use App\Models\User;
use App\Support\RichText;
use App\Support\RichTextSanitizer;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AuditHardeningAndFeaturesTest extends TestCase
{
    use RefreshDatabase;

    public function test_rich_text_sanitizer_and_plain_text_neutralize_xss(): void
    {
        $dirty = '<p>Diagnóstico <strong onclick="alert(1)">agudo</strong></p><script>alert("xss")</script><img src=x onerror=alert(2)>';

        $cleanHtml = RichTextSanitizer::toHtml($dirty);
        $plain = RichText::plainText($dirty);

        $this->assertStringNotContainsString('<script', $cleanHtml);
        $this->assertStringNotContainsString('onclick', $cleanHtml);
        $this->assertStringNotContainsString('onerror', $cleanHtml);
        $this->assertStringContainsString('<strong>agudo</strong>', $cleanHtml);
        $this->assertStringNotContainsString('alert(', $plain);
        $this->assertStringContainsString('Diagnóstico agudo', $plain);
    }

    public function test_deactivated_user_is_blocked_by_active_middleware(): void
    {
        $doctor = User::factory()->doctor()->create(['is_active' => true]);

        $this->actingAs($doctor)->get('/dashboard')->assertOk();

        $doctor->update(['is_active' => false]);

        $this->actingAs($doctor)
            ->get('/dashboard')
            ->assertRedirect(route('login'));
    }

    public function test_sensitive_user_secrets_are_excluded_from_audit_logs(): void
    {
        $doctor = User::factory()->doctor()->create();

        $this->actingAs($doctor);

        $doctor->forceFill([
            'calendar_feed_token' => 'secret-feed-token-1234567890',
            'two_factor_secret' => 'JBSWY3DPEHPK3PXP',
            'two_factor_recovery_codes' => ['ABCD-1234', 'EFGH-5678'],
            'specialty' => 'Cardiología',
        ])->save();

        $log = AuditLog::query()
            ->where('auditable_type', User::class)
            ->where('auditable_id', $doctor->id)
            ->latest('id')
            ->first();

        $this->assertNotNull($log);
        $newValues = $log->new_values ?? [];
        $this->assertArrayNotHasKey('calendar_feed_token', $newValues);
        $this->assertArrayNotHasKey('two_factor_secret', $newValues);
        $this->assertArrayNotHasKey('two_factor_recovery_codes', $newValues);
        $this->assertSame('Cardiología', $newValues['specialty'] ?? null);
    }

    public function test_secretaria_cannot_reactivate_inactive_insurer_or_access_consultation_billing_link(): void
    {
        $doctor = User::factory()->doctor()->create();
        $secretaria = User::factory()->secretaria()->create();
        $patient = Patient::query()->create([
            'first_name' => 'Carlos',
            'last_name' => 'Méndez',
            'document_id' => '001-0000001-1',
        ]);

        $inactiveInsurer = Insurer::query()->create([
            'name' => 'ARS Privada Inactiva',
            'is_active' => false,
        ]);

        $this->actingAs($secretaria)
            ->postJson('/billing/insurers/quick', ['name' => 'ARS Privada Inactiva'])
            ->assertForbidden();

        $inactiveInsurer->refresh();
        $this->assertFalse($inactiveInsurer->is_active);

        $consultation = Consultation::query()->create([
            'patient_id' => $patient->id,
            'doctor_id' => $doctor->id,
            'chief_complaint' => 'CONFIDENCIAL: depresión severa',
            'fee_cents' => 250000,
            'currency' => 'DOP',
        ]);

        $this->actingAs($secretaria)
            ->get("/billing?consultation_id={$consultation->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Billing')
                ->where('preselectedCharge', null)
                ->where('pendingCharges.0.concept', 'Consulta médica'),
            );
    }

    public function test_billing_separates_multi_currency_totals_exports_csv_and_tracks_ars_claims(): void
    {
        $doctor = User::factory()->doctor()->create(['default_currency' => 'DOP']);
        $patient = Patient::query()->create([
            'first_name' => 'Carlos',
            'last_name' => 'Méndez',
            'document_id' => '001-0000001-1',
        ]);
        $insurer = Insurer::query()->create(['name' => 'ARS Humano', 'is_active' => true]);

        $dopPayment = Payment::query()->create([
            'receipt_number' => 'REC-2026-0001',
            'patient_id' => $patient->id,
            'recorded_by' => $doctor->id,
            'insurer_id' => $insurer->id,
            'concept' => 'Consulta DOP',
            'subtotal_cents' => 300000,
            'discount_cents' => 0,
            'insurance_coverage_cents' => 100000,
            'amount_cents' => 200000,
            'currency' => 'DOP',
            'method' => PaymentMethod::Cash,
            'status' => PaymentStatus::Paid,
            'ars_claim_status' => 'pending',
            'paid_at' => now(),
        ]);

        Payment::query()->create([
            'receipt_number' => 'REC-2026-0002',
            'patient_id' => $patient->id,
            'recorded_by' => $doctor->id,
            'concept' => 'Consulta USD',
            'subtotal_cents' => 10000,
            'discount_cents' => 0,
            'insurance_coverage_cents' => 0,
            'amount_cents' => 10000,
            'currency' => 'USD',
            'method' => PaymentMethod::Card,
            'status' => PaymentStatus::Paid,
            'paid_at' => now(),
        ]);

        $this->actingAs($doctor)
            ->get('/billing')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Billing')
                ->where('summary.today_total_cents', 200000)
                ->has('summary.today_by_currency', 2)
                ->has('arsClaims', 1),
            );

        $csvResponse = $this->actingAs($doctor)->get('/billing/export/csv');
        $csvResponse->assertOk();
        $csvContent = $csvResponse->streamedContent();
        $this->assertStringContainsString('REC-2026-0001', $csvContent);
        $this->assertStringContainsString('REC-2026-0002', $csvContent);

        $this->actingAs($doctor)
            ->patch("/billing/payments/{$dopPayment->id}/ars-claim", [
                'ars_claim_status' => 'paid',
            ])
            ->assertRedirect();

        $dopPayment->refresh();
        $this->assertSame('paid', $dopPayment->ars_claim_status);
        $this->assertNotNull($dopPayment->ars_paid_at);
    }

    public function test_consultation_vitals_cie10_signing_locks_edits_and_allows_addenda(): void
    {
        $doctor = User::factory()->doctor()->create();
        $patient = Patient::query()->create([
            'first_name' => 'Carlos',
            'last_name' => 'Méndez',
            'document_id' => '001-0000001-1',
        ]);

        $this->actingAs($doctor)
            ->post('/consultations', [
                'patient_id' => $patient->id,
                'chief_complaint' => 'Cefalea occipital',
                'symptoms' => 'Presión arterial elevada',
                'vital_signs' => [
                    'bp_systolic' => 145,
                    'bp_diastolic' => 92,
                    'heart_rate' => 78,
                    'weight_kg' => 80,
                    'height_cm' => 175,
                ],
                'cie10_codes' => [
                    ['code' => 'I10', 'description' => 'Hipertensión esencial (primaria)'],
                ],
                'diagnosis' => '<p>Hipertensión arterial</p>',
                'observations' => '<p>Control en 15 días</p>',
            ])
            ->assertRedirect();

        $consultation = Consultation::query()->latest('id')->firstOrFail();
        $this->assertSame(145, $consultation->vital_signs['bp_systolic']);
        $this->assertSame(26.1, $consultation->vital_signs['bmi']);
        $this->assertSame('I10', $consultation->cie10_codes[0]['code']);

        // Sign and lock consultation
        $this->actingAs($doctor)
            ->post("/consultations/{$consultation->id}/sign")
            ->assertRedirect();

        $consultation->refresh();
        $this->assertTrue($consultation->isSigned());
        $this->assertSame($doctor->id, $consultation->signed_by);

        // Subsequent update is rejected
        $this->actingAs($doctor)
            ->put("/consultations/{$consultation->id}", [
                'patient_id' => $patient->id,
                'chief_complaint' => 'Intento de alteración retroactiva',
            ])
            ->assertRedirect()
            ->assertSessionHas('error');

        $consultation->refresh();
        $this->assertSame('Cefalea occipital', $consultation->chief_complaint);

        // Append immutable addendum
        $this->actingAs($doctor)
            ->post("/consultations/{$consultation->id}/addenda", [
                'note' => 'Paciente llamó reportando mejoría con Losartán.',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $consultation->refresh();
        $this->assertCount(1, $consultation->addenda);
        $this->assertSame($doctor->name, $consultation->addenda[0]['author_name']);
    }

    public function test_doctor_can_manage_team_members_and_secretaria_is_forbidden(): void
    {
        $doctor = User::factory()->doctor()->create();
        $secretaria = User::factory()->secretaria()->create();

        $this->actingAs($secretaria)->get('/settings/team')->assertForbidden();

        $this->actingAs($doctor)
            ->get('/settings/team')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Settings/Team'));

        $this->actingAs($doctor)
            ->post('/settings/team', [
                'name' => 'Ana Recepción',
                'email' => 'ana@consultahq.test',
                'role' => UserRole::Secretaria->value,
                'password' => 'ClaveSegura123',
            ])
            ->assertRedirect();

        $created = User::query()->where('email', 'ana@consultahq.test')->firstOrFail();
        $this->assertTrue($created->is_active);
        $this->assertSame(UserRole::Secretaria, $created->role);

        // Deactivate created member
        $this->actingAs($doctor)
            ->patch("/settings/team/{$created->id}/toggle-active")
            ->assertRedirect();

        $this->assertFalse($created->fresh()->is_active);

        // Doctor cannot deactivate themselves
        $this->actingAs($doctor)
            ->patch("/settings/team/{$doctor->id}/toggle-active")
            ->assertRedirect()
            ->assertSessionHas('error');

        $this->assertTrue($doctor->fresh()->is_active);
    }

    public function test_schedule_breaks_blocked_dates_day_slots_patient_search_and_appointment_confirmation(): void
    {
        $doctor = User::factory()->doctor()->create([
            'consultation_schedule' => [
                'slot_minutes' => 30,
                'days' => [
                    '1' => ['enabled' => true, 'start' => '08:00', 'end' => '17:00', 'break_start' => '12:00', 'break_end' => '14:00'],
                    '2' => ['enabled' => true, 'start' => '08:00', 'end' => '17:00', 'break_start' => null, 'break_end' => null],
                    '3' => ['enabled' => true, 'start' => '08:00', 'end' => '17:00', 'break_start' => null, 'break_end' => null],
                    '4' => ['enabled' => true, 'start' => '08:00', 'end' => '17:00', 'break_start' => null, 'break_end' => null],
                    '5' => ['enabled' => true, 'start' => '08:00', 'end' => '17:00', 'break_start' => null, 'break_end' => null],
                    '6' => ['enabled' => false, 'start' => '08:00', 'end' => '13:00', 'break_start' => null, 'break_end' => null],
                    '7' => ['enabled' => false, 'start' => '08:00', 'end' => '13:00', 'break_start' => null, 'break_end' => null],
                ],
            ],
            'schedule_blocked_dates' => [
                ['date' => '2027-01-12', 'reason' => 'Congreso médico'],
            ],
        ]);
        $patient = Patient::query()->create([
            'first_name' => 'Valentina',
            'last_name' => 'Rojas',
            'document_id' => '001-0000009-9',
        ]);

        // Next Monday inside lunch break (12:30) should be rejected
        $mondayBreak = Carbon::parse('2027-01-11 12:30:00');
        $this->actingAs($doctor)
            ->post('/appointments', [
                'patient_id' => $patient->id,
                'doctor_id' => $doctor->id,
                'scheduled_at' => $mondayBreak->format('Y-m-d\TH:i:s'),
                'duration_minutes' => 30,
            ])
            ->assertSessionHasErrors('scheduled_at');

        // Blocked holiday date (Tuesday 2027-01-12) should be rejected
        $this->actingAs($doctor)
            ->post('/appointments', [
                'patient_id' => $patient->id,
                'doctor_id' => $doctor->id,
                'scheduled_at' => '2027-01-12T09:00:00',
                'duration_minutes' => 30,
            ])
            ->assertSessionHasErrors('scheduled_at');

        // Valid morning slot succeeds
        $this->actingAs($doctor)
            ->post('/appointments', [
                'patient_id' => $patient->id,
                'doctor_id' => $doctor->id,
                'scheduled_at' => '2027-01-11T09:00:00',
                'duration_minutes' => 30,
                'reason' => 'Chequeo',
            ])
            ->assertRedirect();

        $appointment = Appointment::query()->latest('id')->firstOrFail();

        // Day slots endpoint returns the occupied slot
        $this->actingAs($doctor)
            ->getJson("/agenda/day-slots?date=2027-01-11&doctor_id={$doctor->id}")
            ->assertOk()
            ->assertJsonCount(1, 'slots');

        // Patient async search returns Valentina
        $this->actingAs($doctor)
            ->getJson('/patients/search?q=Valentina')
            ->assertOk()
            ->assertJsonPath('patients.0.id', $patient->id);

        // Public 1-click appointment confirmation works without login using auto-generated token
        $this->assertNotEmpty($appointment->confirmation_token);
        $this->get("/appointments/confirm/{$appointment->confirmation_token}")
            ->assertOk()
            ->assertSee('Cita confirmada');

        $appointment->refresh();
        $this->assertSame(AppointmentStatus::Confirmed, $appointment->status);
        $this->assertNotNull($appointment->confirmed_at);

        // Forgot password page is accessible to guests
        auth()->logout();
        $this->get('/forgot-password')->assertOk();
    }
}
