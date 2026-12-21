<?php

namespace Tests\Feature;

use App\Enums\AuditAction;
use App\Models\AuditLog;
use App\Models\Patient;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PatientCrudTest extends TestCase
{
    use RefreshDatabase;

    private User $doctor;

    private User $secretaria;

    protected function setUp(): void
    {
        parent::setUp();

        $this->doctor = User::factory()->doctor()->create();
        $this->secretaria = User::factory()->secretaria()->create();
    }

    public function test_index_supports_server_side_search_and_pagination(): void
    {
        for ($i = 1; $i <= 18; $i++) {
            Patient::create([
                'first_name' => "Paciente{$i}",
                'last_name' => 'General',
                'document_id' => sprintf('001-%07d-0', $i),
                'phone' => sprintf('809-555-%04d', $i),
            ]);
        }

        Patient::create([
            'first_name' => 'Laura',
            'last_name' => 'Martínez',
            'document_id' => '402-9988776-5',
            'phone' => '829-123-4567',
            'allergies' => ['Penicilina', 'Látex'],
        ]);

        // Pagination (15 per page)
        $this->actingAs($this->secretaria)
            ->get('/patients')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Patients/Index')
                ->has('patients.data', 15)
                ->where('patients.total', 19));

        // Search by full name
        $this->actingAs($this->secretaria)
            ->get('/patients?search=Laura%20Mart%C3%ADnez')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('patients.data', 1)
                ->where('patients.data.0.document_id', '402-9988776-5')
                ->where('patients.data.0.has_allergies', true));

        // Search by document_id
        $this->actingAs($this->doctor)
            ->get('/patients?search=402-9988776')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('patients.data', 1)
                ->where('patients.data.0.first_name', 'Laura'));

        // Search by phone
        $this->actingAs($this->doctor)
            ->get('/patients?search=829-123')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('patients.data', 1)
                ->where('patients.data.0.last_name', 'Martínez'));
    }

    public function test_secretaria_can_create_and_update_demographics_but_cannot_access_background_notes_or_delete(): void
    {
        $response = $this->actingAs($this->secretaria)->post('/patients', [
            'first_name' => 'Jorge',
            'last_name' => 'Ramírez',
            'document_id' => '001-5554443-2',
            'birth_date' => '1988-04-12',
            'phone' => '809-777-1122',
            'email' => 'jorge@example.com',
            'address' => 'Av. Principal #45',
            'insurance_provider' => 'ARS Humano',
            'insurance_number' => 'HUM-9981',
            'emergency_contact_name' => 'Marta Ramírez',
            'emergency_contact_phone' => '809-777-3344',
            'allergies' => ['Penicilina', '  ', 'Penicilina'],
            'background_notes' => 'Intento no autorizado',
        ]);

        $patient = Patient::query()->where('document_id', '001-5554443-2')->firstOrFail();
        $response->assertRedirect(route('patients.show', $patient));

        // Allergies deduplicated/cleaned, background_notes stripped for secretaria
        $this->assertSame(['Penicilina'], $patient->allergies);
        $this->assertNull($patient->background_notes);

        // Doctor sets clinical background_notes
        $this->actingAs($this->doctor)
            ->put("/patients/{$patient->id}", [
                'first_name' => $patient->first_name,
                'last_name' => $patient->last_name,
                'document_id' => $patient->document_id,
                'phone' => $patient->phone,
                'background_notes' => 'Antecedente de hipertensión arterial.',
            ])
            ->assertRedirect();

        $patient->refresh();
        $this->assertSame('Antecedente de hipertensión arterial.', $patient->background_notes);

        // Secretaria cannot view or overwrite background_notes
        $this->actingAs($this->secretaria)
            ->get("/patients/{$patient->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Patients/Show')
                ->where('patient.background_notes', null)
                ->where('can.view_clinical', false)
                ->where('can.delete', false));

        $this->actingAs($this->secretaria)
            ->put("/patients/{$patient->id}", [
                'first_name' => 'Jorge Alberto',
                'last_name' => $patient->last_name,
                'document_id' => $patient->document_id,
                'phone' => $patient->phone,
                'background_notes' => 'Sobrescritura bloqueada',
            ])
            ->assertRedirect();

        $patient->refresh();
        $this->assertSame('Jorge Alberto', $patient->first_name);
        $this->assertSame('Antecedente de hipertensión arterial.', $patient->background_notes);

        // Secretaria cannot delete patient
        $this->actingAs($this->secretaria)
            ->delete("/patients/{$patient->id}")
            ->assertForbidden();

        // Doctor can view background_notes and delete patient
        $this->actingAs($this->doctor)
            ->get("/patients/{$patient->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('patient.background_notes', 'Antecedente de hipertensión arterial.')
                ->where('can.view_clinical', true)
                ->where('can.delete', true));

        $this->actingAs($this->doctor)
            ->delete("/patients/{$patient->id}")
            ->assertRedirect(route('patients.index'));

        $this->assertSoftDeleted('patients', ['id' => $patient->id]);

        // Audit logs recorded for created, updated, deleted
        $actions = AuditLog::query()
            ->where('auditable_type', $patient->getMorphClass())
            ->where('auditable_id', $patient->id)
            ->pluck('action')
            ->map(fn (AuditAction $a) => $a->value)
            ->all();

        $this->assertContains(AuditAction::Created->value, $actions);
        $this->assertContains(AuditAction::Updated->value, $actions);
        $this->assertContains(AuditAction::Deleted->value, $actions);
    }

    public function test_document_id_must_be_unique(): void
    {
        Patient::create([
            'first_name' => 'Ana',
            'last_name' => 'López',
            'document_id' => '001-0001112-3',
        ]);

        $this->actingAs($this->secretaria)
            ->post('/patients', [
                'first_name' => 'Otro',
                'last_name' => 'Paciente',
                'document_id' => '001-0001112-3',
                'phone' => '809-555-9999',
            ])
            ->assertSessionHasErrors('document_id');
    }

    public function test_phone_is_required_when_creating_or_updating_patients(): void
    {
        $this->actingAs($this->secretaria)
            ->post('/patients', [
                'first_name' => 'Sin',
                'last_name' => 'Teléfono',
                'document_id' => '001-3332221-0',
            ])
            ->assertSessionHasErrors('phone');

        $this->actingAs($this->secretaria)
            ->postJson('/patients/quick', [
                'first_name' => 'Sin',
                'last_name' => 'Teléfono',
                'document_id' => '001-3332221-0',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('phone');
    }
}
