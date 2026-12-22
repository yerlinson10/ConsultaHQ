<?php

namespace App\Http\Controllers;

use App\Enums\Currency;
use App\Http\Requests\UpdateConsultationScheduleRequest;
use App\Http\Requests\UpdateDoctorProfileRequest;
use App\Models\AuditLog;
use App\Models\User;
use App\Support\ClinicTime;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SettingsController extends Controller
{
    private const PRIVATE_DISK = 'local';

    private const MODEL_LABELS = [
        'Patient' => 'Paciente',
        'Appointment' => 'Cita',
        'Consultation' => 'Consulta',
        'Prescription' => 'Receta',
        'Payment' => 'Cobro',
        'MedicalService' => 'Servicio médico',
        'Insurer' => 'Aseguradora / ARS',
        'MedicalTemplate' => 'Plantilla médica',
        'PatientDocument' => 'Documento paciente',
        'GeneratedDocument' => 'Documento emitido',
        'WaitlistEntry' => 'Lista de espera',
        'User' => 'Usuario',
    ];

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
                'clinic_rnc' => $doctor->clinic_rnc ?? '',
                'clinic_email' => $doctor->clinic_email ?? '',
                'clinic_website' => $doctor->clinic_website ?? '',
                'specialty' => $doctor->specialty ?? '',
                'default_currency' => $doctor->default_currency ?: Currency::DOP->value,
                'timezone' => $doctor->timezone ?: ClinicTime::DEFAULT_TIMEZONE,
                'license_number' => $doctor->license_number ?? '',
                'has_signature' => (bool) ($doctor->signature_path && Storage::disk(self::PRIVATE_DISK)->exists($doctor->signature_path)),
                'has_stamp' => (bool) ($doctor->stamp_path && Storage::disk(self::PRIVATE_DISK)->exists($doctor->stamp_path)),
                'has_clinic_logo' => (bool) ($doctor->clinic_logo_path && Storage::disk(self::PRIVATE_DISK)->exists($doctor->clinic_logo_path)),
                'signature_url' => $doctor->signature_path
                    ? route('settings.profile-asset', ['type' => 'signature']).'?v='.($doctor->updated_at?->timestamp ?? 0)
                    : null,
                'stamp_url' => $doctor->stamp_path
                    ? route('settings.profile-asset', ['type' => 'stamp']).'?v='.($doctor->updated_at?->timestamp ?? 0)
                    : null,
                'clinic_logo_url' => $doctor->clinic_logo_path
                    ? route('settings.profile-asset', ['type' => 'logo']).'?v='.($doctor->updated_at?->timestamp ?? 0)
                    : null,
            ],
            'currencies' => Currency::options(),
            'timezones' => ClinicTime::timezoneOptions(),
        ]);
    }

    public function audit(Request $request): Response
    {
        Gate::authorize('viewAny', AuditLog::class);

        $actionFilter = trim((string) $request->query('action', ''));
        $modelFilter = trim((string) $request->query('model', ''));
        $userFilter = $request->filled('user_id') ? (int) $request->query('user_id') : null;

        $paginator = AuditLog::query()
            ->with('user:id,name,role')
            ->when($actionFilter !== '' && $actionFilter !== 'all', fn ($q) => $q->where('action', $actionFilter))
            ->when($modelFilter !== '' && $modelFilter !== 'all', fn ($q) => $q->where('auditable_type', 'like', "%\\{$modelFilter}"))
            ->when($userFilter !== null, fn ($q) => $q->where('user_id', $userFilter))
            ->latest()
            ->paginate(25)
            ->withQueryString();

        $redactedKeys = ['password', 'remember_token', 'calendar_feed_token', 'two_factor_secret', 'two_factor_recovery_codes'];

        $recentLogs = $paginator->getCollection()
            ->map(function (AuditLog $log) use ($redactedKeys) {
                $baseModel = class_basename($log->auditable_type);

                return [
                    'id' => $log->id,
                    'user_name' => $log->user?->name ?? 'Sistema',
                    'action' => $log->action->value,
                    'auditable_type' => $baseModel,
                    'auditable_label' => self::MODEL_LABELS[$baseModel] ?? $baseModel,
                    'auditable_id' => $log->auditable_id,
                    'old_values' => is_array($log->old_values) ? Arr::except($log->old_values, $redactedKeys) : null,
                    'new_values' => is_array($log->new_values) ? Arr::except($log->new_values, $redactedKeys) : null,
                    'ip_address' => $log->ip_address,
                    'created_at' => $log->created_at?->toIso8601String(),
                ];
            })
            ->values();

        $users = User::query()
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (User $u) => ['id' => $u->id, 'name' => $u->name]);

        return Inertia::render('Settings/Audit', [
            'recentLogs' => $recentLogs,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'total' => $paginator->total(),
                'prev_page_url' => $paginator->previousPageUrl(),
                'next_page_url' => $paginator->nextPageUrl(),
            ],
            'filters' => [
                'action' => $actionFilter ?: 'all',
                'model' => $modelFilter ?: 'all',
                'user_id' => $userFilter ? (string) $userFilter : 'all',
            ],
            'users' => $users,
            'modelOptions' => collect(self::MODEL_LABELS)->map(fn ($label, $value) => [
                'value' => $value,
                'label' => $label,
            ])->values(),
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
            'clinic_rnc' => $request->filled('clinic_rnc') ? $request->string('clinic_rnc')->trim()->toString() : null,
            'clinic_email' => $request->filled('clinic_email') ? $request->string('clinic_email')->trim()->toString() : null,
            'clinic_website' => $request->filled('clinic_website') ? $request->string('clinic_website')->trim()->toString() : null,
            'specialty' => $request->filled('specialty') ? $request->string('specialty')->trim()->toString() : null,
            'default_currency' => $request->filled('default_currency')
                ? $request->string('default_currency')->toString()
                : ($doctor->default_currency ?: Currency::DOP->value),
            'timezone' => $request->filled('timezone')
                ? $request->string('timezone')->toString()
                : ($doctor->timezone ?: ClinicTime::DEFAULT_TIMEZONE),
            'license_number' => $request->filled('license_number') ? $request->string('license_number')->trim()->toString() : null,
        ];

        $assetFields = [
            ['input' => 'signature', 'remove' => 'remove_signature', 'column' => 'signature_path', 'prefix' => 'signature'],
            ['input' => 'stamp', 'remove' => 'remove_stamp', 'column' => 'stamp_path', 'prefix' => 'stamp'],
            ['input' => 'clinic_logo', 'remove' => 'remove_clinic_logo', 'column' => 'clinic_logo_path', 'prefix' => 'logo'],
        ];

        foreach ($assetFields as $asset) {
            $col = $asset['column'];
            $oldPath = $doctor->{$col};

            if ($request->boolean($asset['remove']) && $oldPath) {
                $disk->delete($oldPath);
                $updates[$col] = null;
            }

            if ($request->hasFile($asset['input'])) {
                if ($oldPath) {
                    $disk->delete($oldPath);
                }
                $file = $request->file($asset['input']);
                $ext = strtolower($file->extension() ?: 'png');
                $path = "doctor-assets/{$doctor->id}/{$asset['prefix']}-".Str::random(8).".{$ext}";
                $disk->putFileAs(dirname($path), $file, basename($path));
                $updates[$col] = $path;
            }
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
            $breakStart = isset($validated['days'][$key]['break_start']) && $validated['days'][$key]['break_start'] !== ''
                ? (string) $validated['days'][$key]['break_start']
                : null;
            $breakEnd = isset($validated['days'][$key]['break_end']) && $validated['days'][$key]['break_end'] !== ''
                ? (string) $validated['days'][$key]['break_end']
                : null;

            $days[$key] = [
                'enabled' => (bool) $validated['days'][$key]['enabled'],
                'start' => (string) $validated['days'][$key]['start'],
                'end' => (string) $validated['days'][$key]['end'],
                'break_start' => ($breakStart && $breakEnd) ? $breakStart : null,
                'break_end' => ($breakStart && $breakEnd) ? $breakEnd : null,
            ];
        }

        $blockedDates = collect($validated['blocked_dates'] ?? [])
            ->filter(fn ($item) => is_array($item) && ! empty($item['date']))
            ->unique('date')
            ->sortBy('date')
            ->map(fn ($item) => [
                'date' => (string) $item['date'],
                'reason' => trim((string) ($item['reason'] ?? '')),
            ])
            ->values()
            ->all();

        $doctor->update([
            'consultation_schedule' => [
                'slot_minutes' => (int) $validated['slot_minutes'],
                'days' => $days,
            ],
            'schedule_blocked_dates' => $blockedDates,
        ]);

        return back()->with('success', 'Horario de consulta guardado. El calendario ahora refleja tu disponibilidad.');
    }

    public function asset(Request $request, string $type): StreamedResponse
    {
        abort_unless(in_array($type, ['signature', 'stamp', 'logo'], true), 404);

        $doctor = $request->user();
        $path = match ($type) {
            'signature' => $doctor->signature_path,
            'stamp' => $doctor->stamp_path,
            'logo' => $doctor->clinic_logo_path,
        };
        $disk = Storage::disk(self::PRIVATE_DISK);

        abort_unless($path && $disk->exists($path), 404);

        return $disk->response($path, null, [
            'Content-Type' => $disk->mimeType($path) ?: 'image/png',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
