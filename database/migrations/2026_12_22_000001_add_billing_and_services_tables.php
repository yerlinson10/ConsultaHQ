<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('default_currency', 3)->default('DOP')->after('specialty');
        });

        Schema::create('medical_services', function (Blueprint $table) {
            $table->id();
            $table->foreignId('doctor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('name', 140);
            $table->string('code', 40)->nullable();
            $table->string('description', 500)->nullable();
            $table->unsignedInteger('default_price_cents')->default(0);
            $table->string('currency', 3)->default('DOP');
            $table->unsignedSmallInteger('default_duration_minutes')->default(30);
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::table('appointments', function (Blueprint $table) {
            $table->foreignId('medical_service_id')
                ->nullable()
                ->after('reason')
                ->constrained('medical_services')
                ->nullOnDelete();
            $table->unsignedInteger('fee_cents')->nullable()->after('medical_service_id');
            $table->unsignedInteger('discount_cents')->default(0)->after('fee_cents');
            $table->unsignedInteger('insurance_coverage_cents')->default(0)->after('discount_cents');
            $table->string('currency', 3)->default('DOP')->after('insurance_coverage_cents');
        });

        Schema::table('consultations', function (Blueprint $table) {
            $table->foreignId('medical_service_id')
                ->nullable()
                ->after('observations')
                ->constrained('medical_services')
                ->nullOnDelete();
            $table->unsignedInteger('fee_cents')->nullable()->after('medical_service_id');
            $table->unsignedInteger('discount_cents')->default(0)->after('fee_cents');
            $table->unsignedInteger('insurance_coverage_cents')->default(0)->after('discount_cents');
            $table->string('currency', 3)->default('DOP')->after('insurance_coverage_cents');
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->foreignId('consultation_id')
                ->nullable()
                ->after('appointment_id')
                ->constrained('consultations')
                ->nullOnDelete();
            $table->foreignId('medical_service_id')
                ->nullable()
                ->after('consultation_id')
                ->constrained('medical_services')
                ->nullOnDelete();
            $table->string('receipt_number', 40)->nullable()->unique()->after('recorded_by');
            $table->string('concept', 200)->nullable()->after('receipt_number');
            $table->unsignedInteger('subtotal_cents')->default(0)->after('concept');
            $table->unsignedInteger('discount_cents')->default(0)->after('subtotal_cents');
            $table->unsignedInteger('insurance_coverage_cents')->default(0)->after('discount_cents');
            $table->unsignedInteger('amount_received_cents')->nullable()->after('amount_cents');
            $table->unsignedInteger('change_cents')->default(0)->after('amount_received_cents');
            $table->string('reference', 120)->nullable()->after('method');
            $table->string('insurance_provider', 120)->nullable()->after('reference');
            $table->text('notes')->nullable()->after('insurance_provider');
            $table->timestamp('voided_at')->nullable()->after('paid_at');
            $table->foreignId('voided_by')
                ->nullable()
                ->after('voided_at')
                ->constrained('users')
                ->nullOnDelete();
            $table->string('void_reason', 300)->nullable()->after('voided_by');
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('voided_by');
            $table->dropConstrainedForeignId('medical_service_id');
            $table->dropConstrainedForeignId('consultation_id');
            $table->dropColumn([
                'receipt_number',
                'concept',
                'subtotal_cents',
                'discount_cents',
                'insurance_coverage_cents',
                'amount_received_cents',
                'change_cents',
                'reference',
                'insurance_provider',
                'notes',
                'voided_at',
                'void_reason',
            ]);
        });

        Schema::table('consultations', function (Blueprint $table) {
            $table->dropConstrainedForeignId('medical_service_id');
            $table->dropColumn(['fee_cents', 'discount_cents', 'insurance_coverage_cents', 'currency']);
        });

        Schema::table('appointments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('medical_service_id');
            $table->dropColumn(['fee_cents', 'discount_cents', 'insurance_coverage_cents', 'currency']);
        });

        Schema::dropIfExists('medical_services');

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('default_currency');
        });
    }
};
