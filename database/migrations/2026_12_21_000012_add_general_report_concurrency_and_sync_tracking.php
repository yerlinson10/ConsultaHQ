<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('patients', function (Blueprint $table): void {
            $table->unsignedInteger('general_report_version')->default(0)->after('general_report');
            $table->timestamp('general_report_updated_at')->nullable()->after('general_report_version');
            $table->foreignId('general_report_updated_by')
                ->nullable()
                ->after('general_report_updated_at')
                ->constrained('users')
                ->nullOnDelete();
        });

        Schema::table('consultations', function (Blueprint $table): void {
            $table->timestamp('general_report_synced_at')->nullable()->after('observations');
        });
    }

    public function down(): void
    {
        Schema::table('consultations', function (Blueprint $table): void {
            $table->dropColumn('general_report_synced_at');
        });

        Schema::table('patients', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('general_report_updated_by');
            $table->dropColumn(['general_report_version', 'general_report_updated_at']);
        });
    }
};
