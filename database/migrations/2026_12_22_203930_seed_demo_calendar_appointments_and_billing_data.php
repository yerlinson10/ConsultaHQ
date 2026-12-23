<?php

use App\Enums\AppointmentStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Enums\WaitlistStatus;
use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\MedicalService;
use App\Models\MedicalServiceInsurerCoverage;
use App\Models\Patient;
use App\Models\Payment;
use App\Models\Prescription;
use App\Models\PrescriptionItem;
use App\Models\User;
use App\Models\WaitlistEntry;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Str;

return new class extends Migration
{
    private const DEMO_TAG = '[DEMO]';

    public function up(): void
    {
        if (config('app.mode') === 'desktop') {
            return;
        }

        Model::withoutEvents(function (): void {
            $doctor = User::query()
                ->where('role', UserRole::Doctor->value)
                ->where('is_active', true)
                ->orderBy('id')
                ->first();

            if (! $doctor) {
                return;
            }

            $recorder = User::query()
                ->where('role', UserRole::Secretaria->value)
                ->where('is_active', true)
                ->orderBy('id')
                ->first() ?? $doctor;

            $patients = Patient::query()
                ->with('insurer')
                ->orderBy('id')
                ->get();

            $services = MedicalService::query()
                ->where('is_active', true)
                ->orderBy('id')
                ->get();

            if ($patients->isEmpty() || $services->isEmpty()) {
                return;
            }

            $coverages = MedicalServiceInsurerCoverage::query()
                ->get()
                ->keyBy(fn (MedicalServiceInsurerCoverage $c): string => "{$c->medical_service_id}:{$c->insurer_id}");

            $reasons = [
                'Control mensual de presión arterial',
                'Evaluación por cuadro gripal',
                'Seguimiento de resultados de laboratorio',
                'Chequeo médico general anual',
                'Control de glicemia y dieta',
                'Cefalea recurrente de evolución semanal',
                'Evaluación cardiovascular preventiva',
                'Renovación de receta médica',
                'Molestia gástrica postprandial',
                'Dolor lumbar leve',
                'Control de tiroides (TSH)',
                'Valoración preoperatoria',
            ];

            $clinicalScenarios = [
                [
                    'chief_complaint' => 'Control de presión arterial',
                    'symptoms' => 'Paciente refiere sentirse estable, sin mareos ni cefalea.',
                    'diagnosis' => 'Hipertensión arterial esencial controlada',
                    'cie10' => [['code' => 'I10', 'description' => 'Hipertensión esencial (primaria)']],
                    'observations' => 'Continuar tratamiento actual, dieta baja en sodio y control en 30 días.',
                    'vitals' => ['blood_pressure' => '124/78', 'heart_rate' => 72, 'temperature' => 36.6, 'oxygen_saturation' => 98, 'weight_kg' => 74.5],
                    'meds' => [
                        ['medication' => 'Losartán 50 mg', 'dosage' => '1 tableta', 'frequency' => 'Cada 24 horas', 'duration' => '30 días', 'instructions' => 'Tomar en la mañana'],
                    ],
                ],
                [
                    'chief_complaint' => 'Tos seca y congestión nasal',
                    'symptoms' => 'Evolución de 3 días, febrícula ocasional y malestar general.',
                    'diagnosis' => 'Rinofaringitis aguda viral',
                    'cie10' => [['code' => 'J00', 'description' => 'Rinofaringitis aguda (resfriado común)']],
                    'observations' => 'Hidratación abundante, reposo relativo y signos de alarma explicados.',
                    'vitals' => ['blood_pressure' => '118/74', 'heart_rate' => 80, 'temperature' => 37.3, 'oxygen_saturation' => 99, 'weight_kg' => 66.2],
                    'meds' => [
                        ['medication' => 'Acetaminofén 500 mg', 'dosage' => '1 tableta', 'frequency' => 'Cada 8 horas', 'duration' => '5 días', 'instructions' => 'Si presenta fiebre o dolor'],
                        ['medication' => 'Loratadina 10 mg', 'dosage' => '1 tableta', 'frequency' => 'Cada 24 horas', 'duration' => '5 días', 'instructions' => 'Tomar en la noche'],
                    ],
                ],
                [
                    'chief_complaint' => 'Revisión de laboratorios',
                    'symptoms' => 'Asintomático, trae resultados de perfil metabólico.',
                    'diagnosis' => 'Diabetes mellitus tipo 2 en control',
                    'cie10' => [['code' => 'E11', 'description' => 'Diabetes mellitus no insulinodependiente']],
                    'observations' => 'HbA1c 6.8%. Mantener plan nutricional, caminata diaria y control trimestral.',
                    'vitals' => ['blood_pressure' => '128/80', 'heart_rate' => 76, 'temperature' => 36.5, 'oxygen_saturation' => 98, 'weight_kg' => 82.0],
                    'meds' => [
                        ['medication' => 'Metformina 850 mg', 'dosage' => '1 tableta', 'frequency' => 'Cada 12 horas', 'duration' => '90 días', 'instructions' => 'Tomar con alimentos'],
                    ],
                ],
                [
                    'chief_complaint' => 'Ardor epigástrico ocasional',
                    'symptoms' => 'Acidez posterior a comidas copiosas, sin pérdida de peso.',
                    'diagnosis' => 'Enfermedad por reflujo gastroesofágico',
                    'cie10' => [['code' => 'K21.9', 'description' => 'Enfermedad por reflujo gastroesofágico sin esofagitis']],
                    'observations' => 'Evitar cenas tardías, café y alimentos irritantes.',
                    'vitals' => ['blood_pressure' => '120/76', 'heart_rate' => 70, 'temperature' => 36.7, 'oxygen_saturation' => 99, 'weight_kg' => 71.0],
                    'meds' => [
                        ['medication' => 'Omeprazol 20 mg', 'dosage' => '1 cápsula', 'frequency' => 'Cada 24 horas', 'duration' => '14 días', 'instructions' => '30 minutos antes del desayuno'],
                    ],
                ],
            ];

            $timeSlots = ['08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00'];
            $methods = [
                PaymentMethod::Cash,
                PaymentMethod::Card,
                PaymentMethod::Transfer,
            ];

            $receiptCounter = $this->nextReceiptSequence();
            $year = Carbon::now()->format('Y');

            $today = Carbon::now()->startOfDay();
            $businessDays = $this->buildBusinessDaysAround($today, 8, 10);

            $patientCursor = 0;
            $serviceCursor = 0;
            $scenarioCursor = 0;

            foreach ($businessDays as $day) {
                $isPast = $day->lt($today);
                $isToday = $day->isSameDay($today);

                $slotCount = match (true) {
                    $isToday => 4,
                    $isPast => 3,
                    default => 3,
                };

                $selectedSlots = $isToday
                    ? ['09:00', '09:30', '11:30', '12:00']
                    : array_slice($timeSlots, ($day->dayOfYear % 3), $slotCount);

                foreach ($selectedSlots as $slotIndex => $slotTime) {
                    [$hour, $minute] = array_map('intval', explode(':', $slotTime));
                    $scheduledAt = $day->copy()->setTime($hour, $minute, 0);

                    if (Appointment::hasDoctorOverlap($doctor->id, $scheduledAt, 30)) {
                        continue;
                    }

                    $patient = $patients[$patientCursor % $patients->count()];
                    $service = $services[$serviceCursor % $services->count()];
                    $reason = $reasons[$patientCursor % count($reasons)];
                    $patientCursor++;
                    $serviceCursor++;

                    $duration = $service->default_duration_minutes > 0 ? $service->default_duration_minutes : 30;
                    if ($duration !== 30 && Appointment::hasDoctorOverlap($doctor->id, $scheduledAt, $duration)) {
                        $duration = 30;
                    }

                    $feeCents = (int) $service->default_price_cents;
                    $discountCents = ($patientCursor % 7 === 0) ? 20000 : 0;
                    $coverageKey = $patient->insurer_id ? "{$service->id}:{$patient->insurer_id}" : null;
                    $coverageCents = ($coverageKey && $coverages->has($coverageKey))
                        ? (int) $coverages->get($coverageKey)->coverage_cents
                        : 0;
                    $coverageCents = min($coverageCents, max(0, $feeCents - $discountCents));

                    $status = $this->resolveStatus($isPast, $isToday, $slotIndex, $patientCursor);

                    $arrivedAt = in_array($status, [AppointmentStatus::Completed, AppointmentStatus::InConsultation, AppointmentStatus::WaitingRoom], true)
                        ? $scheduledAt->copy()->subMinutes(10)
                        : null;
                    $startedAt = in_array($status, [AppointmentStatus::Completed, AppointmentStatus::InConsultation], true)
                        ? $scheduledAt->copy()->addMinutes(2)
                        : null;
                    $confirmedAt = in_array($status, [AppointmentStatus::Confirmed, AppointmentStatus::WaitingRoom, AppointmentStatus::InConsultation, AppointmentStatus::Completed], true)
                        ? $scheduledAt->copy()->subDay()
                        : null;

                    $appointment = Appointment::query()->create([
                        'patient_id' => $patient->id,
                        'doctor_id' => $doctor->id,
                        'scheduled_at' => $scheduledAt,
                        'duration_minutes' => $duration,
                        'status' => $status,
                        'waiting_room_arrived_at' => $arrivedAt,
                        'consultation_started_at' => $startedAt,
                        'reason' => $reason,
                        'medical_service_id' => $service->id,
                        'fee_cents' => $feeCents,
                        'discount_cents' => $discountCents,
                        'insurance_coverage_cents' => $coverageCents,
                        'insurer_id' => $patient->insurer_id,
                        'currency' => $service->currency ?: 'DOP',
                        'notes' => self::DEMO_TAG.' Cita generada automáticamente para pruebas.',
                        'confirmation_token' => Str::random(32),
                        'confirmed_at' => $confirmedAt,
                        'reminder_24h_sent_at' => $confirmedAt,
                        'created_by' => $recorder->id,
                    ]);

                    if ($status !== AppointmentStatus::Completed) {
                        continue;
                    }

                    $scenario = $clinicalScenarios[$scenarioCursor % count($clinicalScenarios)];
                    $scenarioCursor++;

                    $consultation = Consultation::query()->create([
                        'appointment_id' => $appointment->id,
                        'patient_id' => $patient->id,
                        'doctor_id' => $doctor->id,
                        'chief_complaint' => $scenario['chief_complaint'],
                        'symptoms' => $scenario['symptoms'],
                        'vital_signs' => $scenario['vitals'],
                        'diagnosis' => $scenario['diagnosis'],
                        'cie10_codes' => $scenario['cie10'],
                        'observations' => self::DEMO_TAG.' '.$scenario['observations'],
                        'medical_service_id' => $service->id,
                        'fee_cents' => $feeCents,
                        'discount_cents' => $discountCents,
                        'insurance_coverage_cents' => $coverageCents,
                        'insurer_id' => $patient->insurer_id,
                        'currency' => $service->currency ?: 'DOP',
                        'signed_at' => $scheduledAt->copy()->addMinutes($duration),
                        'signed_by' => $doctor->id,
                    ]);

                    $prescription = Prescription::query()->create([
                        'consultation_id' => $consultation->id,
                        'patient_id' => $patient->id,
                        'doctor_id' => $doctor->id,
                        'notes' => self::DEMO_TAG.' Seguir indicaciones al pie de la letra.',
                    ]);

                    foreach ($scenario['meds'] as $med) {
                        PrescriptionItem::query()->create([
                            'prescription_id' => $prescription->id,
                            ...$med,
                        ]);
                    }

                    $patientDue = max(0, $feeCents - $discountCents - $coverageCents);

                    // Dejar una pequeña porción de citas recientes sin pago para mostrar cuentas por cobrar
                    if ($day->gte($today->copy()->subDays(3)) && $scenarioCursor % 5 === 0) {
                        continue;
                    }

                    $method = $methods[$scenarioCursor % count($methods)];
                    $amountReceived = $method === PaymentMethod::Cash ? $patientDue : null;

                    $arsClaimStatus = 'none';
                    $arsClaimedAt = null;
                    $arsPaidAt = null;
                    if ($coverageCents > 0 && $patient->insurer_id !== null) {
                        $arsClaimStatus = match ($scenarioCursor % 3) {
                            0 => 'paid',
                            1 => 'submitted',
                            default => 'pending',
                        };
                        if (in_array($arsClaimStatus, ['submitted', 'paid'], true)) {
                            $arsClaimedAt = $scheduledAt->copy()->addDay();
                        }
                        if ($arsClaimStatus === 'paid') {
                            $arsPaidAt = $scheduledAt->copy()->addDays(2);
                        }
                    }

                    $receiptNumber = sprintf('REC-%s-%04d', $year, $receiptCounter);
                    $receiptCounter++;

                    Payment::query()->create([
                        'patient_id' => $patient->id,
                        'appointment_id' => $appointment->id,
                        'consultation_id' => $consultation->id,
                        'medical_service_id' => $service->id,
                        'recorded_by' => $recorder->id,
                        'receipt_number' => $receiptNumber,
                        'concept' => $service->name,
                        'subtotal_cents' => $feeCents,
                        'discount_cents' => $discountCents,
                        'insurance_coverage_cents' => $coverageCents,
                        'amount_cents' => $patientDue,
                        'amount_received_cents' => $amountReceived,
                        'change_cents' => 0,
                        'currency' => $service->currency ?: 'DOP',
                        'method' => $method->value,
                        'reference' => $method === PaymentMethod::Cash ? null : strtoupper(Str::random(8)),
                        'insurance_provider' => $patient->insurer?->name,
                        'insurer_id' => $patient->insurer_id,
                        'authorization_number' => $coverageCents > 0 ? 'AUT-'.random_int(100000, 999999) : null,
                        'ars_claim_status' => $arsClaimStatus,
                        'ars_claimed_at' => $arsClaimedAt,
                        'ars_paid_at' => $arsPaidAt,
                        'notes' => self::DEMO_TAG.' Cobro registrado en prueba.',
                        'status' => PaymentStatus::Paid->value,
                        'paid_at' => $scheduledAt->copy()->addMinutes($duration + 5),
                    ]);
                }
            }

            $waitlistNotes = [
                self::DEMO_TAG.' Solicita adelantar cita si se libera un turno en la mañana.',
                self::DEMO_TAG.' Control pendiente de resultados de laboratorio.',
                self::DEMO_TAG.' Prefiere horario de 09:00 a 11:00.',
                self::DEMO_TAG.' Evaluación general sin urgencia.',
            ];

            $upcomingWeekdays = $this->buildBusinessDaysAround($today, 0, 5);
            foreach ($waitlistNotes as $index => $note) {
                $patient = $patients[($index + 4) % $patients->count()];
                $preferredDate = $upcomingWeekdays[$index % count($upcomingWeekdays)]->toDateString();

                WaitlistEntry::query()->firstOrCreate(
                    [
                        'patient_id' => $patient->id,
                        'notes' => $note,
                    ],
                    [
                        'preferred_date' => $preferredDate,
                        'status' => WaitlistStatus::Waiting,
                    ],
                );
            }
        });
    }

    public function down(): void
    {
        Model::withoutEvents(function (): void {
            $demoAppointmentIds = Appointment::query()
                ->where('notes', 'like', self::DEMO_TAG.'%')
                ->pluck('id');

            $demoConsultationIds = Consultation::query()
                ->where('observations', 'like', self::DEMO_TAG.'%')
                ->pluck('id');

            Payment::query()
                ->where('notes', 'like', self::DEMO_TAG.'%')
                ->delete();

            $prescriptionIds = Prescription::query()
                ->where('notes', 'like', self::DEMO_TAG.'%')
                ->pluck('id');

            if ($prescriptionIds->isNotEmpty()) {
                PrescriptionItem::query()
                    ->whereIn('prescription_id', $prescriptionIds)
                    ->delete();

                Prescription::query()
                    ->whereIn('id', $prescriptionIds)
                    ->delete();
            }

            if ($demoConsultationIds->isNotEmpty()) {
                Consultation::query()
                    ->whereIn('id', $demoConsultationIds)
                    ->delete();
            }

            if ($demoAppointmentIds->isNotEmpty()) {
                Appointment::query()
                    ->whereIn('id', $demoAppointmentIds)
                    ->delete();
            }

            WaitlistEntry::query()
                ->where('notes', 'like', self::DEMO_TAG.'%')
                ->delete();
        });
    }

    /**
     * @return list<Carbon>
     */
    private function buildBusinessDaysAround(Carbon $today, int $pastDays, int $futureDays): array
    {
        $days = [];

        $cursor = $today->copy()->subDay();
        $past = [];
        while (count($past) < $pastDays) {
            if ($cursor->isWeekday()) {
                $past[] = $cursor->copy();
            }
            $cursor->subDay();
        }
        $days = array_reverse($past);

        if ($today->isWeekday()) {
            $days[] = $today->copy();
        }

        $cursor = $today->copy()->addDay();
        $futureCount = 0;
        while ($futureCount < $futureDays) {
            if ($cursor->isWeekday()) {
                $days[] = $cursor->copy();
                $futureCount++;
            }
            $cursor->addDay();
        }

        return $days;
    }

    private function resolveStatus(bool $isPast, bool $isToday, int $slotIndex, int $counter): AppointmentStatus
    {
        if ($isPast) {
            if ($counter % 11 === 0) {
                return AppointmentStatus::Cancelled;
            }
            if ($counter % 13 === 0) {
                return AppointmentStatus::NoShow;
            }

            return AppointmentStatus::Completed;
        }

        if ($isToday) {
            return match ($slotIndex) {
                0 => AppointmentStatus::Completed,
                1 => AppointmentStatus::WaitingRoom,
                2 => AppointmentStatus::Confirmed,
                default => AppointmentStatus::Scheduled,
            };
        }

        return $counter % 2 === 0
            ? AppointmentStatus::Confirmed
            : AppointmentStatus::Scheduled;
    }

    private function nextReceiptSequence(): int
    {
        $year = Carbon::now()->format('Y');
        $prefix = "REC-{$year}-";

        $latest = Payment::query()
            ->where('receipt_number', 'like', "{$prefix}%")
            ->orderByDesc('id')
            ->value('receipt_number');

        if (is_string($latest) && preg_match('/(\d+)$/', $latest, $matches) === 1) {
            return ((int) $matches[1]) + 1;
        }

        return 1;
    }
};
