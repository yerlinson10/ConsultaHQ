<?php

namespace Tests\Feature;

use App\Contracts\PdfRendererInterface;
use App\Enums\ClinicalPdfType;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Models\Consultation;
use App\Models\Patient;
use App\Models\Payment;
use App\Models\Prescription;
use App\Models\PrescriptionItem;
use App\Models\User;
use App\Services\DompdfService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class DompdfRenderingTest extends TestCase
{
    use RefreshDatabase;

    private User $doctor;

    private Patient $patient;

    private Consultation $consultation;

    protected function setUp(): void
    {
        parent::setUp();

        config(['pdf.driver' => 'dompdf']);
        Storage::fake('local');

        $this->doctor = User::factory()->doctor()->create([
            'name' => 'Dra. Laura Méndez',
            'clinic_name' => 'Consultorio Local',
            'clinic_address' => 'Calle Principal #45',
            'clinic_phone' => '809-555-0123',
            'specialty' => 'Medicina Interna',
            'license_number' => 'EXQ-12345',
        ]);

        $this->patient = Patient::create([
            'first_name' => 'Carlos',
            'last_name' => 'Ramírez',
            'document_id' => '001-9988776-5',
            'phone' => '809-555-0188',
            'email' => 'carlos@example.com',
            'allergies' => ['Penicilina', 'Ibuprofeno'],
            'general_report' => '<p>Paciente con antecedentes de <strong>hipertensión</strong>.</p>',
        ]);

        $this->consultation = Consultation::create([
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctor->id,
            'chief_complaint' => 'Control de presión arterial',
            'symptoms' => 'Cefalea ocasional',
            'vital_signs' => ['bp_systolic' => 130, 'bp_diastolic' => 82, 'heart_rate' => 74],
            'diagnosis' => '<p>Hipertensión arterial esencial controlada</p>',
            'observations' => '<p>Continuar dieta baja en sodio.</p>',
        ]);

        $prescription = Prescription::create([
            'consultation_id' => $this->consultation->id,
            'patient_id' => $this->patient->id,
            'doctor_id' => $this->doctor->id,
            'notes' => 'Control en 30 días.',
        ]);

        PrescriptionItem::create([
            'prescription_id' => $prescription->id,
            'medication' => 'Losartán 50 mg',
            'dosage' => '1 tableta',
            'frequency' => 'Cada 24 horas',
            'duration' => '30 días',
            'instructions' => 'Tomar en la mañana',
        ]);
    }

    public function test_pdf_renderer_interface_resolves_dompdf_when_configured(): void
    {
        config(['pdf.driver' => 'dompdf']);
        $this->assertInstanceOf(DompdfService::class, app(PdfRendererInterface::class));
    }

    public function test_all_five_clinical_pdf_documents_render_valid_pdfs_with_dompdf(): void
    {
        foreach (ClinicalPdfType::cases() as $type) {
            $response = $this->actingAs($this->doctor)
                ->get(route('consultations.pdf', [
                    'consultation' => $this->consultation->id,
                    'type' => $type->value,
                    'studies' => ['Hemograma completo', 'Glucemia en ayunas'],
                    'rest_days' => 3,
                    'referred_to' => 'Cardiología',
                    'urgency' => 'normal',
                ]));

            $response->assertOk();
            $this->assertStringContainsString('application/pdf', (string) $response->headers->get('Content-Type'));
            $content = $response->getContent();
            $this->assertIsString($content);
            $this->assertStringStartsWith('%PDF-', $content, "El documento {$type->value} no generó un PDF válido.");
            $this->assertGreaterThan(1000, strlen($content));
        }
    }

    public function test_general_report_receipt_and_cash_closeout_render_valid_pdfs_with_dompdf(): void
    {
        $reportResponse = $this->actingAs($this->doctor)
            ->get(route('patients.general-report.pdf', ['patient' => $this->patient->id]));
        $reportResponse->assertOk();
        $this->assertStringStartsWith('%PDF-', (string) $reportResponse->getContent());

        $payment = Payment::create([
            'patient_id' => $this->patient->id,
            'recorded_by' => $this->doctor->id,
            'receipt_number' => 'REC-DOMPDF-0001',
            'concept' => 'Consulta general',
            'subtotal_cents' => 200000,
            'discount_cents' => 0,
            'insurance_coverage_cents' => 0,
            'amount_cents' => 200000,
            'currency' => 'DOP',
            'method' => PaymentMethod::Cash->value,
            'status' => PaymentStatus::Paid->value,
            'paid_at' => now(),
        ]);

        $receiptResponse = $this->actingAs($this->doctor)
            ->get(route('billing.payments.receipt.pdf', ['payment' => $payment->id]));
        $receiptResponse->assertOk();
        $this->assertStringStartsWith('%PDF-', (string) $receiptResponse->getContent());

        $closeoutResponse = $this->actingAs($this->doctor)
            ->get(route('billing.cash-closeout.pdf', ['date' => now()->format('Y-m-d')]));
        $closeoutResponse->assertOk();
        $this->assertStringStartsWith('%PDF-', (string) $closeoutResponse->getContent());
    }
}
