<?php

namespace App\Http\Controllers;

use App\Enums\AppointmentStatus;
use App\Enums\PaymentStatus;
use App\Models\Appointment;
use App\Models\ClinicalRecord;
use App\Models\Consultation;
use App\Models\GeneratedDocument;
use App\Models\MedicalReport;
use App\Models\MedicalTemplate;
use App\Models\Patient;
use App\Models\Payment;
use App\Support\ClinicTime;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $defaultCurrency = BillingController::clinicDefaultCurrency($user);
        $todayDate = ClinicTime::todayString($user);
        [$todayStartUtc, $todayEndUtc] = ClinicTime::todayUtcRange($user);

        $todayPaymentsByCurrency = Payment::query()
            ->whereBetween('paid_at', [$todayStartUtc, $todayEndUtc])
            ->where('status', PaymentStatus::Paid->value)
            ->selectRaw('currency, SUM(amount_cents) as total_cents, COUNT(*) as count')
            ->groupBy('currency')
            ->get()
            ->mapWithKeys(fn ($row) => [
                (string) ($row->currency ?: $defaultCurrency) => [
                    'currency' => (string) ($row->currency ?: $defaultCurrency),
                    'total_cents' => (int) $row->total_cents,
                    'count' => (int) $row->count,
                ],
            ])
            ->all();

        $primaryTodayCents = $todayPaymentsByCurrency[$defaultCurrency]['total_cents']
            ?? (collect($todayPaymentsByCurrency)->sum('total_cents'));

        $todayAppointmentsQuery = Appointment::query()
            ->whereDate('scheduled_at', $todayDate);

        $appointmentsTodayCount = (clone $todayAppointmentsQuery)->count();

        $waitingRoomAppointments = Appointment::query()
            ->with(['patient:id,first_name,last_name,document_id,allergies', 'doctor:id,name'])
            ->whereDate('scheduled_at', $todayDate)
            ->where('status', AppointmentStatus::WaitingRoom->value)
            ->orderByRaw('COALESCE(waiting_room_arrived_at, scheduled_at) ASC')
            ->get();

        $upcomingToday = Appointment::query()
            ->with(['patient:id,first_name,last_name,document_id,phone,allergies', 'doctor:id,name', 'medicalService:id,name'])
            ->whereDate('scheduled_at', $todayDate)
            ->whereNotIn('status', [AppointmentStatus::Cancelled->value, AppointmentStatus::NoShow->value])
            ->when($user->isDoctor(), fn ($q) => $q->where('doctor_id', $user->id))
            ->orderBy('scheduled_at')
            ->limit(12)
            ->get()
            ->map(fn (Appointment $a) => [
                'id' => $a->id,
                'patient_id' => $a->patient_id,
                'patient_name' => $a->patient?->full_name ?? 'Sin paciente',
                'patient_phone' => $a->patient?->phone,
                'patient_allergies' => $a->patient?->allergies ?? [],
                'doctor_name' => $a->doctor?->name ?? '—',
                'service_name' => $a->medicalService?->name,
                'reason' => $a->reason,
                'scheduled_at' => $a->scheduled_at?->format('Y-m-d\TH:i:s'),
                'duration_minutes' => $a->duration_minutes ?: 30,
                'status' => $a->status->value,
                'status_label' => $a->status->label(),
                'waiting_room_arrived_at' => $a->waiting_room_arrived_at?->toIso8601String(),
                'consultation_url' => $user->canAccessClinicalData() ? route('appointments.consultation', $a) : null,
            ]);

        $pendingChargesCount = Appointment::query()
            ->whereDate('scheduled_at', '>=', ClinicTime::now($user)->subDays(30)->toDateString())
            ->whereNotIn('status', [AppointmentStatus::Cancelled->value, AppointmentStatus::NoShow->value])
            ->whereNotNull('fee_cents')
            ->where('fee_cents', '>', 0)
            ->with('payments:id,appointment_id,amount_cents,status,currency')
            ->get()
            ->filter(fn (Appointment $a) => $a->balanceCents() > 0)
            ->count();

        $stats = [
            'patients' => Patient::query()->count(),
            'appointments_today' => $appointmentsTodayCount,
            'arrivals_waiting' => $waitingRoomAppointments->count(),
            'payments_today_cents' => (int) $primaryTodayCents,
            'payments_today_by_currency' => array_values($todayPaymentsByCurrency),
            'pending_charges_count' => $pendingChargesCount,
            'default_currency' => $defaultCurrency,
        ];

        $clinicalStats = $user->canAccessClinicalData()
            ? [
                'clinical_records' => Consultation::query()->count() + ClinicalRecord::query()->count(),
                'medical_reports' => GeneratedDocument::query()->count() + MedicalReport::query()->count(),
                'active_templates' => MedicalTemplate::query()->where('doctor_id', $user->id)->count(),
            ]
            : null;

        return Inertia::render('Dashboard', [
            'stats' => $stats,
            'clinicalStats' => $clinicalStats,
            'waitingRoom' => $waitingRoomAppointments->map(fn (Appointment $a) => [
                'id' => $a->id,
                'patient_id' => $a->patient_id,
                'patient_name' => $a->patient?->full_name ?? 'Sin paciente',
                'patient_allergies' => $a->patient?->allergies ?? [],
                'doctor_name' => $a->doctor?->name ?? '—',
                'reason' => $a->reason,
                'scheduled_at' => $a->scheduled_at?->format('Y-m-d\TH:i:s'),
                'waiting_room_arrived_at' => $a->waiting_room_arrived_at?->toIso8601String(),
                'consultation_url' => $user->canAccessClinicalData() ? route('appointments.consultation', $a) : null,
            ])->values(),
            'upcomingToday' => $upcomingToday,
            'todayDate' => $todayDate,
        ]);
    }
}
