<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateConsultationScheduleRequest;
use App\Http\Requests\UpdateDoctorProfileRequest;
use App\Models\AuditLog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SettingsController extends Controller
{
    private const PRIVATE_DISK = 'local';

    public function clinic(Request $request): Response
    {
        $doctor = $request->user();

        return Inertia::render('Settings/Clinic', [
            'doctorProfile' => [
                'name' => $doctor->name,
                'email' => $doctor->email,
                'clinic_name' => $doctor->clinic_name ?? '',
                'clinic_address' => $doctor->clinic_address ?? '',
                'clinic_phone' => $doctor->clinic_phone ?? '',
                'specialty' => $doctor->specialty ?? '',
                'license_number' => $doctor->license_number ?? '',
                'has_signature' => (bool) ($doctor->signature_path && Storage::disk(self::PRIVATE_DISK)->exists($doctor->signature_path)),
                'has_stamp' => (bool) ($doctor->stamp_path && Storage::disk(self::PRIVATE_DISK)->exists($doctor->stamp_path)),
                'signature_url' => $doctor->signature_path
                    ? route('settings.profile-asset', ['type' => 'signature']).'?v='.($doctor->updated_at?->timestamp ?? 0)
                    : null,
                'stamp_url' => $doctor->stamp_path
                    ? route('settings.profile-asset', ['type' => 'stamp']).'?v='.($doctor->updated_at?->timestamp ?? 0)
                    : null,
            ],
        ]);
    }

    public function audit(Request $request): Response
    {
        Gate::authorize('viewAny', AuditLog::class);

        $recentLogs = AuditLog::query()
            ->with('user:id,name,role')
            ->latest()
            ->limit(25)
            ->get()
            ->map(fn (AuditLog $log) => [
                'id' => $log->id,
                'user_name' => $log->user?->name ?? 'Sistema',
                'action' => $log->action->value,
                'auditable_type' => class_basename($log->auditable_type),
                'auditable_id' => $log->auditable_id,
                'created_at' => $log->created_at?->toIso8601String(),
            ]);

        return Inertia::render('Settings/Audit', [
            'recentLogs' => $recentLogs,
        ]);
    }

    public function updateClinic(UpdateDoctorProfileRequest $request): RedirectResponse
    {
        $doctor = $request->user();
        $disk = Storage::disk(self::PRIVATE_DISK);

        $updates = [
            'clinic_name' => $request->filled('clinic_name') ? $request->string('clinic_name')->trim()->toString() : null,
            'clinic_address' => $request->filled('clinic_address') ? $request->string('clinic_address')->trim()->toString() : null,
            'clinic_phone' => $request->filled('clinic_phone') ? $request->string('clinic_phone')->trim()->toString() : null,
            'specialty' => $request->filled('specialty') ? $request->string('specialty')->trim()->toString() : null,
            'license_number' => $request->filled('license_number') ? $request->string('license_number')->trim()->toString() : null,
        ];

        if ($request->boolean('remove_signature') && $doctor->signature_path) {
            $disk->delete($doctor->signature_path);
            $updates['signature_path'] = null;
        }

        if ($request->hasFile('signature')) {
            if ($doctor->signature_path) {
                $disk->delete($doctor->signature_path);
            }
            $file = $request->file('signature');
            $ext = strtolower($file->getClientOriginalExtension() ?: 'png');
            $path = "doctor-assets/{$doctor->id}/signature-".Str::random(8).".{$ext}";
            $disk->putFileAs(dirname($path), $file, basename($path));
            $updates['signature_path'] = $path;
        }

        if ($request->boolean('remove_stamp') && $doctor->stamp_path) {
            $disk->delete($doctor->stamp_path);
            $updates['stamp_path'] = null;
        }

        if ($request->hasFile('stamp')) {
            if ($doctor->stamp_path) {
                $disk->delete($doctor->stamp_path);
            }
            $file = $request->file('stamp');
            $ext = strtolower($file->getClientOriginalExtension() ?: 'png');
            $path = "doctor-assets/{$doctor->id}/stamp-".Str::random(8).".{$ext}";
            $disk->putFileAs(dirname($path), $file, basename($path));
            $updates['stamp_path'] = $path;
        }

        $doctor->update($updates);

        return back()->with('success', 'Perfil del consultorio actualizado correctamente.');
    }

    public function schedule(Request $request): Response
    {
        $doctor = $request->user();

        return Inertia::render('Settings/Schedule', [
            'schedule' => $doctor->effectiveConsultationSchedule(),
        ]);
    }

    public function updateSchedule(UpdateConsultationScheduleRequest $request): RedirectResponse
    {
        $doctor = $request->user();
        $validated = $request->validated();

        $days = [];
        for ($d = 1; $d <= 7; $d++) {
            $key = (string) $d;
            $days[$key] = [
                'enabled' => (bool) $validated['days'][$key]['enabled'],
                'start' => (string) $validated['days'][$key]['start'],
                'end' => (string) $validated['days'][$key]['end'],
            ];
        }

        $doctor->update([
            'consultation_schedule' => [
                'slot_minutes' => (int) $validated['slot_minutes'],
                'days' => $days,
            ],
        ]);

        return back()->with('success', 'Horario de consulta guardado. El calendario ahora refleja tu disponibilidad.');
    }

    public function asset(Request $request, string $type): StreamedResponse
    {
        abort_unless(in_array($type, ['signature', 'stamp'], true), 404);

        $doctor = $request->user();
        $path = $type === 'signature' ? $doctor->signature_path : $doctor->stamp_path;
        $disk = Storage::disk(self::PRIVATE_DISK);

        abort_unless($path && $disk->exists($path), 404);

        return $disk->response($path, null, [
            'Content-Type' => $disk->mimeType($path) ?: 'image/png',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
