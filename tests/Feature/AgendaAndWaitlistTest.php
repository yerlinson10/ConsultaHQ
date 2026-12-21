<?php

namespace Tests\Feature;

use App\Enums\AppointmentStatus;
use App\Enums\AuditAction;
use App\Enums\WaitlistStatus;
use App\Models\Appointment;
use App\Models\Patient;
use App\Models\User;
use App\Models\WaitlistEntry;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AgendaAndWaitlistTest extends TestCase
{
    use RefreshDatabase;

    private User $doctor;

    private User $otherDoctor;

    private User $secretaria;

    private Patient $patientA;

    private Patient $patientB;

    protected function setUp(): void
    {
        parent::setUp();

        $this->doctor = User::factory()->doctor()->create();
        $this->otherDoctor = User::factory()->doctor()->create();
        $this->secretaria = User::factory()->secretaria()->create();

        $this->patientA = Patient::create([
            'first_name' => 'Elena',
            'last_name' => 'Torres',
            'document_id' => '001-1112223-4',
        ]);

        $this->patientB = Patient::create([
            'first_name' => 'Miguel',
            'last_name' => 'Castro',
            'document_id' => '001-4445556-7',
        ]);
    }

    public function test_daily_and_weekly_agenda_views_return_expected_appointments_and_waiting_room(): void
    {
        $day = Carbon::parse('2026-12-22 09:00:00');

        Appointment::create([
            'patient_id' => $this->patientA->id,
            'doctor_id' => $this->doctor->id,
            'scheduled_at' => $day,
            'duration_minutes' => 30,
            'status' => AppointmentStatus::WaitingRoom,
            'waiting_room_arrived_at' => $day->copy()->subMinutes(10),
        ]);

        Appointment::create([
            'patient_id' => $this->patientB->id,
            'doctor_id' => $this->doctor->id,
            'scheduled_at' => $day->copy()->addDays(2)->setTime(11, 0),
            'duration_minutes' => 30,
            'status' => AppointmentStatus::Confirmed,
        ]);

        // Daily view only shows Tuesday's appointment
        $this->actingAs($this->secretaria)
            ->get('/agenda?view=day&date=2026-12-22')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Agenda/Index')
                ->where('view', 'day')
                ->has('appointments', 1)
                ->has('waitingRoom', 1));

        // Weekly view shows both
        $this->actingAs($this->secretaria)
            ->get('/agenda?view=week&date=2026-12-22')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Agenda/Index')
                ->where('view', 'week')
                ->has('appointments', 2)
                ->has('waitingRoom', 1));
    }

    public function test_prevents_overlapping_appointments_for_same_doctor_but_allows_other_doctor_or_cancelled(): void
    {
        $this->actingAs($this->secretaria)
            ->post('/appointments', [
                'patient_id' => $this->patientA->id,
                'doctor_id' => $this->doctor->id,
                'scheduled_at' => '2026-12-23 10:00:00',
                'duration_minutes' => 30,
                'reason' => 'Consulta inicial',
            ])
            ->assertRedirect();

        $first = Appointment::query()->firstOrFail();
        $this->assertSame($this->secretaria->id, $first->created_by);

        // Exact overlap same doctor -> rejected
        $this->actingAs($this->secretaria)
            ->post('/appointments', [
                'patient_id' => $this->patientB->id,
                'doctor_id' => $this->doctor->id,
                'scheduled_at' => '2026-12-23 10:15:00',
                'duration_minutes' => 30,
            ])
            ->assertSessionHasErrors('scheduled_at');

        // Back-to-back (10:30) same doctor -> allowed
        $this->actingAs($this->secretaria)
            ->post('/appointments', [
                'patient_id' => $this->patientB->id,
                'doctor_id' => $this->doctor->id,
                'scheduled_at' => '2026-12-23 10:30:00',
                'duration_minutes' => 30,
            ])
            ->assertRedirect();

        // Same time (10:00) DIFFERENT doctor -> allowed
        $this->actingAs($this->secretaria)
            ->post('/appointments', [
                'patient_id' => $this->patientB->id,
                'doctor_id' => $this->otherDoctor->id,
                'scheduled_at' => '2026-12-23 10:00:00',
                'duration_minutes' => 30,
            ])
            ->assertRedirect();

        // Rescheduling second appointment into first's slot -> rejected
        $second = Appointment::query()
            ->where('doctor_id', $this->doctor->id)
            ->whereKeyNot($first->id)
            ->firstOrFail();

        $this->actingAs($this->secretaria)
            ->put("/appointments/{$second->id}/reschedule", [
                'scheduled_at' => '2026-12-23 10:10:00',
                'duration_minutes' => 30,
            ])
            ->assertSessionHasErrors('scheduled_at');

        // Cancel first appointment -> its slot becomes available
        $this->actingAs($this->secretaria)
            ->patch("/appointments/{$first->id}/status", [
                'status' => AppointmentStatus::Cancelled->value,
            ])
            ->assertRedirect();

        $this->actingAs($this->secretaria)
            ->put("/appointments/{$second->id}/reschedule", [
                'scheduled_at' => '2026-12-23 10:00:00',
                'duration_minutes' => 30,
            ])
            ->assertRedirect();

        $this->assertSame('2026-12-23 10:00', $second->refresh()->scheduled_at->format('Y-m-d H:i'));

        // Serialized scheduled_at must be a naive wall-clock string (no UTC offset) so
        // browsers in negative/positive timezones never shift the appointment hour.
        $this->actingAs($this->secretaria)
            ->get('/agenda?view=day&date=2026-12-23')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('appointments.0.scheduled_at', '2026-12-23T10:00:00'));
    }

    public function test_status_transitions_set_waiting_room_and_consultation_timestamps_automatically(): void
    {
        $appointment = Appointment::create([
            'patient_id' => $this->patientA->id,
            'doctor_id' => $this->doctor->id,
            'scheduled_at' => now(),
            'duration_minutes' => 30,
            'status' => AppointmentStatus::Scheduled,
        ]);

        $this->assertNull($appointment->waiting_room_arrived_at);
        $this->assertNull($appointment->consultation_started_at);

        $this->actingAs($this->secretaria)
            ->patch("/appointments/{$appointment->id}/status", [
                'status' => AppointmentStatus::WaitingRoom->value,
            ])
            ->assertRedirect();

        $appointment->refresh();
        $this->assertSame(AppointmentStatus::WaitingRoom, $appointment->status);
        $this->assertNotNull($appointment->waiting_room_arrived_at);
        $this->assertNull($appointment->consultation_started_at);

        $this->actingAs($this->doctor)
            ->patch("/appointments/{$appointment->id}/status", [
                'status' => AppointmentStatus::InConsultation->value,
            ])
            ->assertRedirect();

        $appointment->refresh();
        $this->assertSame(AppointmentStatus::InConsultation, $appointment->status);
        $this->assertNotNull($appointment->consultation_started_at);
    }

    public function test_waitlist_crud_and_conversion_to_real_appointment(): void
    {
        // Create waitlist entry
        $this->actingAs($this->secretaria)
            ->post('/waitlist', [
                'patient_id' => $this->patientA->id,
                'preferred_date' => '2026-12-24',
                'notes' => 'Prefiere turno matutino',
            ])
            ->assertRedirect();

        $entry = WaitlistEntry::query()->firstOrFail();
        $this->assertSame(WaitlistStatus::Waiting, $entry->status);

        // Update waitlist entry
        $this->actingAs($this->secretaria)
            ->patch("/waitlist/{$entry->id}", [
                'notes' => 'Disponible todo el día',
            ])
            ->assertRedirect();

        $this->assertSame('Disponible todo el día', $entry->refresh()->notes);

        // Convert into real appointment
        $this->actingAs($this->secretaria)
            ->post("/waitlist/{$entry->id}/convert", [
                'doctor_id' => $this->doctor->id,
                'scheduled_at' => '2026-12-24 09:30:00',
                'duration_minutes' => 30,
                'reason' => 'Espacio liberado',
            ])
            ->assertRedirect();

        $entry->refresh();
        $this->assertSame(WaitlistStatus::Scheduled, $entry->status);

        $this->assertDatabaseHas('appointments', [
            'patient_id' => $this->patientA->id,
            'doctor_id' => $this->doctor->id,
            'status' => AppointmentStatus::Scheduled->value,
            'reason' => 'Espacio liberado',
        ]);

        // Converting an already scheduled entry fails validation
        $this->actingAs($this->secretaria)
            ->post("/waitlist/{$entry->id}/convert", [
                'doctor_id' => $this->doctor->id,
                'scheduled_at' => '2026-12-24 12:00:00',
                'duration_minutes' => 30,
            ])
            ->assertSessionHasErrors('waitlist_entry');

        // Audit logs recorded for waitlist entry creation and update
        $this->assertDatabaseHas('audit_logs', [
            'auditable_type' => $entry->getMorphClass(),
            'auditable_id' => $entry->id,
            'action' => AuditAction::Created->value,
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'auditable_type' => $entry->getMorphClass(),
            'auditable_id' => $entry->id,
            'action' => AuditAction::Updated->value,
        ]);

        // Delete a separate waitlist entry
        $otherEntry = WaitlistEntry::create([
            'patient_id' => $this->patientB->id,
            'status' => WaitlistStatus::Waiting,
        ]);

        $this->actingAs($this->secretaria)
            ->delete("/waitlist/{$otherEntry->id}")
            ->assertRedirect();

        $this->assertDatabaseMissing('waitlist_entries', ['id' => $otherEntry->id]);
    }

    public function test_quick_patient_creation_and_default_doctor_assignment(): void
    {
        $response = $this->actingAs($this->secretaria)->postJson('/patients/quick', [
            'first_name' => 'Camila',
            'last_name' => 'Rojas',
            'document_id' => '001-8877665-1',
            'phone' => '809-555-7788',
        ]);

        $response->assertCreated()
            ->assertJson([
                'name' => 'Camila Rojas',
                'document_id' => '001-8877665-1',
            ]);

        $patientId = (int) $response->json('id');

        // Schedule appointment without sending doctor_id (single-doctor flow)
        $this->actingAs($this->secretaria)->post('/appointments', [
            'patient_id' => $patientId,
            'scheduled_at' => '2026-12-26 09:00:00',
            'duration_minutes' => 30,
            'reason' => 'Primera consulta',
        ])->assertRedirect();

        $this->assertDatabaseHas('appointments', [
            'patient_id' => $patientId,
            'doctor_id' => $this->doctor->id,
            'reason' => 'Primera consulta',
        ]);

        // Waitlist conversion without sending doctor_id
        $entry = WaitlistEntry::create([
            'patient_id' => $this->patientA->id,
            'status' => WaitlistStatus::Waiting,
        ]);

        $this->actingAs($this->secretaria)->post("/waitlist/{$entry->id}/convert", [
            'scheduled_at' => '2026-12-26 10:00:00',
            'duration_minutes' => 30,
        ])->assertRedirect();

        $this->assertDatabaseHas('appointments', [
            'patient_id' => $this->patientA->id,
            'doctor_id' => $this->doctor->id,
        ]);
    }
}
