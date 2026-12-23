<?php

namespace Tests\Feature;

use App\Enums\AppointmentStatus;
use App\Enums\AuditAction;
use App\Enums\MedicalTemplateType;
use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\MedicalTemplate;
use App\Models\Patient;
use App\Models\Prescription;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ConsultationAndTemplateTest extends TestCase
{
    use RefreshDatabase;

    private User $doctor;

    private User $secretaria;

    private Patient $patient;

    private Appointment $appointment;

    protected function setUp(): void
    {
        parent::setUp();

        $this->doctor = User::factory()->doctor()->create();
        $this->secretaria = User::factory()->secretaria()->create();

        $this->patient = Patient::create([
            'first_name' => 'Valeria',
            'last_name' => 'Mendoza',
            'document_id' => '001-7766554-3',
            'allergies' => ['Penicilina'],
            'background_notes' => 'Asma leve en la infancia',
        ]);

        $this->appointment = Appointment::create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctor->id,
            'scheduled_at' => now(),
            'duration_minutes' => 30,
            'status' => AppointmentStatus::WaitingRoom,
            'waiting_room_arrived_at' => now()->subMinutes(10),
            'reason' => 'Fiebre y tos',
        ]);
    }

    public function test_secretaria_is_strictly_blocked_from_all_clinical_routes_and_policies(): void
    {
        $consultation = Consultation::create([
            'appointment_id' => $this->appointment->id,
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctor->id,
            'chief_complaint' => 'Fiebre',
            'diagnosis' => 'Cuadro viral confidencial',
        ]);

        $prescription = $consultation->prescription()->create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctor->id,
            'notes' => 'Reposo',
        ]);

        $template = MedicalTemplate::create([
            'doctor_id' => $this->doctor->id,
            'type' => MedicalTemplateType::ConsultationNote,
            'name' => 'Plantilla privada',
            'content' => ['diagnosis' => 'Demo'],
        ]);

        // Policies
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('viewAny', Consultation::class));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('view', $consultation));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('create', Consultation::class));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('update', $consultation));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('view', $prescription));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('duplicateLatest', Prescription::class));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('viewAny', MedicalTemplate::class));
        $this->assertFalse(Gate::forUser($this->secretaria)->allows('view', $template));

        // HTTP routes all return 403
        $this->actingAs($this->secretaria)->get("/appointments/{$this->appointment->id}/consultation")->assertForbidden();
        $this->actingAs($this->secretaria)->get("/patients/{$this->patient->id}/consultations/create")->assertForbidden();
        $this->actingAs($this->secretaria)->get("/consultations/{$consultation->id}")->assertForbidden();
        $this->actingAs($this->secretaria)->post('/consultations', [
            'patient_id' => $this->patient->id,
            'chief_complaint' => 'Bloqueado',
        ])->assertForbidden();
        $this->actingAs($this->secretaria)->put("/consultations/{$consultation->id}", [
            'chief_complaint' => 'Bloqueado',
        ])->assertForbidden();
        $this->actingAs($this->secretaria)
            ->postJson("/patients/{$this->patient->id}/prescriptions/duplicate-latest")
            ->assertForbidden();

        $this->actingAs($this->secretaria)->get('/templates')->assertForbidden();
        $this->actingAs($this->secretaria)->post('/templates', [
            'type' => MedicalTemplateType::ConsultationNote->value,
            'name' => 'Intento',
            'content' => ['observations' => 'x'],
        ])->assertForbidden();
        $this->actingAs($this->secretaria)->put("/templates/{$template->id}", [
            'type' => MedicalTemplateType::ConsultationNote->value,
            'name' => 'Intento',
            'content' => ['observations' => 'x'],
        ])->assertForbidden();
        $this->actingAs($this->secretaria)->delete("/templates/{$template->id}")->assertForbidden();
    }

    public function test_doctor_can_create_and_update_consultation_with_prescription_in_one_transaction(): void
    {
        $this->actingAs($this->doctor)
            ->get("/appointments/{$this->appointment->id}/consultation")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Consultations/Workspace')
                ->where('patient.allergies', ['Penicilina'])
                ->where('consultation', null));

        $response = $this->actingAs($this->doctor)->post('/consultations', [
            'appointment_id' => $this->appointment->id,
            'patient_id' => $this->patient->id,
            'chief_complaint' => 'Fiebre de 38.5 °C y tos seca',
            'symptoms' => 'Rinorrea, faringe eritematosa',
            'diagnosis' => 'Faringitis viral aguda',
            'observations' => 'Hidratación oral y signos de alarma explicados.',
            'complete_appointment' => true,
            'prescription_notes' => 'Control en 5 días si persiste fiebre.',
            'prescription_items' => [
                [
                    'medication' => 'Acetaminofén 500 mg',
                    'dosage' => '1 tableta',
                    'frequency' => 'Cada 8 horas',
                    'duration' => '3 días',
                    'instructions' => 'Si fiebre > 38 °C',
                ],
                [
                    'medication' => 'Loratadina 10 mg',
                    'dosage' => '1 tableta',
                    'frequency' => 'Cada 24 horas',
                    'duration' => '5 días',
                    'instructions' => 'Por la noche',
                ],
            ],
        ]);

        $consultation = Consultation::query()->firstOrFail();
        $response->assertRedirect(route('consultations.show', $consultation));

        $this->assertSame(AppointmentStatus::Completed, $this->appointment->refresh()->status);
        $this->assertNotNull($this->appointment->consultation_started_at);
        $this->assertSame(2, $consultation->prescription->items()->count());

        // Update consultation and replace prescription items
        $this->actingAs($this->doctor)->put("/consultations/{$consultation->id}", [
            'chief_complaint' => 'Fiebre y tos seca en mejoría',
            'symptoms' => 'Afebril',
            'diagnosis' => 'Faringitis viral en resolución',
            'observations' => 'Continuar medidas generales.',
            'prescription_notes' => 'Suspender al finalizar síntomas.',
            'prescription_items' => [
                [
                    'medication' => 'Acetaminofén 500 mg',
                    'dosage' => '1 tableta',
                    'frequency' => 'PRN',
                    'duration' => '2 días',
                    'instructions' => 'Solo si hay malestar',
                ],
            ],
        ])->assertRedirect();

        $consultation->refresh();
        $this->assertSame('Faringitis viral en resolución', $consultation->diagnosis);
        $this->assertSame(1, $consultation->prescription->items()->count());
        $this->assertSame('Acetaminofén 500 mg', $consultation->prescription->items()->first()->medication);

        $this->assertDatabaseHas('audit_logs', [
            'auditable_type' => $consultation->getMorphClass(),
            'auditable_id' => $consultation->id,
            'action' => AuditAction::Created->value,
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'auditable_type' => $consultation->getMorphClass(),
            'auditable_id' => $consultation->id,
            'action' => AuditAction::Updated->value,
        ]);
    }

    public function test_consultation_sanitizes_rich_text_diagnosis_and_observations(): void
    {
        $this->actingAs($this->doctor)->post('/consultations', [
            'appointment_id' => $this->appointment->id,
            'patient_id' => $this->patient->id,
            'chief_complaint' => 'Control mensual',
            'diagnosis' => '<p><strong>Hipertensión</strong> leve</p><script>alert(1)</script><p onclick="evil()">Controlar</p>',
            'observations' => '<h3>Plan</h3><ul><li>Dieta baja en sodio</li><li><em>Ejercicio</em> diario</li></ul><p style="color:red">Revisión en 30 días</p>',
        ])->assertRedirect();

        $consultation = Consultation::query()->firstOrFail();

        $this->assertSame(
            '<p><strong>Hipertensión</strong> leve</p><p>Controlar</p>',
            $consultation->diagnosis,
        );
        $this->assertSame(
            '<h3>Plan</h3><ul><li>Dieta baja en sodio</li><li><em>Ejercicio</em> diario</li></ul><p>Revisión en 30 días</p>',
            $consultation->observations,
        );

        // Visually empty HTML is normalized to null
        $this->actingAs($this->doctor)->put("/consultations/{$consultation->id}", [
            'chief_complaint' => 'Control mensual',
            'diagnosis' => '<p><br></p>',
            'observations' => '<p>   </p>',
        ])->assertRedirect();

        $consultation->refresh();
        $this->assertNull($consultation->diagnosis);
        $this->assertNull($consultation->observations);
    }

    public function test_duplicate_latest_prescription_returns_most_recent_items(): void
    {
        $olderConsultation = Consultation::create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctor->id,
            'chief_complaint' => 'Antigua',
            'created_at' => now()->subDays(10),
        ]);
        $olderRx = $olderConsultation->prescription()->create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctor->id,
            'notes' => 'Receta antigua',
        ]);
        $olderRx->items()->create(['medication' => 'Medicamento Antiguo']);

        $latestConsultation = Consultation::create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctor->id,
            'chief_complaint' => 'Reciente',
            'created_at' => now()->subDay(),
        ]);
        $latestRx = $latestConsultation->prescription()->create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctor->id,
            'notes' => 'Tomar con alimentos',
        ]);
        $latestRx->items()->create([
            'medication' => 'Omeprazol 20 mg',
            'dosage' => '1 cápsula',
            'frequency' => 'En ayunas',
            'duration' => '14 días',
            'instructions' => '30 min antes del desayuno',
        ]);

        $this->actingAs($this->doctor)
            ->postJson("/patients/{$this->patient->id}/prescriptions/duplicate-latest")
            ->assertOk()
            ->assertJson([
                'found' => true,
                'notes' => 'Tomar con alimentos',
                'items' => [
                    [
                        'medication' => 'Omeprazol 20 mg',
                        'dosage' => '1 cápsula',
                        'frequency' => 'En ayunas',
                        'duration' => '14 días',
                        'instructions' => '30 min antes del desayuno',
                    ],
                ],
            ]);
    }

    public function test_doctor_has_full_crud_for_medical_templates(): void
    {
        $this->actingAs($this->doctor)->post('/templates', [
            'type' => MedicalTemplateType::PrescriptionCombo->value,
            'name' => 'Combo gastritis',
            'content' => [
                'notes' => 'Dieta blanda',
                'items' => [
                    ['medication' => 'Omeprazol 20 mg', 'dosage' => '1 cáp', 'frequency' => '24 h', 'duration' => '14 días'],
                ],
            ],
        ])->assertRedirect();

        $template = MedicalTemplate::query()->firstOrFail();
        $this->assertSame(MedicalTemplateType::PrescriptionCombo, $template->type);

        $this->actingAs($this->doctor)
            ->get('/templates')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Templates/Index')
                ->has('templates', 1));

        $this->actingAs($this->doctor)->put("/templates/{$template->id}", [
            'type' => MedicalTemplateType::LabOrder->value,
            'name' => 'Perfil metabólico',
            'content' => [
                'studies' => ['Glucemia', 'HbA1c'],
                'instructions' => 'Ayuno de 10 horas',
            ],
        ])->assertRedirect();

        $template->refresh();
        $this->assertSame(MedicalTemplateType::LabOrder, $template->type);
        $this->assertSame('Perfil metabólico', $template->name);

        $this->actingAs($this->doctor)->delete("/templates/{$template->id}")->assertRedirect();
        $this->assertDatabaseMissing('medical_templates', ['id' => $template->id]);
    }

    public function test_doctor_can_expand_and_reduce_lab_studies_catalog(): void
    {
        $this->actingAs($this->doctor)
            ->get("/patients/{$this->patient->id}/consultations/create")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Consultations/Workspace')
                ->where('labStudiesCatalog', User::DEFAULT_LAB_STUDIES));

        $this->actingAs($this->doctor)
            ->putJson('/consultations/lab-studies', [
                'studies' => [
                    '  Hemograma   completo ',
                    'Ferritina sérica',
                    'ferritina sérica',
                    'Vitamina B12',
                ],
            ])
            ->assertOk()
            ->assertJson([
                'studies' => [
                    'Hemograma completo',
                    'Ferritina sérica',
                    'Vitamina B12',
                ],
            ]);

        $this->doctor->refresh();
        $this->assertSame(
            ['Hemograma completo', 'Ferritina sérica', 'Vitamina B12'],
            $this->doctor->labStudiesCatalog(),
        );

        $this->actingAs($this->doctor)
            ->get("/patients/{$this->patient->id}/consultations/create")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Consultations/Workspace')
                ->where('labStudiesCatalog', ['Hemograma completo', 'Ferritina sérica', 'Vitamina B12']));

        $this->actingAs($this->doctor)
            ->putJson('/consultations/lab-studies', ['studies' => []])
            ->assertOk()
            ->assertJson(['studies' => []]);

        $this->doctor->refresh();
        $this->assertSame([], $this->doctor->labStudiesCatalog());
    }

    public function test_secretary_cannot_update_lab_studies_catalog(): void
    {
        $this->actingAs($this->secretaria)
            ->putJson('/consultations/lab-studies', ['studies' => ['Hemograma completo']])
            ->assertForbidden();
    }

    public function test_lab_studies_catalog_validates_payload(): void
    {
        $this->actingAs($this->doctor)
            ->putJson('/consultations/lab-studies', ['studies' => [str_repeat('a', 151)]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['studies.0']);

        $this->actingAs($this->doctor)
            ->putJson('/consultations/lab-studies', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['studies']);
    }
}
