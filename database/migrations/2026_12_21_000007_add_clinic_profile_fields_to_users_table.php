<?php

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
        Schema::table('users', function (Blueprint $table) {
            $table->string('clinic_name')->nullable()->after('license_number');
            $table->string('clinic_address', 500)->nullable()->after('clinic_name');
            $table->string('clinic_phone', 30)->nullable()->after('clinic_address');
            $table->string('specialty', 120)->nullable()->after('clinic_phone');
            $table->string('signature_path')->nullable()->after('specialty');
            $table->string('stamp_path')->nullable()->after('signature_path');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'clinic_name',
                'clinic_address',
                'clinic_phone',
                'specialty',
                'signature_path',
                'stamp_path',
            ]);
        });
    }
};
