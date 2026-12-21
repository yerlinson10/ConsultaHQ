<?php

namespace Tests\Feature;

use App\Enums\AuditAction;
use App\Enums\DocumentCategory;
use App\Models\AuditLog;
use App\Models\Patient;
use App\Models\PatientDocument;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PatientDocumentTest extends TestCase
{
    use RefreshDatabase;

    private User $doctor;

    private User $secretaria;

    private Patient $patient;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('local');

        $this->doctor = User::factory()->doctor()->create();
        $this->secretaria = User::factory()->secretaria()->create();
        $this->patient = Patient::create([
            'first_name' => 'Pedro',
            'last_name' => 'Santos',
            'document_id' => '001-9988112-4',
        ]);
    }

    public function test_upload_preview_download_and_delete_uses_private_storage_and_audit_logs(): void
    {
        $pdf = UploadedFile::fake()->create('resultado-green-cube.pdf', 120, 'application/pdf');

        $this->actingAs($this->secretaria)
            ->post("/patients/{$this->patient->id}/documents", [
                'title' => 'Hemograma Green Cube',
                'category' => DocumentCategory::GreenCube->value,
                'file' => $pdf,
                'notes' => 'Descargado del portal',
                'is_clinical_sensitive' => true, // secretaria cannot mark sensitive
            ])
            ->assertRedirect();

        $document = PatientDocument::query()->firstOrFail();

        $this->assertFalse($document->is_clinical_sensitive);
        $this->assertSame(DocumentCategory::GreenCube, $document->category);
        $this->assertSame($this->secretaria->id, $document->uploaded_by);
        Storage::disk('local')->assertExists($document->file_path);

        // Preview inline with nosniff
        $this->actingAs($this->secretaria)
            ->get(route('patients.documents.preview', [$this->patient, $document]))
            ->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff');

        // Download
        $this->actingAs($this->secretaria)
            ->get(route('patients.documents.download', [$this->patient, $document]))
            ->assertOk()
            ->assertDownload('hemograma-green-cube.pdf');

        // Secretaria can delete her own non-sensitive upload
        $this->actingAs($this->secretaria)
            ->delete(route('patients.documents.destroy', [$this->patient, $document]))
            ->assertRedirect();

        Storage::disk('local')->assertMissing($document->file_path);
        $this->assertDatabaseMissing('patient_documents', ['id' => $document->id]);

        $this->assertDatabaseHas('audit_logs', [
            'auditable_type' => $document->getMorphClass(),
            'auditable_id' => $document->id,
            'action' => AuditAction::Created->value,
            'user_id' => $this->secretaria->id,
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'auditable_type' => $document->getMorphClass(),
            'auditable_id' => $document->id,
            'action' => AuditAction::Deleted->value,
            'user_id' => $this->secretaria->id,
        ]);
    }

    public function test_clinical_sensitive_document_is_hidden_and_blocked_for_secretaria(): void
    {
        $image = UploadedFile::fake()->image('resonancia.png', 200, 200);

        $this->actingAs($this->doctor)
            ->post("/patients/{$this->patient->id}/documents", [
                'title' => 'Resonancia cerebral',
                'category' => DocumentCategory::Imagen->value,
                'file' => $image,
                'is_clinical_sensitive' => true,
            ])
            ->assertRedirect();

        $document = PatientDocument::query()->firstOrFail();
        $this->assertTrue($document->is_clinical_sensitive);

        // Hidden in profile list for secretaria
        $this->actingAs($this->secretaria)
            ->get("/patients/{$this->patient->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('documents', 0));

        // Direct routes return 403 for secretaria
        $this->actingAs($this->secretaria)
            ->get(route('patients.documents.preview', [$this->patient, $document]))
            ->assertForbidden();

        $this->actingAs($this->secretaria)
            ->get(route('patients.documents.download', [$this->patient, $document]))
            ->assertForbidden();

        $this->actingAs($this->secretaria)
            ->patch(route('patients.documents.toggle-sensitivity', [$this->patient, $document]))
            ->assertForbidden();

        $this->actingAs($this->secretaria)
            ->delete(route('patients.documents.destroy', [$this->patient, $document]))
            ->assertForbidden();

        // Visible and manageable for doctor
        $this->actingAs($this->doctor)
            ->get("/patients/{$this->patient->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('documents', 1)
                ->where('documents.0.is_clinical_sensitive', true));

        $this->actingAs($this->doctor)
            ->get(route('patients.documents.preview', [$this->patient, $document]))
            ->assertOk();

        // Doctor toggles sensitivity off -> visible to secretaria again
        $this->actingAs($this->doctor)
            ->patch(route('patients.documents.toggle-sensitivity', [$this->patient, $document]))
            ->assertRedirect();

        $document->refresh();
        $this->assertFalse($document->is_clinical_sensitive);

        $this->assertTrue(
            AuditLog::query()
                ->where('auditable_type', $document->getMorphClass())
                ->where('auditable_id', $document->id)
                ->where('action', AuditAction::Updated->value)
                ->exists(),
        );

        $this->actingAs($this->secretaria)
            ->get("/patients/{$this->patient->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('documents', 1));
    }

    public function test_disallowed_file_types_are_rejected(): void
    {
        $exe = UploadedFile::fake()->create('script.php', 10, 'application/x-php');

        $this->actingAs($this->doctor)
            ->post("/patients/{$this->patient->id}/documents", [
                'title' => 'Archivo inválido',
                'category' => DocumentCategory::Otro->value,
                'file' => $exe,
            ])
            ->assertSessionHasErrors('file');
    }
}
