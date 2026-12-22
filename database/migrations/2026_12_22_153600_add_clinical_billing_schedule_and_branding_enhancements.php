<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->string('timezone', 64)->default('America/Santo_Domingo')->after('default_currency');
            $table->string('clinic_logo_path')->nullable()->after('stamp_path');
            $table->string('clinic_rnc', 50)->nullable()->after('clinic_phone');
            $table->string('clinic_email', 255)->nullable()->after('clinic_rnc');
            $table->string('clinic_website', 255)->nullable()->after('clinic_email');
            $table->boolean('ical_privacy_mode')->default(false)->after('calendar_feed_created_at');
            $table->json('schedule_blocked_dates')->nullable()->after('consultation_schedule');
        });

        Schema::table('patients', function (Blueprint $table): void {
            $table->string('sex', 16)->nullable()->after('birth_date');
            $table->string('blood_type', 10)->nullable()->after('sex');
            $table->json('chronic_conditions')->nullable()->after('allergies');
            $table->json('habitual_medications')->nullable()->after('chronic_conditions');
        });

        Schema::table('consultations', function (Blueprint $table): void {
            $table->json('vital_signs')->nullable()->after('symptoms');
            $table->json('cie10_codes')->nullable()->after('diagnosis');
            $table->timestamp('signed_at')->nullable()->after('general_report_synced_at');
            $table->foreignId('signed_by')->nullable()->after('signed_at')->constrained('users')->nullOnDelete();
            $table->json('addenda')->nullable()->after('signed_by');
        });

        Schema::table('payments', function (Blueprint $table): void {
            $table->string('authorization_number', 100)->nullable()->after('insurance_provider');
            $table->string('ncf_number', 50)->nullable()->after('authorization_number');
            $table->string('ars_claim_status', 24)->default('none')->after('ncf_number');
            $table->timestamp('ars_claimed_at')->nullable()->after('ars_claim_status');
            $table->timestamp('ars_paid_at')->nullable()->after('ars_claimed_at');
        });

        Schema::table('appointments', function (Blueprint $table): void {
            $table->string('confirmation_token', 64)->nullable()->unique()->after('notes');
            $table->timestamp('confirmed_at')->nullable()->after('confirmation_token');
            $table->timestamp('reminder_24h_sent_at')->nullable()->after('confirmed_at');
            $table->timestamp('reminder_2h_sent_at')->nullable()->after('reminder_24h_sent_at');
        });
    }

    public function down(): void
    {
        Schema::table('appointments', function (Blueprint $table): void {
            $table->dropUnique(['confirmation_token']);
            $table->dropColumn([
                'confirmation_token',
                'confirmed_at',
                'reminder_24h_sent_at',
                'reminder_2h_sent_at',
            ]);
        });

        Schema::table('payments', function (Blueprint $table): void {
            $table->dropColumn([
                'authorization_number',
                'ncf_number',
                'ars_claim_status',
                'ars_claimed_at',
                'ars_paid_at',
            ]);
        });

        Schema::table('consultations', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('signed_by');
            $table->dropColumn([
                'vital_signs',
                'cie10_codes',
                'signed_at',
                'addenda',
            ]);
        });

        Schema::table('patients', function (Blueprint $table): void {
            $table->dropColumn([
                'sex',
                'blood_type',
                'chronic_conditions',
                'habitual_medications',
            ]);
        });

        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn([
                'timezone',
                'clinic_logo_path',
                'clinic_rnc',
                'clinic_email',
                'clinic_website',
                'ical_privacy_mode',
                'schedule_blocked_dates',
            ]);
        });
    }
};
