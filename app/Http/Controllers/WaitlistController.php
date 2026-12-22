<?php

namespace App\Http\Controllers;

use App\Enums\AppointmentStatus;
use App\Enums\WaitlistStatus;
use App\Http\Requests\ConvertWaitlistEntryRequest;
use App\Http\Requests\StoreWaitlistEntryRequest;
use App\Models\Appointment;
use App\Models\User;
use App\Models\WaitlistEntry;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class WaitlistController extends Controller
{
    public function store(StoreWaitlistEntryRequest $request): RedirectResponse
    {
        Gate::authorize('create', WaitlistEntry::class);

        WaitlistEntry::query()->create([
            'patient_id' => (int) $request->input('patient_id'),
            'preferred_date' => $request->filled('preferred_date') ? $request->input('preferred_date') : null,
            'notes' => $request->filled('notes') ? $request->string('notes')->trim()->toString() : null,
            'status' => WaitlistStatus::Waiting,
        ]);

        return back()->with('success', 'Paciente agregado a la lista de espera.');
    }

    public function update(Request $request, WaitlistEntry $waitlistEntry): RedirectResponse
    {
        Gate::authorize('update', $waitlistEntry);

        $validated = $request->validate([
            'preferred_date' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'status' => ['sometimes', Rule::enum(WaitlistStatus::class)],
        ]);

        $waitlistEntry->update($validated);

        return back()->with('success', 'Entrada de lista de espera actualizada.');
    }

    public function convert(ConvertWaitlistEntryRequest $request, WaitlistEntry $waitlistEntry): RedirectResponse
    {
        Gate::authorize('convert', $waitlistEntry);

        $doctorId = (int) $request->input('doctor_id');
        $scheduledAt = Carbon::parse($request->string('scheduled_at')->toString());
        $duration = (int) $request->input('duration_minutes', 30);

        DB::transaction(function () use ($request, $waitlistEntry, $doctorId, $scheduledAt, $duration): void {
            $lockedEntry = WaitlistEntry::query()->whereKey($waitlistEntry->id)->lockForUpdate()->first();
            if (! $lockedEntry || $lockedEntry->status !== WaitlistStatus::Waiting) {
                throw ValidationException::withMessages([
                    'waitlist_entry' => 'Esta entrada ya fue convertida o no está en espera.',
                ]);
            }

            User::query()->whereKey($doctorId)->lockForUpdate()->first();
            if (Appointment::hasDoctorOverlap($doctorId, $scheduledAt, $duration)) {
                throw ValidationException::withMessages([
                    'scheduled_at' => 'El médico ya tiene una cita que se solapa con ese horario.',
                ]);
            }

            Appointment::query()->create([
                'patient_id' => $lockedEntry->patient_id,
                'doctor_id' => $doctorId,
                'scheduled_at' => $scheduledAt,
                'duration_minutes' => $duration,
                'status' => AppointmentStatus::Scheduled,
                'reason' => $request->filled('reason') ? $request->string('reason')->trim()->toString() : 'Reasignación desde lista de espera',
                'notes' => $request->filled('notes')
                    ? $request->string('notes')->trim()->toString()
                    : $lockedEntry->notes,
                'confirmation_token' => Str::random(40),
                'created_by' => $request->user()?->id,
            ]);

            $lockedEntry->update([
                'status' => WaitlistStatus::Scheduled,
            ]);
        });

        return back()->with('success', 'Entrada convertida en cita real.');
    }

    public function destroy(WaitlistEntry $waitlistEntry): RedirectResponse
    {
        Gate::authorize('delete', $waitlistEntry);

        $waitlistEntry->delete();

        return back()->with('success', 'Entrada eliminada de la lista de espera.');
    }
}
