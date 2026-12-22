<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('insurers', function (Blueprint $table) {
            $table->id();
            $table->string('name', 140);
            $table->string('code', 40)->nullable();
            $table->string('phone', 30)->nullable();
            $table->string('email', 120)->nullable();
            $table->string('notes', 500)->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('medical_service_insurer_coverages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('medical_service_id')
                ->constrained('medical_services')
                ->cascadeOnDelete();
            $table->foreignId('insurer_id')
                ->constrained('insurers')
                ->cascadeOnDelete();
            $table->unsignedInteger('coverage_cents')->default(0);
            $table->timestamps();

            $table->unique(['medical_service_id', 'insurer_id'], 'service_insurer_unique');
        });

        Schema::table('patients', function (Blueprint $table) {
            $table->foreignId('insurer_id')
                ->nullable()
                ->after('insurance_provider')
                ->constrained('insurers')
                ->nullOnDelete();
        });

        Schema::table('appointments', function (Blueprint $table) {
            $table->foreignId('insurer_id')
                ->nullable()
                ->after('insurance_coverage_cents')
                ->constrained('insurers')
                ->nullOnDelete();
        });

        Schema::table('consultations', function (Blueprint $table) {
            $table->foreignId('insurer_id')
                ->nullable()
                ->after('insurance_coverage_cents')
                ->constrained('insurers')
                ->nullOnDelete();
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->foreignId('insurer_id')
                ->nullable()
                ->after('insurance_provider')
                ->constrained('insurers')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('insurer_id');
        });

        Schema::table('consultations', function (Blueprint $table) {
            $table->dropConstrainedForeignId('insurer_id');
        });

        Schema::table('appointments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('insurer_id');
        });

        Schema::table('patients', function (Blueprint $table) {
            $table->dropConstrainedForeignId('insurer_id');
        });

        Schema::dropIfExists('medical_service_insurer_coverages');
        Schema::dropIfExists('insurers');
    }
};
