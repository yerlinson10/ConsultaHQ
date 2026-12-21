<?php

namespace App\Http\Controllers;

use App\Enums\AppointmentStatus;
use App\Enums\UserRole;
use App\Http\Requests\RescheduleAppointmentRequest;
use App\Http\Requests\StoreAppointmentRequest;
use App\Http\Requests\UpdateAppointmentStatusRequest;
use App\Models\Appointment;
use App\Models\Patient;
use App\Models\User;
use App\Models\WaitlistEntry;
use App\Services\PatientGeneralReportService;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class AgendaController extends Controller
{
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Appointment::class);

        $rawView = (string) $request->query('view', 'week');
        $view = in_array($rawView, ['day', 'week', 'month', 'list'], true) ? $rawView : 'day';
        $dateParam = (string) $request->query('date', now()->toDateString());
        $doctorFilter = $request->filled('doctor_id') ? (int) $request->query('doctor_id') : null;

        try {
            $anchor = Carbon::parse($dateParam)->startOfDay();
        } catch (\Throwable) {
            $anchor = now()->startOfDay();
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
            ->get(['scheduled_at'])
            ->map(fn (Appointment $a) => $a->scheduled_at->toDateString())
            ->unique()
            ->values()
            ->all();

        $waitingRoom = Appointment::query()
            ->with([
                'patient:id,first_name,last_name,document_id,phone,allergies',
                'doctor:id,name',
            ])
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
            ->get(['id', 'name', 'consultation_schedule']);

        $doctors = $doctorModels->map(fn (User $d) => [
            'id' => $d->id,
            'name' => $d->name,
            'schedule' => $d->effectiveConsultationSchedule(),
        ]);

        $patients = Patient::query()
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->limit(250)
            ->get(['id', 'first_name', 'last_name', 'document_id'])
            ->map(fn (Patient $p) => [
                'id' => $p->id,
                'name' => $p->full_name,
                'document_id' => $p->document_id,
            ]);

        $user = $request->user();
        $feedToken = $user?->calendar_feed_token;
        $feedUrl = $feedToken ? route('calendar.feed', ['token' => $feedToken]) : null;

        $activeDoctor = $doctorFilter !== null
            ? $doctorModels->firstWhere('id', $doctorFilter)
            : ($user?->isDoctor() ? $doctorModels->firstWhere('id', $user->id) : $doctorModels->first());

        $activeSchedule = $activeDoctor
            ? $activeDoctor->effectiveConsultationSchedule()
            : User::defaultConsultationSchedule();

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
            'statusOptions' => AppointmentStatus::options(),
            'canDelete' => (bool) $user?->isDoctor(),
            'calendarSync' => [
                'enabled' => $feedToken !== null,
                'feed_url' => $feedUrl,
                'webcal_url' => $feedUrl ? preg_replace('/^https?:\/\//i', 'webcal://', $feedUrl) : null,
                'created_at' => $user?->calendar_feed_created_at?->toIso8601String(),
            ],
        ]);
    }

    public function store(StoreAppointmentRequest $request): RedirectResponse
    {
        Gate::authorize('create', Appointment::class);

        $status = AppointmentStatus::tryFrom((string) $request->input('status', AppointmentStatus::Scheduled->value))
            ?? AppointmentStatus::Scheduled;

        $attributes = [
            'patient_id' => (int) $request->input('patient_id'),
            'doctor_id' => (int) $request->input('doctor_id'),
            'scheduled_at' => Carbon::parse($request->string('scheduled_at')->toString()),
            'duration_minutes' => (int) $request->input('duration_minutes', 30),
            'status' => $status,
            'reason' => $request->filled('reason') ? $request->string('reason')->trim()->toString() : null,
            'notes' => $request->filled('notes') ? $request->string('notes')->trim()->toString() : null,
            'created_by' => $request->user()?->id,
        ];

        if ($status === AppointmentStatus::WaitingRoom) {
            $attributes['waiting_room_arrived_at'] = now();
        }

        if ($status === AppointmentStatus::InConsultation) {
            $attributes['consultation_started_at'] = now();
        }

        Appointment::query()->create($attributes);

        return back()->with('success', 'Cita agendada correctamente.');
    }

    public function reschedule(RescheduleAppointmentRequest $request, Appointment $appointment): RedirectResponse
    {
        Gate::authorize('update', $appointment);

        $updates = [
            'scheduled_at' => Carbon::parse($request->string('scheduled_at')->toString()),
        ];

        if ($request->filled('duration_minutes')) {
            $updates['duration_minutes'] = (int) $request->input('duration_minutes');
        }

        if ($request->filled('doctor_id')) {
            $updates['doctor_id'] = (int) $request->input('doctor_id');
        }

        if ($request->has('reason')) {
            $updates['reason'] = $request->filled('reason') ? $request->string('reason')->trim()->toString() : null;
        }

        if ($request->has('notes')) {
            $updates['notes'] = $request->filled('notes') ? $request->string('notes')->trim()->toString() : null;
        }

        $appointment->update($updates);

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

        DB::transaction(function () use ($appointment, $updates, $newStatus, $request, $reportService): void {
            $appointment->update($updates);

            if ($newStatus === AppointmentStatus::Completed) {
                $consultation = $appointment->consultation()->first();
                if ($consultation) {
                    $reportService->appendConsultation($consultation, $request->user());
                }
            }
        });

        return back()->with('success', "Estado actualizado a «{$newStatus->label()}».");
    }

    public function destroy(Appointment $appointment): RedirectResponse
    {
        Gate::authorize('delete', $appointment);

        $appointment->delete();

        return back()->with('success', 'Cita eliminada.');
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
            'doctor_id' => $appointment->doctor_id,
            'doctor_name' => $appointment->doctor?->name ?? '—',
            'scheduled_at' => $appointment->scheduled_at?->format('Y-m-d\TH:i:s'),
            'duration_minutes' => $appointment->duration_minutes ?: 30,
            'status' => $appointment->status->value,
            'status_label' => $appointment->status->label(),
            'waiting_room_arrived_at' => $appointment->waiting_room_arrived_at?->toIso8601String(),
            'consultation_started_at' => $appointment->consultation_started_at?->toIso8601String(),
            'reason' => $appointment->reason,
            'notes' => $appointment->notes,
        ];
    }
}
