<?php

namespace Tests\Feature;

use App\Enums\AppointmentStatus;
use App\Enums\UserRole;
use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\Patient;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PatientGeneralReportTest extends TestCase
{
    use RefreshDatabase;

    private User $doctorA;

    private User $doctorB;

    private User $secretaria;

    private Patient $patient;

    protected function setUp(): void
    {
        parent::setUp();

        $this->doctorA = User::factory()->create([
            'name' => 'Dra. Ana López',
            'role' => UserRole::Doctor,
            'is_active' => true,
        ]);

        $this->doctorB = User::factory()->create([
            'name' => 'Dr. Carlos Méndez',
            'role' => UserRole::Doctor,
            'is_active' => true,
        ]);

        $this->secretaria = User::factory()->create([
            'name' => 'Laura Recepción',
            'role' => UserRole::Secretaria,
            'is_active' => true,
        ]);

        $this->patient = Patient::query()->create([
            'first_name' => 'Sofía',
            'last_name' => 'Ramírez',
            'document_id' => '001-9988776-1',
            'general_report' => 'Resumen manual inicial de la paciente.',
            'general_report_version' => 1,
        ]);
    }

    public function test_sync_never_erases_existing_manual_report_and_only_appends_pending_consultations(): void
    {
        $consultation = Consultation::query()->create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctorA->id,
            'chief_complaint' => 'Dolor de cabeza persistente',
            'diagnosis' => '<p>Migraña sin aura</p>',
            'observations' => '<p>Iniciar profilaxis y control en 15 días.</p>',
        ]);

        $this->actingAs($this->doctorA)
            ->post("/patients/{$this->patient->id}/general-report/sync")
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->patient->refresh();
        $consultation->refresh();

        $this->assertNotNull($consultation->general_report_synced_at);
        $this->assertSame(2, $this->patient->general_report_version);
        $this->assertStringContainsString('Resumen manual inicial de la paciente.', $this->patient->general_report);
        $this->assertStringContainsString('Dolor de cabeza persistente', $this->patient->general_report);
        $this->assertStringContainsString('Migraña sin aura', $this->patient->general_report);

        // Syncing again must not duplicate the consultation or bump the version.
        $reportAfterFirstSync = $this->patient->general_report;

        $this->actingAs($this->doctorA)
            ->post("/patients/{$this->patient->id}/general-report/sync")
            ->assertRedirect();

        $this->patient->refresh();
        $this->assertSame(2, $this->patient->general_report_version);
        $this->assertSame($reportAfterFirstSync, $this->patient->general_report);
    }

    public function test_consultation_appends_automatically_only_when_closed(): void
    {
        $appointment = Appointment::query()->create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctorA->id,
            'scheduled_at' => now()->addHour(),
            'duration_minutes' => 30,
            'status' => AppointmentStatus::InConsultation,
            'reason' => 'Control hipertensión',
            'created_by' => $this->secretaria->id,
        ]);

        // Save draft without closing appointment -> should NOT append to general report yet.
        $this->actingAs($this->doctorA)
            ->post('/consultations', [
                'appointment_id' => $appointment->id,
                'patient_id' => $this->patient->id,
                'chief_complaint' => 'Control mensual de presión',
                'diagnosis' => '<p>Hipertensión controlada</p>',
                'observations' => '<p>PA 120/80 mmHg</p>',
                'complete_appointment' => false,
            ])
            ->assertRedirect();

        $consultation = Consultation::query()->firstOrFail();
        $this->patient->refresh();

        $this->assertNull($consultation->general_report_synced_at);
        $this->assertSame('Resumen manual inicial de la paciente.', $this->patient->general_report);
        $this->assertSame(1, $this->patient->general_report_version);

        // Now close the consultation -> must automatically append without erasing existing text.
        $this->actingAs($this->doctorA)
            ->put("/consultations/{$consultation->id}", [
                'chief_complaint' => 'Control mensual de presión',
                'diagnosis' => '<p>Hipertensión arterial controlada</p>',
                'observations' => '<p>Continuar losartán 50 mg diarios.</p>',
                'complete_appointment' => true,
            ])
            ->assertRedirect();

        $this->patient->refresh();
        $consultation->refresh();

        $this->assertSame(AppointmentStatus::Completed, $appointment->refresh()->status);
        $this->assertNotNull($consultation->general_report_synced_at);
        $this->assertSame(2, $this->patient->general_report_version);
        $this->assertStringContainsString('Resumen manual inicial de la paciente.', $this->patient->general_report);
        $this->assertStringContainsString('Hipertensión arterial controlada', $this->patient->general_report);
        $this->assertStringContainsString('Continuar losartán 50 mg diarios.', $this->patient->general_report);

        // Re-submitting update with complete_appointment=true must not duplicate the entry.
        $reportOnceClosed = $this->patient->general_report;

        $this->actingAs($this->doctorA)
            ->put("/consultations/{$consultation->id}", [
                'chief_complaint' => 'Control mensual de presión',
                'diagnosis' => '<p>Hipertensión arterial controlada</p>',
                'observations' => '<p>Continuar losartán 50 mg diarios.</p>',
                'complete_appointment' => true,
            ])
            ->assertRedirect();

        $this->assertSame($reportOnceClosed, $this->patient->refresh()->general_report);
    }

    public function test_closing_appointment_from_agenda_by_secretaria_appends_consultation_safely(): void
    {
        $appointment = Appointment::query()->create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctorA->id,
            'scheduled_at' => now()->addHour(),
            'duration_minutes' => 30,
            'status' => AppointmentStatus::InConsultation,
            'reason' => 'Seguimiento',
            'created_by' => $this->secretaria->id,
        ]);

        $consultation = Consultation::query()->create([
            'appointment_id' => $appointment->id,
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctorA->id,
            'chief_complaint' => 'Chequeo postoperatorio',
            'diagnosis' => '<p>Evolución favorable</p>',
            'observations' => '<p>Retiro de puntos sin complicaciones.</p>',
        ]);

        // Secretaria marks appointment as Completed in Agenda.
        $this->actingAs($this->secretaria)
            ->patch("/appointments/{$appointment->id}/status", [
                'status' => AppointmentStatus::Completed->value,
            ])
            ->assertRedirect();

        $this->patient->refresh();
        $consultation->refresh();

        $this->assertNotNull($consultation->general_report_synced_at);
        $this->assertSame(2, $this->patient->general_report_version);
        $this->assertSame($this->secretaria->id, $this->patient->general_report_updated_by);
        $this->assertStringContainsString('Resumen manual inicial de la paciente.', $this->patient->general_report);
        $this->assertStringContainsString('Chequeo postoperatorio', $this->patient->general_report);
    }

    public function test_concurrent_manual_edits_by_two_doctors_detect_conflict_and_prevent_overwrite(): void
    {
        // Both Doctor A and Doctor B loaded version 1.
        // Doctor A saves first -> version becomes 2.
        $this->actingAs($this->doctorA)
            ->put("/patients/{$this->patient->id}/general-report", [
                'general_report' => "Resumen manual inicial de la paciente.\nNota agregada por Dra. Ana.",
                'general_report_version' => 1,
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->patient->refresh();
        $this->assertSame(2, $this->patient->general_report_version);

        // Doctor B submits stale version 1 -> must fail with conflict and preserve Doctor A's edit.
        $this->actingAs($this->doctorB)
            ->put("/patients/{$this->patient->id}/general-report", [
                'general_report' => "Resumen manual inicial de la paciente.\nNota agregada por Dr. Carlos.",
                'general_report_version' => 1,
            ])
            ->assertRedirect()
            ->assertSessionHasErrors('general_report_conflict');

        $this->patient->refresh();
        $this->assertSame(2, $this->patient->general_report_version);
        $this->assertStringContainsString('Nota agregada por Dra. Ana.', $this->patient->general_report);
        $this->assertStringNotContainsString('Nota agregada por Dr. Carlos.', $this->patient->general_report);

        // Doctor B merges and saves with latest version 2 -> succeeds.
        $this->actingAs($this->doctorB)
            ->put("/patients/{$this->patient->id}/general-report", [
                'general_report' => "Resumen manual inicial de la paciente.\nNota agregada por Dra. Ana.\nNota agregada por Dr. Carlos.",
                'general_report_version' => 2,
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->patient->refresh();
        $this->assertSame(3, $this->patient->general_report_version);
        $this->assertStringContainsString('Nota agregada por Dra. Ana.', $this->patient->general_report);
        $this->assertStringContainsString('Nota agregada por Dr. Carlos.', $this->patient->general_report);
    }

    public function test_closing_consultation_while_doctor_is_editing_report_blocks_stale_overwrite(): void
    {
        // Doctor A has the report open at version 1.
        $staleVersion = $this->patient->general_report_version;

        // Meanwhile, an appointment is closed and appends a consultation (bumping version to 2).
        $appointment = Appointment::query()->create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctorB->id,
            'scheduled_at' => now()->addHour(),
            'duration_minutes' => 30,
            'status' => AppointmentStatus::InConsultation,
            'reason' => 'Urgencia menor',
            'created_by' => $this->secretaria->id,
        ]);

        $this->actingAs($this->doctorB)
            ->post('/consultations', [
                'appointment_id' => $appointment->id,
                'patient_id' => $this->patient->id,
                'chief_complaint' => 'Esguince de tobillo',
                'diagnosis' => '<p>Esguince grado I</p>',
                'observations' => '<p>Reposo y hielo local.</p>',
                'complete_appointment' => true,
            ])
            ->assertRedirect();

        $this->assertSame(2, $this->patient->refresh()->general_report_version);

        // Doctor A now tries to save their edit using staleVersion = 1.
        $this->actingAs($this->doctorA)
            ->put("/patients/{$this->patient->id}/general-report", [
                'general_report' => "Resumen manual inicial de la paciente.\nEdición manual de Dra. Ana.",
                'general_report_version' => $staleVersion,
            ])
            ->assertRedirect()
            ->assertSessionHasErrors('general_report_conflict');

        // The consultation closed by Doctor B MUST still be intact in the report.
        $this->patient->refresh();
        $this->assertSame(2, $this->patient->general_report_version);
        $this->assertStringContainsString('Esguince de tobillo', $this->patient->general_report);
        $this->assertStringContainsString('Esguince grado I', $this->patient->general_report);
    }

    public function test_multiple_consultations_closing_preserve_all_entries(): void
    {
        $appointment1 = Appointment::query()->create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctorA->id,
            'scheduled_at' => now()->addHour(),
            'duration_minutes' => 30,
            'status' => AppointmentStatus::InConsultation,
            'reason' => 'Consulta 1',
            'created_by' => $this->secretaria->id,
        ]);

        $appointment2 = Appointment::query()->create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctorB->id,
            'scheduled_at' => now()->addHours(2),
            'duration_minutes' => 30,
            'status' => AppointmentStatus::InConsultation,
            'reason' => 'Consulta 2',
            'created_by' => $this->secretaria->id,
        ]);

        $this->actingAs($this->doctorA)->post('/consultations', [
            'appointment_id' => $appointment1->id,
            'patient_id' => $this->patient->id,
            'chief_complaint' => 'Evaluación cardiológica',
            'diagnosis' => '<p>Ritmo sinusal normal</p>',
            'complete_appointment' => true,
        ])->assertRedirect();

        $this->actingAs($this->doctorB)->post('/consultations', [
            'appointment_id' => $appointment2->id,
            'patient_id' => $this->patient->id,
            'chief_complaint' => 'Evaluación dermatológica',
            'diagnosis' => '<p>Dermatitis leve</p>',
            'complete_appointment' => true,
        ])->assertRedirect();

        $this->patient->refresh();

        $this->assertSame(3, $this->patient->general_report_version);
        $this->assertStringContainsString('Resumen manual inicial de la paciente.', $this->patient->general_report);
        $this->assertStringContainsString('Evaluación cardiológica', $this->patient->general_report);
        $this->assertStringContainsString('Evaluación dermatológica', $this->patient->general_report);
    }

    public function test_standalone_consultation_without_appointment_appends_automatically(): void
    {
        $this->actingAs($this->doctorA)
            ->post('/consultations', [
                'patient_id' => $this->patient->id,
                'chief_complaint' => 'Consulta espontánea',
                'diagnosis' => '<p>Resfriado común</p>',
                'observations' => '<p>Reposo e hidratación.</p>',
            ])
            ->assertRedirect();

        $consultation = Consultation::query()->firstOrFail();
        $this->patient->refresh();

        $this->assertNotNull($consultation->general_report_synced_at);
        $this->assertSame(2, $this->patient->general_report_version);
        $this->assertStringContainsString('Resumen manual inicial de la paciente.', $this->patient->general_report);
        $this->assertStringContainsString('Consulta espontánea', $this->patient->general_report);
    }

    public function test_rich_text_from_consultation_and_manual_edits_is_preserved_and_sanitized(): void
    {
        $this->actingAs($this->doctorA)
            ->put("/patients/{$this->patient->id}/general-report", [
                'general_report' => '<h3>Antecedentes clave</h3><p>Paciente con <strong>asma leve</strong>.</p><script>alert(1)</script>',
                'general_report_version' => 1,
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->patient->refresh();
        $this->assertStringContainsString('<h3>Antecedentes clave</h3>', $this->patient->general_report);
        $this->assertStringContainsString('<strong>asma leve</strong>', $this->patient->general_report);
        $this->assertStringNotContainsString('<script>', $this->patient->general_report);

        // Close a consultation containing rich formatting (bold, italic, bullet list, blockquote).
        $this->actingAs($this->doctorA)
            ->post('/consultations', [
                'patient_id' => $this->patient->id,
                'chief_complaint' => 'Control respiratorio',
                'diagnosis' => '<p><strong>Asma controlada</strong> con <em>buena evolución</em></p>',
                'observations' => '<ul><li>Continuar inhalador de rescate</li><li>Control en 30 días</li></ul><blockquote>Sin crisis nocturnas.</blockquote>',
            ])
            ->assertRedirect();

        $this->patient->refresh();

        $this->assertStringContainsString('<h3>Antecedentes clave</h3>', $this->patient->general_report);
        $this->assertStringContainsString('<hr><h3>Consulta del ', $this->patient->general_report);
        $this->assertStringContainsString('<strong>Asma controlada</strong>', $this->patient->general_report);
        $this->assertStringContainsString('<em>buena evolución</em>', $this->patient->general_report);
        $this->assertStringContainsString('<ul><li>Continuar inhalador de rescate</li><li>Control en 30 días</li></ul>', $this->patient->general_report);
        $this->assertStringContainsString('<blockquote>Sin crisis nocturnas.</blockquote>', $this->patient->general_report);

        // Patient show page must deliver the sanitized HTML (not stripped plain text).
        $this->actingAs($this->doctorA)
            ->get("/patients/{$this->patient->id}")
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('patient.general_report', $this->patient->general_report));
    }

    public function test_doctor_can_reappend_previously_synced_consultation_at_any_time(): void
    {
        $this->actingAs($this->doctorA)
            ->post('/consultations', [
                'patient_id' => $this->patient->id,
                'chief_complaint' => 'Evaluación inicial importante',
                'diagnosis' => '<p><strong>Diagnóstico original</strong></p>',
                'observations' => '<ul><li>Hallazgo inicial A</li><li>Hallazgo inicial B</li></ul>',
            ])
            ->assertRedirect();

        $consultation = Consultation::query()->firstOrFail();
        $this->assertNotNull($consultation->general_report_synced_at);

        // Doctor accidentally deletes parts of that consultation from the general report.
        $this->patient->refresh();
        $this->actingAs($this->doctorA)
            ->put("/patients/{$this->patient->id}/general-report", [
                'general_report' => '<p>Nota manual que quiero conservar.</p>',
                'general_report_version' => $this->patient->general_report_version,
            ])
            ->assertRedirect();

        $this->patient->refresh();
        $versionBeforeReappend = $this->patient->general_report_version;
        $this->assertStringNotContainsString('Hallazgo inicial A', $this->patient->general_report);

        // Doctor brings back the consultation at any time via the re-append endpoint.
        $this->actingAs($this->doctorA)
            ->post("/patients/{$this->patient->id}/general-report/consultations/{$consultation->id}/append")
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->patient->refresh();
        $this->assertSame($versionBeforeReappend + 1, $this->patient->general_report_version);
        $this->assertStringContainsString('Nota manual que quiero conservar.', $this->patient->general_report);
        $this->assertStringContainsString('Evaluación inicial importante', $this->patient->general_report);
        $this->assertStringContainsString('<strong>Diagnóstico original</strong>', $this->patient->general_report);
        $this->assertStringContainsString('<ul><li>Hallazgo inicial A</li><li>Hallazgo inicial B</li></ul>', $this->patient->general_report);

        // Secretaria must be forbidden.
        $this->actingAs($this->secretaria)
            ->post("/patients/{$this->patient->id}/general-report/consultations/{$consultation->id}/append")
            ->assertForbidden();

        // Consultation belonging to another patient must return 404.
        $otherPatient = Patient::query()->create([
            'first_name' => 'Pedro',
            'last_name' => 'Gómez',
            'document_id' => '001-1122334-5',
        ]);
        $this->actingAs($this->doctorA)
            ->post("/patients/{$otherPatient->id}/general-report/consultations/{$consultation->id}/append")
            ->assertNotFound();
    }
}
