<?php

use App\Enums\AppointmentStatus;
use App\Http\Controllers\AgendaController;
use App\Http\Controllers\Auth\AuthenticatedSessionController;
use App\Http\Controllers\CalendarSyncController;
use App\Http\Controllers\ClinicalPdfController;
use App\Http\Controllers\ConsultationController;
use App\Http\Controllers\GeneratedDocumentController;
use App\Http\Controllers\MedicalTemplateController;
use App\Http\Controllers\PatientController;
use App\Http\Controllers\PatientDocumentController;
use App\Http\Controllers\SettingsController;
use App\Http\Controllers\WaitlistController;
use App\Models\Appointment;
use App\Models\AuditLog;
use App\Models\ClinicalRecord;
use App\Models\Consultation;
use App\Models\MedicalReport;
use App\Models\MedicalTemplate;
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

// Public token-authenticated RFC 5545 iCalendar subscription feed for Google & Apple Calendar
Route::get('/calendar/feed/{token}.ics', [CalendarSyncController::class, 'feed'])
    ->where('token', '[A-Za-z0-9]+')
    ->name('calendar.feed');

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
                'clinical_records' => Consultation::query()->count() + ClinicalRecord::query()->count(),
                'medical_reports' => MedicalReport::query()->count(),
                'active_templates' => MedicalTemplate::query()->where('doctor_id', $user->id)->count(),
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
    Route::get('/appointments/{appointment}/ics', [CalendarSyncController::class, 'downloadAppointmentIcs'])
        ->middleware('can:viewAny,'.Appointment::class)
        ->name('appointments.ics');
    Route::post('/agenda/calendar-sync/token', [CalendarSyncController::class, 'generateToken'])
        ->middleware('can:viewAny,'.Appointment::class)
        ->name('agenda.calendar-sync.generate');
    Route::delete('/agenda/calendar-sync/token', [CalendarSyncController::class, 'revokeToken'])
        ->middleware('can:viewAny,'.Appointment::class)
        ->name('agenda.calendar-sync.revoke');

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
    Route::post('/patients/quick', [PatientController::class, 'quickStore'])
        ->middleware('can:create,'.Patient::class)
        ->name('patients.quick-store');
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
        Route::get('/templates', [MedicalTemplateController::class, 'index'])
            ->middleware('can:viewAny,'.MedicalTemplate::class)
            ->name('templates');
        Route::post('/templates', [MedicalTemplateController::class, 'store'])
            ->middleware('can:create,'.MedicalTemplate::class)
            ->name('templates.store');
        Route::put('/templates/{medicalTemplate}', [MedicalTemplateController::class, 'update'])
            ->middleware('can:update,medicalTemplate')
            ->name('templates.update');
        Route::delete('/templates/{medicalTemplate}', [MedicalTemplateController::class, 'destroy'])
            ->middleware('can:delete,medicalTemplate')
            ->name('templates.destroy');

        Route::get('/appointments/{appointment}/consultation', [ConsultationController::class, 'openForAppointment'])
            ->name('appointments.consultation');
        Route::get('/patients/{patient}/consultations/create', [ConsultationController::class, 'createForPatient'])
            ->name('patients.consultations.create');
        Route::post('/consultations', [ConsultationController::class, 'store'])
            ->name('consultations.store');
        Route::get('/consultations/{consultation}', [ConsultationController::class, 'show'])
            ->name('consultations.show');
        Route::put('/consultations/{consultation}', [ConsultationController::class, 'update'])
            ->name('consultations.update');
        Route::post('/patients/{patient}/prescriptions/duplicate-latest', [ConsultationController::class, 'duplicateLatestPrescription'])
            ->name('patients.prescriptions.duplicate-latest');

        Route::get('/consultations/{consultation}/pdf/{type}', [ClinicalPdfController::class, 'show'])
            ->name('consultations.pdf');
        Route::post('/consultations/{consultation}/pdf/{type}/email', [ClinicalPdfController::class, 'sendEmail'])
            ->name('consultations.pdf.email');

        Route::get('/patients/{patient}/generated-documents/{generatedDocument}/preview', [GeneratedDocumentController::class, 'preview'])
            ->name('patients.generated-documents.preview');
        Route::get('/patients/{patient}/generated-documents/{generatedDocument}/download', [GeneratedDocumentController::class, 'download'])
            ->name('patients.generated-documents.download');
        Route::delete('/patients/{patient}/generated-documents/{generatedDocument}', [GeneratedDocumentController::class, 'destroy'])
            ->name('patients.generated-documents.destroy');

        Route::put('/patients/{patient}/general-report', [PatientController::class, 'updateGeneralReport'])
            ->name('patients.general-report.update');
        Route::post('/patients/{patient}/general-report/sync', [PatientController::class, 'syncGeneralReport'])
            ->name('patients.general-report.sync');
        Route::get('/patients/{patient}/general-report/pdf', [PatientController::class, 'generalReportPdf'])
            ->name('patients.general-report.pdf');

        Route::get('/settings', [SettingsController::class, 'index'])
            ->middleware('can:viewAny,'.AuditLog::class)
            ->name('settings');
        Route::post('/settings/profile', [SettingsController::class, 'updateProfile'])
            ->name('settings.profile.update');
        Route::get('/settings/profile-asset/{type}', [SettingsController::class, 'asset'])
            ->name('settings.profile-asset');
    });
});
