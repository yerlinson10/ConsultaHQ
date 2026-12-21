<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class RoleAndPermissionSeeder extends Seeder
{
    public function run(): void
    {
        $permissionsCatalog = [
            // Operativos (secretaria + doctor)
            ['slug' => 'patients.view', 'name' => 'Ver pacientes', 'module' => 'patients', 'is_clinical' => false],
            ['slug' => 'patients.create', 'name' => 'Registrar pacientes', 'module' => 'patients', 'is_clinical' => false],
            ['slug' => 'patients.update', 'name' => 'Actualizar pacientes', 'module' => 'patients', 'is_clinical' => false],
            ['slug' => 'appointments.view', 'name' => 'Ver agenda', 'module' => 'appointments', 'is_clinical' => false],
            ['slug' => 'appointments.create', 'name' => 'Agendar citas', 'module' => 'appointments', 'is_clinical' => false],
            ['slug' => 'appointments.update', 'name' => 'Reprogramar citas', 'module' => 'appointments', 'is_clinical' => false],
            ['slug' => 'appointments.cancel', 'name' => 'Cancelar citas', 'module' => 'appointments', 'is_clinical' => false],
            ['slug' => 'arrivals.manage', 'name' => 'Registrar llegadas', 'module' => 'appointments', 'is_clinical' => false],
            ['slug' => 'payments.view', 'name' => 'Ver cobros y caja', 'module' => 'payments', 'is_clinical' => false],
            ['slug' => 'payments.create', 'name' => 'Registrar cobros', 'module' => 'payments', 'is_clinical' => false],
            ['slug' => 'payments.update', 'name' => 'Actualizar cobros', 'module' => 'payments', 'is_clinical' => false],

            // Destructivos y clínicos (solo doctor)
            ['slug' => 'patients.delete', 'name' => 'Eliminar pacientes', 'module' => 'patients', 'is_clinical' => false],
            ['slug' => 'appointments.delete', 'name' => 'Eliminar citas', 'module' => 'appointments', 'is_clinical' => false],
            ['slug' => 'payments.delete', 'name' => 'Eliminar cobros', 'module' => 'payments', 'is_clinical' => false],
            ['slug' => 'payments.void', 'name' => 'Anular cobros', 'module' => 'payments', 'is_clinical' => false],
            ['slug' => 'clinical_records.view', 'name' => 'Ver diagnósticos e historia clínica', 'module' => 'clinical_records', 'is_clinical' => true],
            ['slug' => 'clinical_records.create', 'name' => 'Crear notas clínicas y diagnósticos', 'module' => 'clinical_records', 'is_clinical' => true],
            ['slug' => 'clinical_records.update', 'name' => 'Editar notas clínicas', 'module' => 'clinical_records', 'is_clinical' => true],
            ['slug' => 'clinical_records.delete', 'name' => 'Eliminar notas clínicas', 'module' => 'clinical_records', 'is_clinical' => true],
            ['slug' => 'medical_reports.view', 'name' => 'Ver informes médicos', 'module' => 'medical_reports', 'is_clinical' => true],
            ['slug' => 'medical_reports.create', 'name' => 'Crear informes médicos', 'module' => 'medical_reports', 'is_clinical' => true],
            ['slug' => 'medical_reports.update', 'name' => 'Editar informes médicos', 'module' => 'medical_reports', 'is_clinical' => true],
            ['slug' => 'medical_reports.delete', 'name' => 'Eliminar informes médicos', 'module' => 'medical_reports', 'is_clinical' => true],
            ['slug' => 'medical_reports.export_pdf', 'name' => 'Exportar informes a PDF', 'module' => 'medical_reports', 'is_clinical' => true],
            ['slug' => 'templates.view', 'name' => 'Ver plantillas clínicas', 'module' => 'templates', 'is_clinical' => true],
            ['slug' => 'templates.manage', 'name' => 'Gestionar plantillas clínicas', 'module' => 'templates', 'is_clinical' => true],
            ['slug' => 'audit_logs.view', 'name' => 'Ver registro de auditoría', 'module' => 'audit', 'is_clinical' => true],
            ['slug' => 'settings.manage', 'name' => 'Gestionar configuración del consultorio', 'module' => 'settings', 'is_clinical' => true],
        ];

        $permissionIdsBySlug = [];

        foreach ($permissionsCatalog as $data) {
            $permission = Permission::updateOrCreate(
                ['slug' => $data['slug']],
                $data,
            );
            $permissionIdsBySlug[$permission->slug] = $permission->id;
        }

        $doctorRole = Role::updateOrCreate(
            ['slug' => UserRole::Doctor->value],
            [
                'name' => UserRole::Doctor->label(),
                'description' => 'Acceso completo a gestión clínica, pacientes, agenda, caja, plantillas y auditoría.',
            ],
        );

        $secretariaRole = Role::updateOrCreate(
            ['slug' => UserRole::Secretaria->value],
            [
                'name' => UserRole::Secretaria->label(),
                'description' => 'Acceso operativo a pacientes, agenda, registro de llegadas y cobros. Sin acceso a datos clínicos.',
            ],
        );

        $doctorPermissionIds = array_map(
            fn (string $slug) => $permissionIdsBySlug[$slug],
            UserRole::Doctor->defaultPermissions(),
        );
        $doctorRole->permissions()->sync($doctorPermissionIds);

        $secretariaPermissionIds = array_map(
            fn (string $slug) => $permissionIdsBySlug[$slug],
            UserRole::Secretaria->defaultPermissions(),
        );
        $secretariaRole->permissions()->sync($secretariaPermissionIds);

        User::updateOrCreate(
            ['email' => 'doctor@consultahq.test'],
            [
                'name' => 'Dra. Elena Vargas',
                'password' => Hash::make('password'),
                'role' => UserRole::Doctor,
                'role_id' => $doctorRole->id,
                'is_active' => true,
                'license_number' => 'MED-20491',
            ],
        );

        User::updateOrCreate(
            ['email' => 'secretaria@consultahq.test'],
            [
                'name' => 'Sofía Méndez',
                'password' => Hash::make('password'),
                'role' => UserRole::Secretaria,
                'role_id' => $secretariaRole->id,
                'is_active' => true,
                'license_number' => null,
            ],
        );
    }
}
