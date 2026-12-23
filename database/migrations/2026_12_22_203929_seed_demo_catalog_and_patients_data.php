<?php

use App\Enums\MedicalTemplateType;
use App\Enums\UserRole;
use App\Models\Insurer;
use App\Models\MedicalService;
use App\Models\MedicalServiceInsurerCoverage;
use App\Models\MedicalTemplate;
use App\Models\Patient;
use App\Models\User;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * @var list<string>
     */
    private array $demoPatientDocumentIds = [
        '001-1234567-1',
        '001-2345678-2',
        '001-3456789-3',
        '001-4567890-4',
        '001-5678901-5',
        '001-6789012-6',
        '001-7890123-7',
        '001-8901234-8',
        '001-9012345-9',
        '002-1122334-1',
        '002-2233445-2',
        '002-3344556-3',
    ];

    /**
     * @var list<string>
     */
    private array $demoServiceCodes = [
        'CONS-GEN',
        'CONS-SEG',
        'ECG-12',
        'EVAL-PREOP',
        'TELE-CONS',
        'CERT-MED',
    ];

    /**
     * @var list<string>
     */
    private array $demoInsurerCodes = [
        'ARS-SENASA',
        'ARS-UNIV',
        'ARS-MAPFRE',
    ];

    /**
     * @var list<string>
     */
    private array $demoTemplateNames = [
        '[Demo] Control de hipertensión arterial',
        '[Demo] Combo manejo gripal adulto',
        '[Demo] Perfil metabólico básico',
    ];

    public function up(): void
    {
        if (config('app.mode') === 'desktop') {
            $hasDoctor = User::query()
                ->where('role', UserRole::Doctor->value)
                ->exists();

            if (! $hasDoctor) {
                (new RoleAndPermissionSeeder)->run();
            }

            return;
        }

        Model::withoutEvents(function (): void {
            $doctor = User::query()
                ->where('role', UserRole::Doctor->value)
                ->where('is_active', true)
                ->orderBy('id')
                ->first();

            if (! $doctor) {
                (new RoleAndPermissionSeeder)->run();

                $doctor = User::query()
                    ->where('role', UserRole::Doctor->value)
                    ->where('is_active', true)
                    ->orderBy('id')
                    ->first();
            }

            if (! $doctor) {
                return;
            }

            $insurersData = [
                [
                    'name' => 'ARS SeNaSa',
                    'code' => 'ARS-SENASA',
                    'phone' => '809-333-3824',
                    'email' => 'reclamaciones@arssenasa.gob.do',
                    'notes' => 'Seguro Nacional de Salud (dato de prueba).',
                    'is_active' => true,
                ],
                [
                    'name' => 'ARS Universal',
                    'code' => 'ARS-UNIV',
                    'phone' => '809-544-7111',
                    'email' => 'prestadores@arsuniversal.com.do',
                    'notes' => 'Cobertura ambulatoria y estudios diagnósticos (dato de prueba).',
                    'is_active' => true,
                ],
                [
                    'name' => 'Mapfre Salud ARS',
                    'code' => 'ARS-MAPFRE',
                    'phone' => '809-508-5000',
                    'email' => 'autorizaciones@mapfresalud.com.do',
                    'notes' => 'Red médica privada nacional (dato de prueba).',
                    'is_active' => true,
                ],
            ];

            foreach ($insurersData as $insurerData) {
                Insurer::query()->firstOrCreate(
                    ['code' => $insurerData['code']],
                    $insurerData,
                );
            }

            $activeInsurers = Insurer::query()
                ->where('is_active', true)
                ->orderBy('id')
                ->get();

            $servicesData = [
                [
                    'code' => 'CONS-GEN',
                    'name' => 'Consulta General',
                    'description' => 'Evaluación clínica integral, diagnóstico y plan terapéutico.',
                    'default_price_cents' => 250000,
                    'currency' => 'DOP',
                    'default_duration_minutes' => 30,
                    'is_active' => true,
                ],
                [
                    'code' => 'CONS-SEG',
                    'name' => 'Consulta de Seguimiento',
                    'description' => 'Control evolutivo, revisión de laboratorios y ajuste de tratamiento.',
                    'default_price_cents' => 180000,
                    'currency' => 'DOP',
                    'default_duration_minutes' => 30,
                    'is_active' => true,
                ],
                [
                    'code' => 'ECG-12',
                    'name' => 'Electrocardiograma (ECG)',
                    'description' => 'Estudio electrocardiográfico de 12 derivaciones con interpretación.',
                    'default_price_cents' => 200000,
                    'currency' => 'DOP',
                    'default_duration_minutes' => 30,
                    'is_active' => true,
                ],
                [
                    'code' => 'EVAL-PREOP',
                    'name' => 'Evaluación Preoperatoria',
                    'description' => 'Valoración clínica de riesgo quirúrgico y emisión de informe.',
                    'default_price_cents' => 350000,
                    'currency' => 'DOP',
                    'default_duration_minutes' => 30,
                    'is_active' => true,
                ],
                [
                    'code' => 'TELE-CONS',
                    'name' => 'Teleconsulta',
                    'description' => 'Atención médica remota por videollamada o llamada programada.',
                    'default_price_cents' => 150000,
                    'currency' => 'DOP',
                    'default_duration_minutes' => 30,
                    'is_active' => true,
                ],
                [
                    'code' => 'CERT-MED',
                    'name' => 'Certificado Médico',
                    'description' => 'Emisión de constancia médica o certificado de buena salud.',
                    'default_price_cents' => 120000,
                    'currency' => 'DOP',
                    'default_duration_minutes' => 30,
                    'is_active' => true,
                ],
            ];

            $coveragePercentages = [0.65, 0.70, 0.75, 0.80];

            foreach ($servicesData as $serviceData) {
                $service = MedicalService::query()->firstOrCreate(
                    ['code' => $serviceData['code']],
                    [
                        ...$serviceData,
                        'doctor_id' => $doctor->id,
                    ],
                );

                foreach ($activeInsurers as $index => $insurer) {
                    $percentage = $coveragePercentages[$index % count($coveragePercentages)];
                    $coverageCents = (int) (round(($service->default_price_cents * $percentage) / 10000) * 10000);

                    MedicalServiceInsurerCoverage::query()->firstOrCreate(
                        [
                            'medical_service_id' => $service->id,
                            'insurer_id' => $insurer->id,
                        ],
                        [
                            'coverage_cents' => min($coverageCents, $service->default_price_cents),
                        ],
                    );
                }
            }

            $templatesData = [
                [
                    'type' => MedicalTemplateType::ConsultationNote->value,
                    'name' => '[Demo] Control de hipertensión arterial',
                    'content' => "Paciente acude a control de presión arterial. Refiere adecuada adherencia al tratamiento antihipertensivo. Sin cefalea, disnea ni dolor torácico.\n\nPlan: Continuar medicación actual, dieta hiposódica, registro domiciliario de PA y control en 30 días.",
                ],
                [
                    'type' => MedicalTemplateType::PrescriptionCombo->value,
                    'name' => '[Demo] Combo manejo gripal adulto',
                    'content' => "1. Acetaminofén 500 mg — 1 tableta cada 8 horas por 5 días si fiebre o malestar.\n2. Loratadina 10 mg — 1 tableta cada 24 horas por 5 días.\n3. Abundante hidratación oral y reposo relativo.",
                ],
                [
                    'type' => MedicalTemplateType::LabOrder->value,
                    'name' => '[Demo] Perfil metabólico básico',
                    'content' => "Solicitar estudios en ayunas (8-12 horas):\n- Hemograma completo\n- Glicemia en ayunas\n- Hemoglobina glicosilada (HbA1c)\n- Perfil lipídico (Colesterol total, HDL, LDL, Triglicéridos)\n- Creatinina y urea sérica\n- Examen general de orina",
                ],
            ];

            foreach ($templatesData as $templateData) {
                MedicalTemplate::query()->firstOrCreate(
                    [
                        'doctor_id' => $doctor->id,
                        'name' => $templateData['name'],
                    ],
                    $templateData,
                );
            }

            $insurerList = $activeInsurers->values();

            $patientsData = [
                [
                    'first_name' => 'María',
                    'last_name' => 'Rodríguez Peña',
                    'document_id' => '001-1234567-1',
                    'birth_date' => '1988-04-12',
                    'sex' => 'F',
                    'blood_type' => 'O+',
                    'phone' => '809-555-0101',
                    'email' => 'maria.rodriguez@ejemplo.test',
                    'address' => 'Av. Winston Churchill #45, Piantini, Santo Domingo',
                    'emergency_contact_name' => 'Carlos Rodríguez',
                    'emergency_contact_phone' => '809-555-1101',
                    'allergies' => ['Penicilina'],
                    'chronic_conditions' => ['Hipertensión arterial'],
                    'habitual_medications' => ['Losartán 50 mg c/24h'],
                    'background_notes' => 'Paciente cumplidora con sus controles trimestrales.',
                ],
                [
                    'first_name' => 'Juan Carlos',
                    'last_name' => 'Martínez Gómez',
                    'document_id' => '001-2345678-2',
                    'birth_date' => '1979-09-23',
                    'sex' => 'M',
                    'blood_type' => 'A+',
                    'phone' => '809-555-0102',
                    'email' => 'jc.martinez@ejemplo.test',
                    'address' => 'Calle El Conde #112, Zona Colonial, Santo Domingo',
                    'emergency_contact_name' => 'Ana Gómez',
                    'emergency_contact_phone' => '809-555-1102',
                    'allergies' => [],
                    'chronic_conditions' => ['Diabetes mellitus tipo 2'],
                    'habitual_medications' => ['Metformina 850 mg c/12h'],
                    'background_notes' => 'Seguimiento metabólico cada 3 meses.',
                ],
                [
                    'first_name' => 'Lucía',
                    'last_name' => 'Fernández Díaz',
                    'document_id' => '001-3456789-3',
                    'birth_date' => '1994-11-05',
                    'sex' => 'F',
                    'blood_type' => 'B+',
                    'phone' => '829-555-0103',
                    'email' => 'lucia.fernandez@ejemplo.test',
                    'address' => 'Residencial Jardines del Norte, Apt 3B',
                    'emergency_contact_name' => 'Pedro Fernández',
                    'emergency_contact_phone' => '829-555-1103',
                    'allergies' => ['Sulfas'],
                    'chronic_conditions' => ['Asma leve intermitente'],
                    'habitual_medications' => ['Salbutamol inhalador PRN'],
                    'background_notes' => 'Sin hospitalizaciones recientes.',
                ],
                [
                    'first_name' => 'Luis',
                    'last_name' => 'Pérez Castro',
                    'document_id' => '001-4567890-4',
                    'birth_date' => '1968-02-19',
                    'sex' => 'M',
                    'blood_type' => 'O-',
                    'phone' => '809-555-0104',
                    'email' => 'luis.perez@ejemplo.test',
                    'address' => 'Ensanche Naco, Calle Fantino Falco #28',
                    'emergency_contact_name' => 'Rosa Castro',
                    'emergency_contact_phone' => '809-555-1104',
                    'allergies' => [],
                    'chronic_conditions' => ['Dislipidemia', 'Hipertensión arterial'],
                    'habitual_medications' => ['Atorvastatina 20 mg c/24h', 'Amlodipino 5 mg c/24h'],
                    'background_notes' => 'Requiere control lipídico semestral.',
                ],
                [
                    'first_name' => 'Carmen',
                    'last_name' => 'Sánchez Morales',
                    'document_id' => '001-5678901-5',
                    'birth_date' => '1985-07-30',
                    'sex' => 'F',
                    'blood_type' => 'AB+',
                    'phone' => '849-555-0105',
                    'email' => 'carmen.sanchez@ejemplo.test',
                    'address' => 'Gazcue, Calle Bolívar #74',
                    'emergency_contact_name' => 'Jorge Morales',
                    'emergency_contact_phone' => '849-555-1105',
                    'allergies' => ['AINEs (Ibuprofeno)'],
                    'chronic_conditions' => ['Migraña crónica'],
                    'habitual_medications' => [],
                    'background_notes' => 'Evitar prescripción de AINEs.',
                ],
                [
                    'first_name' => 'Miguel Ángel',
                    'last_name' => 'Torres Núñez',
                    'document_id' => '001-6789012-6',
                    'birth_date' => '1991-01-14',
                    'sex' => 'M',
                    'blood_type' => 'A-',
                    'phone' => '809-555-0106',
                    'email' => 'miguel.torres@ejemplo.test',
                    'address' => 'Bella Vista, Av. Sarasota #90',
                    'emergency_contact_name' => 'Elena Núñez',
                    'emergency_contact_phone' => '809-555-1106',
                    'allergies' => [],
                    'chronic_conditions' => [],
                    'habitual_medications' => [],
                    'background_notes' => 'Chequeo preventivo anual.',
                ],
                [
                    'first_name' => 'Valeria',
                    'last_name' => 'Ramírez Lora',
                    'document_id' => '001-7890123-7',
                    'birth_date' => '1997-06-08',
                    'sex' => 'F',
                    'blood_type' => 'O+',
                    'phone' => '829-555-0107',
                    'email' => 'valeria.ramirez@ejemplo.test',
                    'address' => 'Evaristo Morales, Calle Luis F. Thomén #15',
                    'emergency_contact_name' => 'Marcos Ramírez',
                    'emergency_contact_phone' => '829-555-1107',
                    'allergies' => [],
                    'chronic_conditions' => ['Hipotiroidismo'],
                    'habitual_medications' => ['Levotiroxina 50 mcg en ayunas'],
                    'background_notes' => 'Último TSH dentro de rango normal.',
                ],
                [
                    'first_name' => 'Roberto',
                    'last_name' => 'Herrera Soto',
                    'document_id' => '001-8901234-8',
                    'birth_date' => '1973-12-03',
                    'sex' => 'M',
                    'blood_type' => 'O+',
                    'phone' => '809-555-0108',
                    'email' => 'roberto.herrera@ejemplo.test',
                    'address' => 'Mirador Sur, Av. Anacaona #210',
                    'emergency_contact_name' => 'Patricia Soto',
                    'emergency_contact_phone' => '809-555-1108',
                    'allergies' => ['Mariscos'],
                    'chronic_conditions' => ['Reflujo gastroesofágico'],
                    'habitual_medications' => ['Omeprazol 20 mg c/24h'],
                    'background_notes' => 'Mejoría notable con cambios dietéticos.',
                ],
                [
                    'first_name' => 'Isabel',
                    'last_name' => 'Vega Batista',
                    'document_id' => '001-9012345-9',
                    'birth_date' => '1982-03-27',
                    'sex' => 'F',
                    'blood_type' => 'A+',
                    'phone' => '849-555-0109',
                    'email' => 'isabel.vega@ejemplo.test',
                    'address' => 'Los Cacicazgos, Calle Hatuey #33',
                    'emergency_contact_name' => 'David Batista',
                    'emergency_contact_phone' => '849-555-1109',
                    'allergies' => [],
                    'chronic_conditions' => ['Rinitis alérgica'],
                    'habitual_medications' => ['Cetirizina 10 mg PRN'],
                    'background_notes' => 'Episodios estacionales.',
                ],
                [
                    'first_name' => 'Andrés',
                    'last_name' => 'Guzmán Reyes',
                    'document_id' => '002-1122334-1',
                    'birth_date' => '1990-08-15',
                    'sex' => 'M',
                    'blood_type' => 'B-',
                    'phone' => '809-555-0110',
                    'email' => 'andres.guzman@ejemplo.test',
                    'address' => 'Arroyo Hondo, Calle Primera #12',
                    'emergency_contact_name' => 'Marta Reyes',
                    'emergency_contact_phone' => '809-555-1110',
                    'allergies' => [],
                    'chronic_conditions' => [],
                    'habitual_medications' => [],
                    'background_notes' => 'Paciente activo, realiza actividad física regular.',
                ],
                [
                    'first_name' => 'Daniela',
                    'last_name' => 'Ortega Méndez',
                    'document_id' => '002-2233445-2',
                    'birth_date' => '2001-10-10',
                    'sex' => 'F',
                    'blood_type' => 'O+',
                    'phone' => '829-555-0111',
                    'email' => 'daniela.ortega@ejemplo.test',
                    'address' => 'Zona Universitaria, Av. Alma Máter #54',
                    'emergency_contact_name' => 'Silvia Méndez',
                    'emergency_contact_phone' => '829-555-1111',
                    'allergies' => ['Amoxicilina'],
                    'chronic_conditions' => [],
                    'habitual_medications' => [],
                    'background_notes' => 'Estudiante universitaria, chequeo general.',
                ],
                [
                    'first_name' => 'Fernando',
                    'last_name' => 'Cabrera Polanco',
                    'document_id' => '002-3344556-3',
                    'birth_date' => '1965-05-22',
                    'sex' => 'M',
                    'blood_type' => 'A+',
                    'phone' => '809-555-0112',
                    'email' => 'fernando.cabrera@ejemplo.test',
                    'address' => 'Ensanche Ozama, Calle Club Rotario #8',
                    'emergency_contact_name' => 'Nuria Polanco',
                    'emergency_contact_phone' => '809-555-1112',
                    'allergies' => [],
                    'chronic_conditions' => ['Hipertensión arterial', 'Osteoartritis leve'],
                    'habitual_medications' => ['Enalapril 10 mg c/12h'],
                    'background_notes' => 'Evaluación cardiovascular anual.',
                ],
            ];

            foreach ($patientsData as $index => $patientData) {
                $insurer = $insurerList->isNotEmpty() && $index % 5 !== 4
                    ? $insurerList[$index % $insurerList->count()]
                    : null;

                Patient::query()->firstOrCreate(
                    ['document_id' => $patientData['document_id']],
                    [
                        ...$patientData,
                        'insurer_id' => $insurer?->id,
                        'insurance_provider' => $insurer?->name,
                        'insurance_number' => $insurer ? sprintf('POL-%04d-%03d', 2026, 100 + $index) : null,
                    ],
                );
            }
        });
    }

    public function down(): void
    {
        Model::withoutEvents(function (): void {
            Patient::withTrashed()
                ->whereIn('document_id', $this->demoPatientDocumentIds)
                ->forceDelete();

            MedicalTemplate::query()
                ->whereIn('name', $this->demoTemplateNames)
                ->delete();

            $serviceIds = MedicalService::withTrashed()
                ->whereIn('code', $this->demoServiceCodes)
                ->pluck('id');

            if ($serviceIds->isNotEmpty()) {
                MedicalServiceInsurerCoverage::query()
                    ->whereIn('medical_service_id', $serviceIds)
                    ->delete();

                MedicalService::withTrashed()
                    ->whereIn('id', $serviceIds)
                    ->forceDelete();
            }

            Insurer::withTrashed()
                ->whereIn('code', $this->demoInsurerCodes)
                ->forceDelete();
        });
    }
};
