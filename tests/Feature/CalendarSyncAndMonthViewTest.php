<?php

namespace Tests\Feature;

use App\Enums\AppointmentStatus;
use App\Models\Appointment;
use App\Models\Patient;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CalendarSyncAndMonthViewTest extends TestCase
{
    use RefreshDatabase;

    private User $doctor;

    private User $otherDoctor;

    private Patient $patient;

    protected function setUp(): void
    {
        parent::setUp();

        $this->doctor = User::factory()->doctor()->create(['name' => 'Dra. Elena Vargas']);
        $this->otherDoctor = User::factory()->doctor()->create(['name' => 'Dr. Marcos Peña']);

        $this->patient = Patient::create([
            'first_name' => 'Jose',
            'last_name' => 'Gonzales',
            'document_id' => '001-9988776-5',
        ]);
    }

    public function test_month_view_and_doctor_filter_return_expected_appointments(): void
    {
        Appointment::create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctor->id,
            'scheduled_at' => Carbon::parse('2026-12-21 09:00:00'),
            'duration_minutes' => 30,
            'status' => AppointmentStatus::Confirmed,
            'reason' => 'Control mensual',
        ]);

        Appointment::create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->otherDoctor->id,
            'scheduled_at' => Carbon::parse('2026-12-25 11:00:00'),
            'duration_minutes' => 45,
            'status' => AppointmentStatus::Scheduled,
        ]);

        $this->actingAs($this->doctor)
            ->get('/agenda?view=month&date=2026-12-21')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Agenda/Index')
                ->where('view', 'month')
                ->has('appointments', 2)
                ->has('busyDates', 2)
                ->where('calendarSync.enabled', false));

        // Filter by single doctor
        $this->actingAs($this->doctor)
            ->get("/agenda?view=month&date=2026-12-21&doctor_id={$this->doctor->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('appointments', 1)
                ->where('selectedDoctorId', $this->doctor->id));
    }

    public function test_calendar_sync_token_lifecycle_and_ical_feed(): void
    {
        Appointment::create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctor->id,
            'scheduled_at' => now()->addDay()->setTime(10, 0),
            'duration_minutes' => 30,
            'status' => AppointmentStatus::Confirmed,
            'reason' => 'Control',
        ]);

        Appointment::create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->otherDoctor->id,
            'scheduled_at' => now()->addDays(2)->setTime(14, 0),
            'duration_minutes' => 30,
            'status' => AppointmentStatus::Scheduled,
            'reason' => 'Otra especialidad',
        ]);

        // Generate token
        $genResponse = $this->actingAs($this->doctor)
            ->postJson('/agenda/calendar-sync/token')
            ->assertOk()
            ->assertJson(['enabled' => true]);

        $feedUrl = (string) $genResponse->json('feed_url');
        $webcalUrl = (string) $genResponse->json('webcal_url');
        $this->assertNotEmpty($feedUrl);
        $this->assertStringStartsWith('webcal://', $webcalUrl);

        // Fetch public ICS feed (unauthenticated, like Google/Apple Calendar servers)
        auth()->logout();
        $feedResponse = $this->get($feedUrl)->assertOk();

        $this->assertStringContainsString('text/calendar', (string) $feedResponse->headers->get('Content-Type'));
        $body = $feedResponse->getContent();
        $this->assertStringContainsString('BEGIN:VCALENDAR', $body);
        $this->assertStringContainsString('BEGIN:VEVENT', $body);
        $this->assertStringContainsString('Jose Gonzales', $body);
        $this->assertStringContainsString('Control', $body);
        // Scoped to the doctor's own appointments only
        $this->assertStringNotContainsString('Otra especialidad', $body);

        // Revoke token -> feed returns 404
        $this->actingAs($this->doctor)
            ->deleteJson('/agenda/calendar-sync/token')
            ->assertOk()
            ->assertJson(['enabled' => false]);

        auth()->logout();
        $this->get($feedUrl)->assertNotFound();
    }

    public function test_download_single_appointment_ics(): void
    {
        $appointment = Appointment::create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctor->id,
            'scheduled_at' => Carbon::parse('2026-12-22 15:30:00'),
            'duration_minutes' => 45,
            'status' => AppointmentStatus::Confirmed,
            'reason' => 'Revisión anual',
        ]);

        $response = $this->actingAs($this->doctor)
            ->get("/appointments/{$appointment->id}/ics")
            ->assertOk();

        $this->assertStringContainsString('text/calendar', (string) $response->headers->get('Content-Type'));
        $this->assertStringContainsString("cita-{$appointment->id}.ics", (string) $response->headers->get('Content-Disposition'));
        $this->assertStringContainsString('BEGIN:VEVENT', $response->getContent());
        $this->assertStringContainsString('Jose Gonzales', $response->getContent());
    }
}
