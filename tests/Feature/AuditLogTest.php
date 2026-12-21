<?php

namespace Tests\Feature;

use App\Enums\AuditAction;
use App\Models\AuditLog;
use App\Models\ClinicalRecord;
use App\Models\Patient;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuditLogTest extends TestCase
{
    use RefreshDatabase;

    public function test_auditable_records_created_updated_and_deleted_events(): void
    {
        $doctor = User::factory()->doctor()->create();
        $this->actingAs($doctor);

        $patient = Patient::create([
            'first_name' => 'Carlos',
            'last_name' => 'Pérez',
            'phone' => '555-0100',
        ]);

        $createdLog = AuditLog::query()
            ->where('auditable_type', $patient->getMorphClass())
            ->where('auditable_id', $patient->id)
            ->where('action', AuditAction::Created->value)
            ->firstOrFail();

        $this->assertSame($doctor->id, $createdLog->user_id);
        $this->assertNull($createdLog->old_values);
        $this->assertSame('Carlos', $createdLog->new_values['first_name']);
        $this->assertNotNull($createdLog->created_at);

        // Update with real change
        $patient->update(['phone' => '555-0199']);

        $updatedLog = AuditLog::query()
            ->where('auditable_type', $patient->getMorphClass())
            ->where('auditable_id', $patient->id)
            ->where('action', AuditAction::Updated->value)
            ->firstOrFail();

        $this->assertSame($doctor->id, $updatedLog->user_id);
        $this->assertSame(['phone' => '555-0100'], $updatedLog->old_values);
        $this->assertSame(['phone' => '555-0199'], $updatedLog->new_values);

        // Soft delete triggers deleted audit
        $patient->delete();

        $deletedLog = AuditLog::query()
            ->where('auditable_type', $patient->getMorphClass())
            ->where('auditable_id', $patient->id)
            ->where('action', AuditAction::Deleted->value)
            ->firstOrFail();

        $this->assertSame($doctor->id, $deletedLog->user_id);
        $this->assertSame('Carlos', $deletedLog->old_values['first_name']);
        $this->assertNull($deletedLog->new_values);
    }

    public function test_auditable_tracks_clinical_record_and_payment_models(): void
    {
        $doctor = User::factory()->doctor()->create();
        $this->actingAs($doctor);

        $patient = Patient::create([
            'first_name' => 'Ana',
            'last_name' => 'Ruiz',
        ]);

        $record = ClinicalRecord::create([
            'patient_id' => $patient->id,
            'doctor_id' => $doctor->id,
            'diagnosis' => 'Hipertensión estadio 1',
        ]);

        $payment = Payment::create([
            'patient_id' => $patient->id,
            'recorded_by' => $doctor->id,
            'amount_cents' => 8000,
            'currency' => 'USD',
            'method' => 'card',
            'status' => 'paid',
            'paid_at' => now(),
        ]);

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $doctor->id,
            'action' => AuditAction::Created->value,
            'auditable_type' => $record->getMorphClass(),
            'auditable_id' => $record->id,
        ]);

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $doctor->id,
            'action' => AuditAction::Created->value,
            'auditable_type' => $payment->getMorphClass(),
            'auditable_id' => $payment->id,
        ]);
    }

    public function test_no_redundant_log_on_unchanged_save_and_password_is_excluded(): void
    {
        $user = User::factory()->doctor()->create();
        $this->actingAs($user);

        $user->update(['password' => 'new-secret-password']);

        $passwordLog = AuditLog::query()
            ->where('auditable_type', $user->getMorphClass())
            ->where('auditable_id', $user->id)
            ->where('action', AuditAction::Updated->value)
            ->first();

        $this->assertNull($passwordLog);

        $countBefore = AuditLog::query()->count();
        $user->save();
        $this->assertSame($countBefore, AuditLog::query()->count());
    }
}
