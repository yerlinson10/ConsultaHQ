<?php

use App\Enums\AppointmentStatus;
use App\Http\Controllers\AgendaController;
use App\Http\Controllers\Auth\AuthenticatedSessionController;
use App\Http\Controllers\PatientController;
use App\Http\Controllers\PatientDocumentController;
use App\Http\Controllers\WaitlistController;
use App\Models\Appointment;
use App\Models\AuditLog;
use App\Models\ClinicalRecord;
use App\Models\DocumentTemplate;
use App\Models\MedicalReport;
use App\Models\Patient;
use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function (Request $request) {
    return $request->user()
        ? redirect('/dashboard')
        : redirect('/login');
})->name('home');

Route::middleware('guest')->group(function (): void {
    Route::get('/login', [AuthenticatedSessionController::class, 'create'])->name('login');
    Route::post('/login', [AuthenticatedSessionController::class, 'store'])->name('login.store');
});

Route::middleware('auth')->group(function (): void {
    Route::post('/logout', [AuthenticatedSessionController::class, 'destroy'])->name('logout');

    Route::get('/dashboard', function (Request $request) {
        $user = $request->user();

        $stats = [
            'patients' => Patient::query()->count(),
            'appointments_today' => Appointment::query()->whereDate('scheduled_at', today())->count(),
            'arrivals_waiting' => Appointment::query()
                ->whereDate('scheduled_at', today())
                ->whereNotNull('waiting_room_arrived_at')
                ->where('status', AppointmentStatus::WaitingRoom->value)
                ->count(),
            'payments_today_cents' => Payment::query()
                ->whereDate('paid_at', today())
                ->where('status', 'paid')
                ->sum('amount_cents'),
        ];

        $clinicalStats = $user->canAccessClinicalData()
            ? [
                'clinical_records' => ClinicalRecord::query()->count(),
                'medical_reports' => MedicalReport::query()->count(),
                'active_templates' => DocumentTemplate::query()->where('is_active', true)->count(),
            ]
            : null;

        return Inertia::render('Dashboard', [
            'stats' => $stats,
            'clinicalStats' => $clinicalStats,
        ]);
    })->name('dashboard');

    Route::get('/agenda', [AgendaController::class, 'index'])
        ->middleware('can:viewAny,'.Appointment::class)
        ->name('agenda');
    Route::post('/appointments', [AgendaController::class, 'store'])
        ->middleware('can:create,'.Appointment::class)
        ->name('appointments.store');
    Route::put('/appointments/{appointment}/reschedule', [AgendaController::class, 'reschedule'])
        ->middleware('can:update,appointment')
        ->name('appointments.reschedule');
    Route::patch('/appointments/{appointment}/status', [AgendaController::class, 'updateStatus'])
        ->middleware('can:updateStatus,appointment')
        ->name('appointments.status');
    Route::delete('/appointments/{appointment}', [AgendaController::class, 'destroy'])
        ->middleware('can:delete,appointment')
        ->name('appointments.destroy');

    Route::post('/waitlist', [WaitlistController::class, 'store'])
        ->name('waitlist.store');
    Route::patch('/waitlist/{waitlistEntry}', [WaitlistController::class, 'update'])
        ->name('waitlist.update');
    Route::post('/waitlist/{waitlistEntry}/convert', [WaitlistController::class, 'convert'])
        ->name('waitlist.convert');
    Route::delete('/waitlist/{waitlistEntry}', [WaitlistController::class, 'destroy'])
        ->name('waitlist.destroy');

    Route::get('/patients', [PatientController::class, 'index'])
        ->middleware('can:viewAny,'.Patient::class)
        ->name('patients.index');
    Route::post('/patients', [PatientController::class, 'store'])
        ->middleware('can:create,'.Patient::class)
        ->name('patients.store');
    Route::get('/patients/{patient}', [PatientController::class, 'show'])
        ->middleware('can:view,patient')
        ->name('patients.show');
    Route::put('/patients/{patient}', [PatientController::class, 'update'])
        ->middleware('can:update,patient')
        ->name('patients.update');
    Route::delete('/patients/{patient}', [PatientController::class, 'destroy'])
        ->middleware('can:delete,patient')
        ->name('patients.destroy');

    Route::post('/patients/{patient}/documents', [PatientDocumentController::class, 'store'])
        ->name('patients.documents.store');
    Route::get('/patients/{patient}/documents/{document}/preview', [PatientDocumentController::class, 'preview'])
        ->name('patients.documents.preview');
    Route::get('/patients/{patient}/documents/{document}/download', [PatientDocumentController::class, 'download'])
        ->name('patients.documents.download');
    Route::patch('/patients/{patient}/documents/{document}/sensitivity', [PatientDocumentController::class, 'toggleSensitivity'])
        ->name('patients.documents.toggle-sensitivity');
    Route::delete('/patients/{patient}/documents/{document}', [PatientDocumentController::class, 'destroy'])
        ->name('patients.documents.destroy');

    Route::get('/billing', function () {
        $payments = Payment::query()
            ->with(['patient:id,first_name,last_name', 'recordedBy:id,name'])
            ->latest('paid_at')
            ->limit(25)
            ->get()
            ->map(fn (Payment $p) => [
                'id' => $p->id,
                'patient_name' => $p->patient?->full_name ?? '—',
                'recorded_by' => $p->recordedBy?->name ?? '—',
                'amount_cents' => $p->amount_cents,
                'currency' => $p->currency,
                'method' => $p->method,
                'status' => $p->status,
                'paid_at' => $p->paid_at?->toIso8601String(),
            ]);

        return Inertia::render('Billing', [
            'payments' => $payments,
        ]);
    })->middleware('can:viewAny,'.Payment::class)->name('billing');

    Route::middleware('role.doctor')->group(function (): void {
        Route::get('/templates', function () {
            $templates = DocumentTemplate::query()
                ->orderBy('name')
                ->get(['id', 'name', 'category', 'is_active', 'updated_at']);

            return Inertia::render('Templates', [
                'templates' => $templates,
            ]);
        })->middleware('can:viewAny,'.DocumentTemplate::class)->name('templates');

        Route::get('/settings', function () {
            $recentLogs = AuditLog::query()
                ->with('user:id,name,role')
                ->latest()
                ->limit(20)
                ->get()
                ->map(fn (AuditLog $log) => [
                    'id' => $log->id,
                    'user_name' => $log->user?->name ?? 'Sistema',
                    'action' => $log->action->value,
                    'auditable_type' => class_basename($log->auditable_type),
                    'auditable_id' => $log->auditable_id,
                    'created_at' => $log->created_at?->toIso8601String(),
                ]);

            return Inertia::render('Settings', [
                'recentLogs' => $recentLogs,
            ]);
        })->middleware('can:viewAny,'.AuditLog::class)->name('settings');
    });
});
