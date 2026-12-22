<?php

namespace App\Http\Controllers;

use App\Enums\AppointmentStatus;
use App\Enums\UserRole;
use App\Http\Requests\RescheduleAppointmentRequest;
use App\Http\Requests\StoreAppointmentRequest;
use App\Http\Requests\UpdateAppointmentStatusRequest;
use App\Models\Appointment;
use App\Models\Insurer;
use App\Models\MedicalService;
use App\Models\Patient;
use App\Models\User;
use App\Models\WaitlistEntry;
use App\Services\PatientGeneralReportService;
use App\Support\ClinicTime;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Illuminate\View\View;
use Inertia\Inertia;
use Inertia\Response;

class AgendaController extends Controller
{
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Appointment::class);

        $user = $request->user();
        $todayDate = ClinicTime::todayString($user);

        $rawView = (string) $request->query('view', 'week');
        $view = in_array($rawView, ['day', 'week', 'month', 'list'], true) ? $rawView : 'day';
        $dateParam = (string) $request->query('date', $todayDate);
        $doctorFilter = $request->filled('doctor_id') ? (int) $request->query('doctor_id') : null;

        try {
            $anchor = Carbon::parse($dateParam)->startOfDay();
        } catch (\Throwable) {
            $anchor = Carbon::parse($todayDate)->startOfDay();
        }

        if ($view === 'month') {
            $rangeStart = $anchor->copy()->startOfMonth()->startOfWeek(Carbon::MONDAY);
            $rangeEnd = $anchor->copy()->endOfMonth()->endOfWeek(Carbon::SUNDAY);
        } elseif ($view === 'week') {
            $rangeStart = $anchor->copy()->startOfWeek(Carbon::MONDAY);
            $rangeEnd = $rangeStart->copy()->endOfWeek(Carbon::SUNDAY);
        } else {
            $rangeStart = $anchor->copy()->startOfDay();
            $rangeEnd = $anchor->copy()->endOfDay();
        }

        $appointments = Appointment::query()
            ->with([
                'patient:id,first_name,last_name,document_id,phone,allergies',
                'doctor:id,name',
                'medicalService:id,name',
                'payments:id,appointment_id,amount_cents,status,currency',
            ])
            ->whereBetween('scheduled_at', [$rangeStart, $rangeEnd])
            ->when($doctorFilter !== null, fn ($q) => $q->where('doctor_id', $doctorFilter))
            ->orderBy('scheduled_at')
            ->get()
            ->map(fn (Appointment $a) => $this->serializeAppointment($a));

        // Lightweight date dots for the mini-calendar covering the anchor month (± 7 days padding)
        $miniStart = $anchor->copy()->startOfMonth()->subDays(7)->startOfDay();
        $miniEnd = $anchor->copy()->endOfMonth()->addDays(7)->endOfDay();
        $busyDates = Appointment::query()
            ->whereBetween('scheduled_at', [$miniStart, $miniEnd])
            ->where('status', '!=', AppointmentStatus::Cancelled->value)
            ->when($doctorFilter !== null, fn ($q) => $q->where('doctor_id', $doctorFilter))
            ->selectRaw('DATE(scheduled_at) as d')
            ->distinct()
            ->pluck('d')
            ->filter()
            ->values()
            ->all();

        // Waiting room scoped to today so stale check-ins from prior days never pile up
        $waitingRoom = Appointment::query()
            ->with([
                'patient:id,first_name,last_name,document_id,phone,allergies',
                'doctor:id,name',
                'medicalService:id,name',
                'payments:id,appointment_id,amount_cents,status,currency',
            ])
            ->whereDate('scheduled_at', $todayDate)
            ->where('status', AppointmentStatus::WaitingRoom->value)
            ->orderByRaw('COALESCE(waiting_room_arrived_at, scheduled_at) ASC')
            ->get()
            ->map(fn (Appointment $a) => $this->serializeAppointment($a));

        $waitlist = WaitlistEntry::query()
            ->waiting()
            ->with('patient:id,first_name,last_name,document_id,phone')
            ->orderByRaw('CASE WHEN preferred_date IS NULL THEN 1 ELSE 0 END ASC')
            ->orderBy('preferred_date')
            ->orderBy('created_at')
            ->limit(100)
            ->get()
            ->map(fn (WaitlistEntry $entry) => [
                'id' => $entry->id,
                'patient_id' => $entry->patient_id,
                'patient_name' => $entry->patient?->full_name ?? 'Sin paciente',
                'patient_document' => $entry->patient?->document_id,
                'patient_phone' => $entry->patient?->phone,
                'preferred_date' => $entry->preferred_date?->format('Y-m-d'),
                'notes' => $entry->notes,
                'status' => $entry->status->value,
                'created_at' => $entry->created_at?->toIso8601String(),
            ]);

        $doctorModels = User::query()
            ->where('role', UserRole::Doctor->value)
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'consultation_schedule', 'schedule_blocked_dates']);

        $doctors = $doctorModels->map(fn (User $d) => [
            'id' => $d->id,
            'name' => $d->name,
            'schedule' => $d->effectiveConsultationSchedule(),
        ]);

        $patients = Patient::query()
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->limit(100)
            ->get(['id', 'first_name', 'last_name', 'document_id', 'insurer_id', 'insurance_provider'])
            ->map(fn (Patient $p) => [
                'id' => $p->id,
                'name' => $p->full_name,
                'document_id' => $p->document_id,
                'insurer_id' => $p->insurer_id,
                'insurance_provider' => $p->insurance_provider,
            ]);

        $feedToken = $user?->calendar_feed_token;
        $feedUrl = $feedToken ? route('calendar.feed', ['token' => $feedToken]) : null;

        $activeDoctor = $doctorFilter !== null
            ? $doctorModels->firstWhere('id', $doctorFilter)
            : ($user?->isDoctor() ? $doctorModels->firstWhere('id', $user->id) : $doctorModels->first());

        $activeSchedule = $activeDoctor
            ? $activeDoctor->effectiveConsultationSchedule()
            : User::defaultConsultationSchedule();

        $services = MedicalService::query()
            ->active()
            ->with('insurerCoverages:id,medical_service_id,insurer_id,coverage_cents')
            ->orderBy('name')
            ->get()
            ->map(fn (MedicalService $s) => [
                'id' => $s->id,
                'name' => $s->name,
                'code' => $s->code,
                'default_price_cents' => $s->default_price_cents,
                'currency' => $s->currency,
                'default_duration_minutes' => $s->default_duration_minutes,
                'insurer_coverages' => $s->insurerCoverages
                    ->mapWithKeys(fn ($c) => [(string) $c->insurer_id => $c->coverage_cents])
                    ->all(),
            ]);

        $insurers = Insurer::query()
            ->active()
            ->orderBy('name')
            ->get(['id', 'name', 'code'])
            ->map(fn (Insurer $ins) => [
                'id' => $ins->id,
                'name' => $ins->name,
                'code' => $ins->code,
                'is_active' => true,
            ]);

        return Inertia::render('Agenda/Index', [
            'view' => $view,
            'date' => $anchor->toDateString(),
            'rangeStart' => $rangeStart->toDateString(),
            'rangeEnd' => $rangeEnd->toDateString(),
            'appointments' => $appointments,
            'busyDates' => $busyDates,
            'selectedDoctorId' => $doctorFilter,
            'activeSchedule' => $activeSchedule,
            'waitingRoom' => $waitingRoom,
            'waitlist' => $waitlist,
            'doctors' => $doctors,
            'patients' => $patients,
            'services' => $services,
            'insurers' => $insurers,
            'defaultCurrency' => BillingController::clinicDefaultCurrency($user),
            'statusOptions' => AppointmentStatus::options(),
            'canDelete' => (bool) $user?->isDoctor(),
            'calendarSync' => [
                'enabled' => $feedToken !== null,
                'feed_url' => $feedUrl,
                'webcal_url' => $feedUrl ? preg_replace('/^https?:\/\//i', 'webcal://', $feedUrl) : null,
                'privacy_mode' => (bool) ($user?->ical_privacy_mode ?? false),
                'created_at' => $user?->calendar_feed_created_at?->toIso8601String(),
            ],
        ]);
    }

    /**
     * Returns occupied slots for a given doctor & date so cross-day conflict checking in the booking modal is always accurate.
     */
    public function daySlots(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Appointment::class);

        $date = trim((string) $request->query('date', ''));
        $doctorId = $request->integer('doctor_id');

        if ($date === '' || $doctorId <= 0) {
            return response()->json(['slots' => []]);
        }

        try {
            $day = Carbon::parse($date);
        } catch (\Throwable) {
            return response()->json(['slots' => []]);
        }

        $slots = Appointment::query()
            ->where('doctor_id', $doctorId)
            ->whereDate('scheduled_at', $day->toDateString())
            ->whereIn('status', AppointmentStatus::blockingValues())
            ->orderBy('scheduled_at')
            ->get(['id', 'scheduled_at', 'duration_minutes', 'status', 'patient_id'])
            ->map(fn (Appointment $a) => [
                'id' => $a->id,
                'doctor_id' => $doctorId,
                'scheduled_at' => $a->scheduled_at?->format('Y-m-d\TH:i:s'),
                'duration_minutes' => $a->duration_minutes ?: 30,
                'status' => $a->status->value,
            ]);

        return response()->json(['slots' => $slots]);
    }

    public function store(StoreAppointmentRequest $request): RedirectResponse
    {
        Gate::authorize('create', Appointment::class);

        $status = AppointmentStatus::tryFrom((string) $request->input('status', AppointmentStatus::Scheduled->value))
            ?? AppointmentStatus::Scheduled;

        $defaultCurrency = BillingController::clinicDefaultCurrency($request->user());
        $doctorId = (int) $request->input('doctor_id');
        $scheduledAt = Carbon::parse($request->string('scheduled_at')->toString());
        $durationMinutes = (int) $request->input('duration_minutes', 30);

        DB::transaction(function () use ($request, $status, $defaultCurrency, $doctorId, $scheduledAt, $durationMinutes): void {
            // Serialize concurrent bookings per doctor
            User::query()->whereKey($doctorId)->lockForUpdate()->first();

            if (Appointment::hasDoctorOverlap($doctorId, $scheduledAt, $durationMinutes)) {
                throw ValidationException::withMessages([
                    'scheduled_at' => 'El médico ya tiene una cita que se solapa con ese horario.',
                ]);
            }

            $attributes = [
                'patient_id' => (int) $request->input('patient_id'),
                'doctor_id' => $doctorId,
                'scheduled_at' => $scheduledAt,
                'duration_minutes' => $durationMinutes,
                'status' => $status,
                'reason' => $request->filled('reason') ? $request->string('reason')->trim()->toString() : null,
                'medical_service_id' => $request->filled('medical_service_id') ? (int) $request->input('medical_service_id') : null,
                'fee_cents' => $request->has('fee_cents') && $request->input('fee_cents') !== null && $request->input('fee_cents') !== ''
                    ? (int) $request->input('fee_cents')
                    : null,
                'discount_cents' => (int) $request->input('discount_cents', 0),
                'insurance_coverage_cents' => (int) $request->input('insurance_coverage_cents', 0),
                'insurer_id' => $request->filled('insurer_id') ? (int) $request->input('insurer_id') : null,
                'currency' => $request->filled('currency') ? $request->string('currency')->toString() : $defaultCurrency,
                'notes' => $request->filled('notes') ? $request->string('notes')->trim()->toString() : null,
                'confirmation_token' => Str::random(40),
                'created_by' => $request->user()?->id,
            ];

            if ($status === AppointmentStatus::WaitingRoom) {
                $attributes['waiting_room_arrived_at'] = now();
            }

            if ($status === AppointmentStatus::InConsultation) {
                $attributes['consultation_started_at'] = now();
            }

            Appointment::query()->create($attributes);
        });

        return back()->with('success', 'Cita agendada correctamente.');
    }

    public function reschedule(RescheduleAppointmentRequest $request, Appointment $appointment): RedirectResponse
    {
        Gate::authorize('update', $appointment);

        $scheduledAt = Carbon::parse($request->string('scheduled_at')->toString());
        $durationMinutes = $request->filled('duration_minutes')
            ? (int) $request->input('duration_minutes')
            : ($appointment->duration_minutes ?: 30);
        $doctorId = $request->filled('doctor_id')
            ? (int) $request->input('doctor_id')
            : $appointment->doctor_id;

        DB::transaction(function () use ($request, $appointment, $scheduledAt, $durationMinutes, $doctorId): void {
            User::query()->whereKey($doctorId)->lockForUpdate()->first();

            if (Appointment::hasDoctorOverlap($doctorId, $scheduledAt, $durationMinutes, $appointment->id)) {
                throw ValidationException::withMessages([
                    'scheduled_at' => 'El médico ya tiene una cita que se solapa con ese horario.',
                ]);
            }

            $updates = [
                'scheduled_at' => $scheduledAt,
                'duration_minutes' => $durationMinutes,
                'doctor_id' => $doctorId,
            ];

            if ($request->has('reason')) {
                $updates['reason'] = $request->filled('reason') ? $request->string('reason')->trim()->toString() : null;
            }

            if ($request->has('medical_service_id')) {
                $updates['medical_service_id'] = $request->filled('medical_service_id') ? (int) $request->input('medical_service_id') : null;
            }

            if ($request->has('fee_cents')) {
                $updates['fee_cents'] = $request->input('fee_cents') !== null && $request->input('fee_cents') !== ''
                    ? (int) $request->input('fee_cents')
                    : null;
            }

            if ($request->has('discount_cents')) {
                $updates['discount_cents'] = (int) $request->input('discount_cents', 0);
            }

            if ($request->has('insurance_coverage_cents')) {
                $updates['insurance_coverage_cents'] = (int) $request->input('insurance_coverage_cents', 0);
            }

            if ($request->has('insurer_id')) {
                $updates['insurer_id'] = $request->filled('insurer_id') ? (int) $request->input('insurer_id') : null;
            }

            if ($request->filled('currency')) {
                $updates['currency'] = $request->string('currency')->toString();
            }

            if ($request->has('notes')) {
                $updates['notes'] = $request->filled('notes') ? $request->string('notes')->trim()->toString() : null;
            }

            $appointment->update($updates);
        });

        return back()->with('success', 'Cita reprogramada correctamente.');
    }

    public function updateStatus(
        UpdateAppointmentStatusRequest $request,
        Appointment $appointment,
        PatientGeneralReportService $reportService,
    ): RedirectResponse {
        Gate::authorize('updateStatus', $appointment);

        $newStatus = AppointmentStatus::from($request->string('status')->toString());

        $updates = ['status' => $newStatus];

        if ($newStatus === AppointmentStatus::WaitingRoom) {
            $updates['waiting_room_arrived_at'] = now();
        }

        if ($newStatus === AppointmentStatus::InConsultation) {
            $updates['consultation_started_at'] = now();
        }

        if ($newStatus === AppointmentStatus::Confirmed) {
            $updates['confirmed_at'] = now();
        }

        DB::transaction(function () use ($appointment, $updates, $newStatus, $request, $reportService): void {
            $appointment->update($updates);

            if ($newStatus === AppointmentStatus::Completed) {
                $consultation = $appointment->consultation()->first();
                if ($consultation) {
                    $reportService->appendConsultation($consultation, $request->user());
                }
            }
        });

        if ($newStatus === AppointmentStatus::Cancelled) {
            $matchingWaitlist = WaitlistEntry::query()
                ->waiting()
                ->where(function ($q) use ($appointment) {
                    $q->whereNull('preferred_date')
                        ->orWhereDate('preferred_date', $appointment->scheduled_at->toDateString());
                })
                ->count();

            if ($matchingWaitlist > 0) {
                return back()->with(
                    'success',
                    "Cita cancelada. Hay {$matchingWaitlist} paciente(s) en lista de espera compatibles para este espacio.",
                );
            }
        }

        return back()->with('success', "Estado actualizado a «{$newStatus->label()}».");
    }

    public function destroy(Appointment $appointment): RedirectResponse
    {
        Gate::authorize('delete', $appointment);

        $appointment->delete();

        return back()->with('success', 'Cita eliminada.');
    }

    /**
     * Public 1-click appointment confirmation link sent in reminder emails.
     */
    public function confirmByToken(string $token): View
    {
        $appointment = Appointment::query()
            ->with(['patient:id,first_name,last_name', 'doctor:id,name,clinic_name,clinic_address,clinic_phone'])
            ->where('confirmation_token', $token)
            ->firstOrFail();

        if ($appointment->status === AppointmentStatus::Scheduled) {
            $appointment->update([
                'status' => AppointmentStatus::Confirmed,
                'confirmed_at' => now(),
            ]);
        }

        return view('appointments.confirmed', [
            'appointment' => $appointment,
            'clinicName' => $appointment->doctor?->clinic_name ?: config('app.name', 'ConsultaHQ'),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function serializeAppointment(Appointment $appointment): array
    {
        return [
            'id' => $appointment->id,
            'patient_id' => $appointment->patient_id,
            'patient_name' => $appointment->patient?->full_name ?? 'Sin paciente',
            'patient_document' => $appointment->patient?->document_id,
            'patient_phone' => $appointment->patient?->phone,
            'patient_has_allergies' => $appointment->patient?->hasAllergies() ?? false,
            'patient_allergies' => $appointment->patient?->allergies ?? [],
            'doctor_id' => $appointment->doctor_id,
            'doctor_name' => $appointment->doctor?->name ?? '—',
            'scheduled_at' => $appointment->scheduled_at?->format('Y-m-d\TH:i:s'),
            'duration_minutes' => $appointment->duration_minutes ?: 30,
            'status' => $appointment->status->value,
            'status_label' => $appointment->status->label(),
            'waiting_room_arrived_at' => $appointment->waiting_room_arrived_at?->toIso8601String(),
            'consultation_started_at' => $appointment->consultation_started_at?->toIso8601String(),
            'confirmed_at' => $appointment->confirmed_at?->toIso8601String(),
            'reason' => $appointment->reason,
            'medical_service_id' => $appointment->medical_service_id,
            'service_name' => $appointment->medicalService?->name,
            'fee_cents' => $appointment->fee_cents,
            'discount_cents' => $appointment->discount_cents,
            'insurance_coverage_cents' => $appointment->insurance_coverage_cents,
            'insurer_id' => $appointment->insurer_id,
            'patient_due_cents' => $appointment->patientDueCents(),
            'paid_cents' => $appointment->paidCents(),
            'balance_cents' => $appointment->balanceCents(),
            'currency' => $appointment->currency ?: 'DOP',
            'payment_status' => $appointment->paymentStatus(),
            'notes' => $appointment->notes,
        ];
    }
}
