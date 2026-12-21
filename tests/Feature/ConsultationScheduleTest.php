<?php

namespace Tests\Feature;

use App\Enums\AppointmentStatus;
use App\Models\Appointment;
use App\Models\Patient;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ConsultationScheduleTest extends TestCase
{
    use RefreshDatabase;

    private User $doctor;

    private User $secretaria;

    private Patient $patient;

    protected function setUp(): void
    {
        parent::setUp();

        $this->doctor = User::factory()->doctor()->create();
        $this->secretaria = User::factory()->secretaria()->create();
        $this->patient = Patient::create([
            'first_name' => 'Lucia',
            'last_name' => 'Mendez',
            'document_id' => '001-2233445-6',
        ]);
    }

    public function test_doctor_can_view_and_update_consultation_schedule_and_agenda_enforces_it(): void
    {
        // View settings schedule page
        $this->actingAs($this->doctor)
            ->get('/settings/schedule')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Settings/Schedule')
                ->where('schedule.configured', false)
                ->where('schedule.slot_minutes', 30));

        // Secretary cannot access doctor schedule settings
        $this->actingAs($this->secretaria)
            ->get('/settings/schedule')
            ->assertForbidden();

        // Save Mon–Wed 09:00–13:00, Thu–Sun disabled, 20-min slots
        $payload = [
            'slot_minutes' => 20,
            'days' => [
                '1' => ['enabled' => true, 'start' => '09:00', 'end' => '13:00'],
                '2' => ['enabled' => true, 'start' => '09:00', 'end' => '13:00'],
                '3' => ['enabled' => true, 'start' => '09:00', 'end' => '13:00'],
                '4' => ['enabled' => false, 'start' => '09:00', 'end' => '13:00'],
                '5' => ['enabled' => false, 'start' => '09:00', 'end' => '13:00'],
                '6' => ['enabled' => false, 'start' => '09:00', 'end' => '13:00'],
                '7' => ['enabled' => false, 'start' => '09:00', 'end' => '13:00'],
            ],
        ];

        $this->actingAs($this->doctor)
            ->put('/settings/schedule', $payload)
            ->assertRedirect();

        // Agenda returns configured activeSchedule
        $this->actingAs($this->doctor)
            ->get('/agenda?view=week&date=2026-12-21')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Agenda/Index')
                ->where('activeSchedule.configured', true)
                ->where('activeSchedule.slot_minutes', 20)
                ->where('activeSchedule.days.1.enabled', true)
                ->where('activeSchedule.days.4.enabled', false));

        // 2026-12-24 is Thursday (disabled) -> rejected
        $this->actingAs($this->secretaria)
            ->post('/appointments', [
                'patient_id' => $this->patient->id,
                'doctor_id' => $this->doctor->id,
                'scheduled_at' => '2026-12-24 10:00:00',
                'duration_minutes' => 20,
            ])
            ->assertSessionHasErrors('scheduled_at');

        // 2026-12-21 is Monday, but 14:00 is outside 09:00–13:00 -> rejected
        $this->actingAs($this->secretaria)
            ->post('/appointments', [
                'patient_id' => $this->patient->id,
                'doctor_id' => $this->doctor->id,
                'scheduled_at' => '2026-12-21 14:00:00',
                'duration_minutes' => 20,
            ])
            ->assertSessionHasErrors('scheduled_at');

        // 2026-12-21 12:45 + 20m = 13:05 > 13:00 -> rejected
        $this->actingAs($this->secretaria)
            ->post('/appointments', [
                'patient_id' => $this->patient->id,
                'doctor_id' => $this->doctor->id,
                'scheduled_at' => '2026-12-21 12:45:00',
                'duration_minutes' => 20,
            ])
            ->assertSessionHasErrors('scheduled_at');

        // 2026-12-21 10:00 + 20m -> allowed
        $this->actingAs($this->secretaria)
            ->post('/appointments', [
                'patient_id' => $this->patient->id,
                'doctor_id' => $this->doctor->id,
                'scheduled_at' => '2026-12-21 10:00:00',
                'duration_minutes' => 20,
            ])
            ->assertRedirect();

        $appointment = Appointment::query()->firstOrFail();
        $this->assertSame(AppointmentStatus::Scheduled, $appointment->status);

        // Rescheduling to disabled day (Friday 2026-12-25) -> rejected
        $this->actingAs($this->secretaria)
            ->put("/appointments/{$appointment->id}/reschedule", [
                'scheduled_at' => '2026-12-25 10:00:00',
                'duration_minutes' => 20,
            ])
            ->assertSessionHasErrors('scheduled_at');
    }

    public function test_schedule_validation_requires_at_least_one_enabled_day_and_valid_hours(): void
    {
        $allDisabled = [];
        for ($d = 1; $d <= 7; $d++) {
            $allDisabled[(string) $d] = ['enabled' => false, 'start' => '08:00', 'end' => '17:00'];
        }

        $this->actingAs($this->doctor)
            ->put('/settings/schedule', [
                'slot_minutes' => 30,
                'days' => $allDisabled,
            ])
            ->assertSessionHasErrors('days');

        $invalidRange = $allDisabled;
        $invalidRange['1'] = ['enabled' => true, 'start' => '17:00', 'end' => '09:00'];

        $this->actingAs($this->doctor)
            ->put('/settings/schedule', [
                'slot_minutes' => 30,
                'days' => $invalidRange,
            ])
            ->assertSessionHasErrors('days.1.end');
    }
}
