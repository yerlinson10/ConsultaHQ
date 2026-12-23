<?php

use App\Http\Controllers\AgendaController;
use App\Http\Controllers\Auth\AuthenticatedSessionController;
use App\Http\Controllers\Auth\NewPasswordController;
use App\Http\Controllers\Auth\PasswordResetLinkController;
use App\Http\Controllers\Auth\TwoFactorChallengeController;
use App\Http\Controllers\BillingController;
use App\Http\Controllers\CalendarSyncController;
use App\Http\Controllers\ClinicalPdfController;
use App\Http\Controllers\ConsultationController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\GeneratedDocumentController;
use App\Http\Controllers\InsurerController;
use App\Http\Controllers\MedicalServiceController;
use App\Http\Controllers\MedicalTemplateController;
use App\Http\Controllers\PatientController;
use App\Http\Controllers\PatientDocumentController;
use App\Http\Controllers\Settings\AppearanceController;
use App\Http\Controllers\Settings\BackupController;
use App\Http\Controllers\Settings\PasswordController;
use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\StaffController;
use App\Http\Controllers\Settings\TwoFactorAuthenticationController;
use App\Http\Controllers\SettingsController;
use App\Http\Controllers\WaitlistController;
use App\Models\Appointment;
use App\Models\AuditLog;
use App\Models\Insurer;
use App\Models\MedicalTemplate;
use App\Models\Patient;
use App\Models\PatientDocument;
use App\Models\Payment;
use App\Models\WaitlistEntry;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/', function (Request $request) {
    return $request->user()
        ? redirect('/dashboard')
        : redirect('/login');
})->name('home');

// Public token-authenticated RFC 5545 iCalendar subscription feed for Google & Apple Calendar
Route::get('/calendar/feed/{token}.ics', [CalendarSyncController::class, 'feed'])
    ->where('token', '[A-Za-z0-9]+')
    ->middleware('throttle:calendar-feed')
    ->name('calendar.feed');

// Public 1-click appointment confirmation link from reminder emails
Route::get('/appointments/confirm/{token}', [AgendaController::class, 'confirmByToken'])
    ->where('token', '[A-Za-z0-9]+')
    ->middleware('throttle:30,1')
    ->name('appointments.confirm');

Route::middleware('guest')->group(function (): void {
    Route::get('/login', [AuthenticatedSessionController::class, 'create'])->name('login');
    Route::post('/login', [AuthenticatedSessionController::class, 'store'])
        ->middleware('throttle:login')
        ->name('login.store');

    Route::get('/forgot-password', [PasswordResetLinkController::class, 'create'])->name('password.request');
    Route::post('/forgot-password', [PasswordResetLinkController::class, 'store'])
        ->middleware('throttle:password-reset')
        ->name('password.email');
    Route::get('/reset-password/{token}', [NewPasswordController::class, 'create'])->name('password.reset');
    Route::post('/reset-password', [NewPasswordController::class, 'store'])
        ->middleware('throttle:password-reset')
        ->name('password.store');

    Route::get('/two-factor-challenge', [TwoFactorChallengeController::class, 'create'])->name('two-factor.login');
    Route::post('/two-factor-challenge', [TwoFactorChallengeController::class, 'store'])
        ->middleware('throttle:two-factor')
        ->name('two-factor.login.store');
});

Route::middleware(['auth', 'active'])->group(function (): void {
    Route::post('/logout', [AuthenticatedSessionController::class, 'destroy'])->name('logout');

    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

    Route::get('/agenda', [AgendaController::class, 'index'])
        ->middleware('can:viewAny,'.Appointment::class)
        ->name('agenda');
    Route::get('/agenda/day-slots', [AgendaController::class, 'daySlots'])
        ->middleware('can:viewAny,'.Appointment::class)
        ->name('agenda.day-slots');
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
        ->middleware('can:view,appointment')
        ->name('appointments.ics');
    Route::post('/agenda/calendar-sync/token', [CalendarSyncController::class, 'generateToken'])
        ->middleware('can:viewAny,'.Appointment::class)
        ->name('agenda.calendar-sync.generate');
    Route::patch('/agenda/calendar-sync/privacy', [CalendarSyncController::class, 'updatePrivacy'])
        ->middleware('can:viewAny,'.Appointment::class)
        ->name('agenda.calendar-sync.privacy');
    Route::delete('/agenda/calendar-sync/token', [CalendarSyncController::class, 'revokeToken'])
        ->middleware('can:viewAny,'.Appointment::class)
        ->name('agenda.calendar-sync.revoke');

    Route::post('/waitlist', [WaitlistController::class, 'store'])
        ->middleware('can:create,'.WaitlistEntry::class)
        ->name('waitlist.store');
    Route::patch('/waitlist/{waitlistEntry}', [WaitlistController::class, 'update'])
        ->middleware('can:update,waitlistEntry')
        ->name('waitlist.update');
    Route::post('/waitlist/{waitlistEntry}/convert', [WaitlistController::class, 'convert'])
        ->middleware('can:convert,waitlistEntry')
        ->name('waitlist.convert');
    Route::delete('/waitlist/{waitlistEntry}', [WaitlistController::class, 'destroy'])
        ->middleware('can:delete,waitlistEntry')
        ->name('waitlist.destroy');

    Route::get('/patients', [PatientController::class, 'index'])
        ->middleware('can:viewAny,'.Patient::class)
        ->name('patients.index');
    Route::get('/patients/search', [PatientController::class, 'search'])
        ->middleware('can:viewAny,'.Patient::class)
        ->name('patients.search');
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
        ->middleware('can:create,'.PatientDocument::class)
        ->name('patients.documents.store');
    Route::get('/patients/{patient}/documents/{document}/preview', [PatientDocumentController::class, 'preview'])
        ->middleware('can:view,document')
        ->name('patients.documents.preview');
    Route::get('/patients/{patient}/documents/{document}/download', [PatientDocumentController::class, 'download'])
        ->middleware('can:download,document')
        ->name('patients.documents.download');
    Route::patch('/patients/{patient}/documents/{document}/sensitivity', [PatientDocumentController::class, 'toggleSensitivity'])
        ->middleware(['role.doctor', 'can:toggleSensitivity,document'])
        ->name('patients.documents.toggle-sensitivity');
    Route::delete('/patients/{patient}/documents/{document}', [PatientDocumentController::class, 'destroy'])
        ->middleware('can:delete,document')
        ->name('patients.documents.destroy');

    Route::get('/billing', [BillingController::class, 'index'])
        ->middleware('can:viewAny,'.Payment::class)
        ->name('billing');
    Route::get('/billing/export/csv', [BillingController::class, 'exportCsv'])
        ->middleware('can:viewAny,'.Payment::class)
        ->name('billing.export.csv');
    Route::get('/billing/cash-closeout/pdf', [BillingController::class, 'cashCloseoutPdf'])
        ->middleware('can:viewAny,'.Payment::class)
        ->name('billing.cash-closeout.pdf');
    Route::post('/billing/payments', [BillingController::class, 'store'])
        ->middleware('can:create,'.Payment::class)
        ->name('billing.payments.store');
    Route::patch('/billing/payments/{payment}/ars-claim', [BillingController::class, 'updateArsClaim'])
        ->middleware('can:view,payment')
        ->name('billing.payments.ars-claim');
    Route::post('/billing/payments/{payment}/void', [BillingController::class, 'void'])
        ->middleware('can:void,payment')
        ->name('billing.payments.void');
    Route::get('/billing/payments/{payment}/receipt', [BillingController::class, 'receipt'])
        ->middleware('can:view,payment')
        ->name('billing.payments.receipt');
    Route::get('/billing/payments/{payment}/receipt/pdf', [BillingController::class, 'receiptPdf'])
        ->middleware('can:view,payment')
        ->name('billing.payments.receipt.pdf');

    Route::post('/billing/services', [MedicalServiceController::class, 'store'])
        ->middleware('role.doctor')
        ->name('billing.services.store');
    Route::put('/billing/services/{medicalService}', [MedicalServiceController::class, 'update'])
        ->middleware('role.doctor')
        ->name('billing.services.update');
    Route::delete('/billing/services/{medicalService}', [MedicalServiceController::class, 'destroy'])
        ->middleware('role.doctor')
        ->name('billing.services.destroy');

    Route::post('/billing/insurers', [InsurerController::class, 'store'])
        ->middleware('can:create,'.Insurer::class)
        ->name('billing.insurers.store');
    Route::post('/billing/insurers/quick', [InsurerController::class, 'quickStore'])
        ->middleware('can:create,'.Insurer::class)
        ->name('billing.insurers.quick-store');
    Route::put('/billing/insurers/{insurer}', [InsurerController::class, 'update'])
        ->middleware('role.doctor')
        ->name('billing.insurers.update');
    Route::delete('/billing/insurers/{insurer}', [InsurerController::class, 'destroy'])
        ->middleware('role.doctor')
        ->name('billing.insurers.destroy');

    Route::redirect('/settings', '/settings/profile')->name('settings');
    Route::get('/settings/profile', [ProfileController::class, 'edit'])->name('settings.profile');
    Route::patch('/settings/profile', [ProfileController::class, 'update'])->name('settings.profile.update');
    Route::get('/settings/password', [PasswordController::class, 'edit'])->name('settings.password');
    Route::put('/settings/password', [PasswordController::class, 'update'])
        ->middleware('throttle:security-settings')
        ->name('settings.password.update');
    Route::get('/settings/two-factor', [TwoFactorAuthenticationController::class, 'show'])->name('settings.two-factor');
    Route::post('/settings/two-factor', [TwoFactorAuthenticationController::class, 'store'])
        ->middleware('throttle:security-settings')
        ->name('settings.two-factor.enable');
    Route::post('/settings/two-factor/confirm', [TwoFactorAuthenticationController::class, 'confirm'])
        ->middleware('throttle:security-settings')
        ->name('settings.two-factor.confirm');
    Route::post('/settings/two-factor/reveal-recovery-codes', [TwoFactorAuthenticationController::class, 'revealRecoveryCodes'])
        ->middleware('throttle:security-settings')
        ->name('settings.two-factor.reveal-recovery-codes');
    Route::post('/settings/two-factor/recovery-codes', [TwoFactorAuthenticationController::class, 'regenerateRecoveryCodes'])
        ->middleware('throttle:security-settings')
        ->name('settings.two-factor.recovery-codes');
    Route::delete('/settings/two-factor', [TwoFactorAuthenticationController::class, 'destroy'])
        ->middleware('throttle:security-settings')
        ->name('settings.two-factor.disable');
    Route::get('/settings/appearance', [AppearanceController::class, 'edit'])->name('settings.appearance');
    Route::patch('/settings/appearance', [AppearanceController::class, 'update'])->name('settings.appearance.update');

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
        Route::post('/templates/{medicalTemplate}/duplicate', [MedicalTemplateController::class, 'duplicate'])
            ->middleware('can:view,medicalTemplate')
            ->name('templates.duplicate');
        Route::delete('/templates/{medicalTemplate}', [MedicalTemplateController::class, 'destroy'])
            ->middleware('can:delete,medicalTemplate')
            ->name('templates.destroy');

        Route::get('/appointments/{appointment}/consultation', [ConsultationController::class, 'openForAppointment'])
            ->name('appointments.consultation');
        Route::get('/patients/{patient}/consultations/create', [ConsultationController::class, 'createForPatient'])
            ->name('patients.consultations.create');
        Route::post('/consultations', [ConsultationController::class, 'store'])
            ->name('consultations.store');
        Route::put('/consultations/lab-studies', [ConsultationController::class, 'updateLabStudies'])
            ->name('consultations.lab-studies.update');
        Route::get('/consultations/{consultation}', [ConsultationController::class, 'show'])
            ->name('consultations.show');
        Route::put('/consultations/{consultation}', [ConsultationController::class, 'update'])
            ->name('consultations.update');
        Route::post('/consultations/{consultation}/sign', [ConsultationController::class, 'sign'])
            ->name('consultations.sign');
        Route::post('/consultations/{consultation}/addenda', [ConsultationController::class, 'addAddendum'])
            ->name('consultations.addenda.store');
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
        Route::post('/patients/{patient}/general-report/consultations/{consultation}/append', [PatientController::class, 'appendConsultationToGeneralReport'])
            ->name('patients.general-report.consultations.append');
        Route::get('/patients/{patient}/general-report/pdf', [PatientController::class, 'generalReportPdf'])
            ->name('patients.general-report.pdf');

        Route::get('/settings/clinic', [SettingsController::class, 'clinic'])
            ->name('settings.clinic');
        Route::post('/settings/clinic', [SettingsController::class, 'updateClinic'])
            ->name('settings.clinic.update');
        Route::get('/settings/schedule', [SettingsController::class, 'schedule'])
            ->name('settings.schedule');
        Route::put('/settings/schedule', [SettingsController::class, 'updateSchedule'])
            ->name('settings.schedule.update');
        Route::get('/settings/team', [StaffController::class, 'index'])
            ->name('settings.team');
        Route::post('/settings/team', [StaffController::class, 'store'])
            ->name('settings.team.store');
        Route::put('/settings/team/{member}', [StaffController::class, 'update'])
            ->name('settings.team.update');
        Route::patch('/settings/team/{member}/toggle-active', [StaffController::class, 'toggleActive'])
            ->name('settings.team.toggle-active');
        Route::get('/settings/profile-asset/{type}', [SettingsController::class, 'asset'])
            ->name('settings.profile-asset');
        Route::get('/settings/audit', [SettingsController::class, 'audit'])
            ->middleware('can:viewAny,'.AuditLog::class)
            ->name('settings.audit');
        Route::get('/settings/backups', [BackupController::class, 'index'])
            ->name('settings.backups');
        Route::post('/settings/backups', [BackupController::class, 'store'])
            ->name('settings.backups.store');
        Route::patch('/settings/backups/settings', [BackupController::class, 'updateSettings'])
            ->name('settings.backups.settings');
        Route::get('/settings/backups/{filename}/download', [BackupController::class, 'download'])
            ->name('settings.backups.download');
    });
});
