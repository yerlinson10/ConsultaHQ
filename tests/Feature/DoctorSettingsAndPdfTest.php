<?php

namespace Tests\Feature;

use App\Contracts\PdfRendererInterface;
use App\Enums\AuditAction;
use App\Enums\ClinicalPdfType;
use App\Jobs\SendClinicalDocumentEmailJob;
use App\Mail\ClinicalDocumentMail;
use App\Models\Consultation;
use App\Models\GeneratedDocument;
use App\Models\Patient;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class DoctorSettingsAndPdfTest extends TestCase
{
    use RefreshDatabase;

    private User $doctor;

    private User $secretaria;

    private Patient $patient;

    private Consultation $consultation;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('local');

        $this->doctor = User::factory()->doctor()->create([
            'name' => 'Dra. Elena Vargas',
            'clinic_name' => 'Clínica ConsultaHQ',
            'clinic_address' => 'Av. Salud #100',
            'clinic_phone' => '809-555-0100',
            'specialty' => 'Medicina Interna',
            'license_number' => 'MED-20491',
        ]);

        $this->secretaria = User::factory()->secretaria()->create();

        $this->patient = Patient::create([
            'first_name' => 'Sofía',
            'last_name' => 'Herrera',
            'document_id' => '001-2233445-6',
            'phone' => '+1 809-555-0199',
            'email' => 'sofia@example.com',
            'allergies' => ['Penicilina'],
        ]);

        $this->consultation = Consultation::create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctor->id,
            'chief_complaint' => 'Dolor torácico leve',
            'symptoms' => 'Disnea ocasional',
            'diagnosis' => 'Evaluación cardiovascular',
            'observations' => 'Se solicitan estudios de control.',
        ]);

        $rx = $this->consultation->prescription()->create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctor->id,
            'notes' => 'Mantener reposo relativo.',
        ]);
        $rx->items()->create([
            'medication' => 'Ibuprofeno 400 mg',
            'dosage' => '1 tableta',
            'frequency' => 'Cada 8 horas',
            'duration' => '5 días',
            'instructions' => 'Después de las comidas',
        ]);
    }

    public function test_doctor_can_update_clinic_profile_with_signature_and_stamp(): void
    {
        $signature = UploadedFile::fake()->image('firma.png', 200, 80);
        $stamp = UploadedFile::fake()->image('sello.png', 120, 120);

        $this->actingAs($this->doctor)
            ->post('/settings/clinic', [
                'clinic_name' => 'Centro Médico Vida',
                'clinic_address' => 'Calle Central 55',
                'clinic_phone' => '809-555-9999',
                'specialty' => 'Cardiología',
                'license_number' => 'EXQ-99881',
                'signature' => $signature,
                'stamp' => $stamp,
            ])
            ->assertRedirect();

        $this->doctor->refresh();
        $this->assertSame('Centro Médico Vida', $this->doctor->clinic_name);
        $this->assertSame('Cardiología', $this->doctor->specialty);
        $this->assertSame('EXQ-99881', $this->doctor->license_number);
        Storage::disk('local')->assertExists($this->doctor->signature_path);
        Storage::disk('local')->assertExists($this->doctor->stamp_path);

        // Preview asset endpoints work for doctor
        $this->actingAs($this->doctor)->get('/settings/profile-asset/signature')->assertOk();
        $this->actingAs($this->doctor)->get('/settings/profile-asset/stamp')->assertOk();

        // Data URI helper embeds base64 cleanly for Gotenberg
        $this->assertStringStartsWith('data:image/png;base64,', $this->doctor->signatureDataUri());

        // Audit log recorded
        $this->assertDatabaseHas('audit_logs', [
            'auditable_type' => $this->doctor->getMorphClass(),
            'auditable_id' => $this->doctor->id,
            'action' => AuditAction::Updated->value,
        ]);

        // Secretaria strictly blocked
        $this->actingAs($this->secretaria)
            ->post('/settings/clinic', ['clinic_name' => 'Bloqueado'])
            ->assertForbidden();
        $this->actingAs($this->secretaria)
            ->get('/settings/profile-asset/signature')
            ->assertForbidden();
    }

    public function test_all_four_clinical_pdfs_render_through_gotenberg_and_block_secretaria(): void
    {
        Http::fake([
            '*/forms/chromium/convert/html' => Http::response('%PDF-1.4 FAKE', 200, [
                'Content-Type' => 'application/pdf',
            ]),
        ]);

        // 1. Prescription PDF (inline)
        $this->actingAs($this->doctor)
            ->get("/consultations/{$this->consultation->id}/pdf/prescription")
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf')
            ->assertHeader('X-Content-Type-Options', 'nosniff');

        // 2. Lab order PDF (download)
        $this->actingAs($this->doctor)
            ->get("/consultations/{$this->consultation->id}/pdf/lab_order?download=1&studies[]=Hemograma+completo&other_studies=Electrocardiograma")
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

        // 3. Medical certificate PDF
        $this->actingAs($this->doctor)
            ->get("/consultations/{$this->consultation->id}/pdf/medical_certificate?rest_days=5&start_date=2026-12-21")
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

        // 4. Referral PDF
        $this->actingAs($this->doctor)
            ->get("/consultations/{$this->consultation->id}/pdf/referral?referred_to=Cardiologia&urgency=urgente&referral_reason=Descartar+arritmia")
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

        Http::assertSentCount(4);

        $sentBodies = collect(Http::recorded())
            ->map(fn (array $pair) => $pair[0])
            ->map(fn (HttpRequest $req) => $req->body());

        $this->assertStringContainsString('Clínica ConsultaHQ', $sentBodies[0]);
        $this->assertStringContainsString('Ibuprofeno 400 mg', $sentBodies[0]);
        $this->assertStringContainsString('Hemograma completo', $sentBodies[1]);
        $this->assertStringContainsString('Electrocardiograma', $sentBodies[1]);
        $this->assertStringContainsString('5 días de reposo', $sentBodies[2]);
        $this->assertStringContainsString('Descartar arritmia', $sentBodies[3]);

        // Secretaria is strictly denied PDF access
        $this->actingAs($this->secretaria)
            ->get("/consultations/{$this->consultation->id}/pdf/prescription")
            ->assertForbidden();

        // All 4 generated PDFs were persisted on the patient record
        $this->assertSame(4, GeneratedDocument::query()->where('patient_id', $this->patient->id)->count());

        $savedCert = GeneratedDocument::query()
            ->where('patient_id', $this->patient->id)
            ->where('type', ClinicalPdfType::MedicalCertificate->value)
            ->firstOrFail();

        Storage::disk('local')->assertExists($savedCert->file_path);
        $this->assertSame(5, $savedCert->metadata['rest_days']);

        // Doctor can preview, download, and delete saved emitted document
        $this->actingAs($this->doctor)
            ->get(route('patients.generated-documents.preview', [$this->patient, $savedCert]))
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

        $this->actingAs($this->doctor)
            ->get(route('patients.generated-documents.download', [$this->patient, $savedCert]))
            ->assertOk();

        // Secretaria is strictly blocked from saved emitted documents
        $this->actingAs($this->secretaria)
            ->get(route('patients.generated-documents.preview', [$this->patient, $savedCert]))
            ->assertForbidden();
        $this->actingAs($this->secretaria)
            ->delete(route('patients.generated-documents.destroy', [$this->patient, $savedCert]))
            ->assertForbidden();

        $this->actingAs($this->doctor)
            ->delete(route('patients.generated-documents.destroy', [$this->patient, $savedCert]))
            ->assertRedirect();

        Storage::disk('local')->assertMissing($savedCert->file_path);
        $this->assertDatabaseMissing('generated_documents', ['id' => $savedCert->id]);
    }

    public function test_email_delivery_dispatches_job_and_sends_pdf_attachment(): void
    {
        Queue::fake();

        $this->actingAs($this->doctor)
            ->post("/consultations/{$this->consultation->id}/pdf/prescription/email", [
                'email' => 'sofia@example.com',
                'message' => 'Adjunto su receta médica.',
            ])
            ->assertRedirect();

        Queue::assertPushed(SendClinicalDocumentEmailJob::class, function (SendClinicalDocumentEmailJob $job): bool {
            return $job->consultationId === $this->consultation->id
                && $job->documentType === ClinicalPdfType::Prescription->value
                && $job->recipientEmail === 'sofia@example.com';
        });

        // Secretaria cannot dispatch email job
        $this->actingAs($this->secretaria)
            ->post("/consultations/{$this->consultation->id}/pdf/prescription/email", [
                'email' => 'sofia@example.com',
            ])
            ->assertForbidden();

        // Now execute job directly with fake Gotenberg and fake Mail
        Http::fake([
            '*/forms/chromium/convert/html' => Http::response('%PDF-1.4 EMAIL-PDF', 200),
        ]);
        Mail::fake();

        $job = new SendClinicalDocumentEmailJob(
            consultationId: $this->consultation->id,
            documentType: ClinicalPdfType::Prescription->value,
            recipientEmail: 'sofia@example.com',
            customMessage: 'Recupérese pronto.',
        );
        $job->handle(app(PdfRendererInterface::class));

        Mail::assertSent(ClinicalDocumentMail::class, function (ClinicalDocumentMail $mail): bool {
            return $mail->hasTo('sofia@example.com')
                && count($mail->attachments()) === 1
                && $mail->pdfBytes === '%PDF-1.4 EMAIL-PDF';
        });
    }
}
