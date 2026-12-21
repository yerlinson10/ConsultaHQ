<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Appointment;
use App\Models\AuditLog;
use App\Models\ClinicalRecord;
use App\Models\DocumentTemplate;
use App\Models\MedicalReport;
use App\Models\Patient;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class RolePolicyTest extends TestCase
{
    use RefreshDatabase;

    private User $doctor;

    private User $secretaria;

    private Patient $patient;

    private Appointment $appointment;

    private Payment $payment;

    private ClinicalRecord $clinicalRecord;

    private MedicalReport $medicalReport;

    private DocumentTemplate $template;

    protected function setUp(): void
    {
        parent::setUp();

        $this->doctor = User::factory()->doctor()->create();
        $this->secretaria = User::factory()->secretaria()->create();

        $this->patient = Patient::create([
            'first_name' => 'María',
            'last_name' => 'González',
            'document_id' => 'V-12345678',
            'phone' => '+34 600 000 001',
        ]);

        $this->appointment = Appointment::create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctor->id,
            'scheduled_at' => now()->addHour(),
            'status' => 'scheduled',
            'reason' => 'Control general',
        ]);

        $this->payment = Payment::create([
            'patient_id' => $this->patient->id,
            'appointment_id' => $this->appointment->id,
            'recorded_by' => $this->secretaria->id,
            'amount_cents' => 5000,
            'currency' => 'USD',
            'method' => 'cash',
            'status' => 'paid',
            'paid_at' => now(),
        ]);

        $this->clinicalRecord = ClinicalRecord::create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctor->id,
            'appointment_id' => $this->appointment->id,
            'chief_complaint' => 'Cefalea tensional',
            'diagnosis' => 'Diagnóstico confidencial de prueba',
            'treatment_plan' => 'Reposo e hidratación',
        ]);

        $this->medicalReport = MedicalReport::create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctor->id,
            'clinical_record_id' => $this->clinicalRecord->id,
            'title' => 'Informe médico confidencial',
            'content' => 'Contenido sensible exclusivo del médico.',
        ]);

        $this->template = DocumentTemplate::create([
            'name' => 'Receta estándar',
            'category' => 'recipe',
            'body' => '<p>Plantilla</p>',
            'is_active' => true,
            'created_by' => $this->doctor->id,
        ]);
    }

    public function test_secretaria_can_manage_operational_resources_but_cannot_delete(): void
    {
        $this->assertTrue(Gate::forUser($this->secretaria)->allows('viewAny', Patient::class));
        $this->assertTrue(Gate::forUser($this->secretaria)->allows('view', $this->patient));
        $this->assertTrue(Gate::forUser($this->secretaria)->allows('create', Patient::class));
        $this->assertTrue(Gate::forUser($this->secretaria)->allows('update', $this->patient));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('delete', $this->patient));

        $this->assertTrue(Gate::forUser($this->secretaria)->allows('viewAny', Appointment::class));
        $this->assertTrue(Gate::forUser($this->secretaria)->allows('create', Appointment::class));
        $this->assertTrue(Gate::forUser($this->secretaria)->allows('markArrived', $this->appointment));
        $this->assertTrue(Gate::forUser($this->secretaria)->allows('cancel', $this->appointment));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('delete', $this->appointment));

        $this->assertTrue(Gate::forUser($this->secretaria)->allows('viewAny', Payment::class));
        $this->assertTrue(Gate::forUser($this->secretaria)->allows('create', Payment::class));
        $this->assertTrue(Gate::forUser($this->secretaria)->allows('update', $this->payment));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('void', $this->payment));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('delete', $this->payment));
    }

    public function test_secretaria_is_strictly_denied_all_clinical_and_audit_policies(): void
    {
        $auditLog = AuditLog::query()->firstOrFail();

        $this->assertFalse(Gate::forUser($this->secretaria)->allows('viewAny', ClinicalRecord::class));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('view', $this->clinicalRecord));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('create', ClinicalRecord::class));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('update', $this->clinicalRecord));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('delete', $this->clinicalRecord));

        $this->assertFalse(Gate::forUser($this->secretaria)->allows('viewAny', MedicalReport::class));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('view', $this->medicalReport));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('create', MedicalReport::class));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('update', $this->medicalReport));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('delete', $this->medicalReport));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('exportPdf', $this->medicalReport));

        $this->assertFalse(Gate::forUser($this->secretaria)->allows('viewAny', DocumentTemplate::class));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('view', $this->template));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('create', DocumentTemplate::class));

        $this->assertFalse(Gate::forUser($this->secretaria)->allows('viewAny', AuditLog::class));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('view', $auditLog));
    }

    public function test_doctor_is_allowed_all_clinical_operational_and_audit_policies(): void
    {
        $auditLog = AuditLog::query()->firstOrFail();

        $this->assertTrue(Gate::forUser($this->doctor)->allows('delete', $this->patient));
        $this->assertTrue(Gate::forUser($this->doctor)->allows('delete', $this->appointment));
        $this->assertTrue(Gate::forUser($this->doctor)->allows('void', $this->payment));

        $this->assertTrue(Gate::forUser($this->doctor)->allows('viewAny', ClinicalRecord::class));
        $this->assertTrue(Gate::forUser($this->doctor)->allows('view', $this->clinicalRecord));
        $this->assertTrue(Gate::forUser($this->doctor)->allows('create', ClinicalRecord::class));

        $this->assertTrue(Gate::forUser($this->doctor)->allows('viewAny', MedicalReport::class));
        $this->assertTrue(Gate::forUser($this->doctor)->allows('exportPdf', $this->medicalReport));

        $this->assertTrue(Gate::forUser($this->doctor)->allows('viewAny', DocumentTemplate::class));
        $this->assertTrue(Gate::forUser($this->doctor)->allows('viewAny', AuditLog::class));
        $this->assertTrue(Gate::forUser($this->doctor)->allows('view', $auditLog));
    }

    public function test_http_routes_enforce_role_restrictions_and_share_inertia_auth_props(): void
    {
        // Secretaria: allowed operational routes
        $this->actingAs($this->secretaria)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard')
                ->where('auth.user.role', UserRole::Secretaria->value)
                ->where('auth.user.can_access_clinical', false)
                ->where('clinicalStats', null));

        $this->actingAs($this->secretaria)->get('/agenda')->assertOk();
        $this->actingAs($this->secretaria)->get('/patients')->assertOk();
        $this->actingAs($this->secretaria)->get('/billing')->assertOk();

        // Secretaria: allowed personal user settings
        $this->actingAs($this->secretaria)->get('/settings/profile')->assertOk();
        $this->actingAs($this->secretaria)->get('/settings/password')->assertOk();
        $this->actingAs($this->secretaria)->get('/settings/two-factor')->assertOk();
        $this->actingAs($this->secretaria)->get('/settings/appearance')->assertOk();

        // Secretaria: strictly blocked from clinical and doctor-only settings routes
        $this->actingAs($this->secretaria)->get('/templates')->assertForbidden();
        $this->actingAs($this->secretaria)->get('/settings/clinic')->assertForbidden();
        $this->actingAs($this->secretaria)->get('/settings/audit')->assertForbidden();

        // Doctor: allowed all routes with clinical flag enabled
        $this->actingAs($this->doctor)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard')
                ->where('auth.user.role', UserRole::Doctor->value)
                ->where('auth.user.can_access_clinical', true)
                ->whereNot('clinicalStats', null));

        $this->actingAs($this->doctor)->get('/agenda')->assertOk();
        $this->actingAs($this->doctor)->get('/patients')->assertOk();
        $this->actingAs($this->doctor)->get('/billing')->assertOk();
        $this->actingAs($this->doctor)->get('/templates')->assertOk();
        $this->actingAs($this->doctor)->get('/settings/profile')->assertOk();
        $this->actingAs($this->doctor)->get('/settings/clinic')->assertOk();
        $this->actingAs($this->doctor)->get('/settings/audit')->assertOk();
    }
}
