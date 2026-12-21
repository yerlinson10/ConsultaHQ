<?php

use App\Enums\WaitlistStatus;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('appointments', function (Blueprint $table) {
            $table->renameColumn('arrived_at', 'waiting_room_arrived_at');
        });

        Schema::table('appointments', function (Blueprint $table) {
            $table->unsignedSmallInteger('duration_minutes')->default(30)->after('scheduled_at');
            $table->timestamp('consultation_started_at')->nullable()->after('waiting_room_arrived_at');
            $table->text('notes')->nullable()->after('reason');
            $table->foreignId('created_by')->nullable()->after('notes')->constrained('users')->nullOnDelete();

            $table->index(['doctor_id', 'scheduled_at', 'status'], 'appointments_doctor_schedule_status_idx');
        });

        Schema::create('waitlist_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->date('preferred_date')->nullable()->index();
            $table->text('notes')->nullable();
            $table->string('status', 20)->default(WaitlistStatus::Waiting->value)->index();
            $table->timestamps();

            $table->index(['status', 'preferred_date', 'created_at'], 'waitlist_status_date_created_idx');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('waitlist_entries');

        Schema::table('appointments', function (Blueprint $table) {
            $table->dropIndex('appointments_doctor_schedule_status_idx');
            $table->dropConstrainedForeignId('created_by');
            $table->dropColumn(['duration_minutes', 'consultation_started_at', 'notes']);
        });

        Schema::table('appointments', function (Blueprint $table) {
            $table->renameColumn('waiting_room_arrived_at', 'arrived_at');
        });
    }
};
