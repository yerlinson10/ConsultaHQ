<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('patients', function (Blueprint $table) {
            $table->text('address')->nullable()->after('email');
            $table->string('insurance_provider')->nullable()->after('address');
            $table->string('insurance_number')->nullable()->after('insurance_provider');
            $table->string('emergency_contact_name')->nullable()->after('insurance_number');
            $table->string('emergency_contact_phone')->nullable()->after('emergency_contact_name');
            $table->json('allergies')->nullable()->after('emergency_contact_phone');
            $table->text('background_notes')->nullable()->after('allergies');

            $table->index('phone');
            $table->index(['last_name', 'first_name']);
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('CREATE EXTENSION IF NOT EXISTS pg_trgm');
            DB::statement("CREATE INDEX IF NOT EXISTS patients_full_name_trgm_idx ON patients USING gin ((first_name || ' ' || last_name) gin_trgm_ops)");
            DB::statement('CREATE INDEX IF NOT EXISTS patients_document_id_trgm_idx ON patients USING gin (document_id gin_trgm_ops)');
            DB::statement('CREATE INDEX IF NOT EXISTS patients_phone_trgm_idx ON patients USING gin (phone gin_trgm_ops)');
        }

        Schema::create('patient_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignId('uploaded_by')->constrained('users')->restrictOnDelete();
            $table->string('title');
            $table->string('category', 30)->index();
            $table->boolean('is_clinical_sensitive')->default(false)->index();
            $table->string('file_path');
            $table->string('mime_type', 100);
            $table->unsignedBigInteger('file_size');
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['patient_id', 'created_at']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('patient_documents');

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('DROP INDEX IF EXISTS patients_full_name_trgm_idx');
            DB::statement('DROP INDEX IF EXISTS patients_document_id_trgm_idx');
            DB::statement('DROP INDEX IF EXISTS patients_phone_trgm_idx');
        }

        Schema::table('patients', function (Blueprint $table) {
            $table->dropIndex(['phone']);
            $table->dropIndex(['last_name', 'first_name']);
            $table->dropColumn([
                'address',
                'insurance_provider',
                'insurance_number',
                'emergency_contact_name',
                'emergency_contact_phone',
                'allergies',
                'background_notes',
            ]);
        });
    }
};
