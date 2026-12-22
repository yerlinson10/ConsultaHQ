export interface Cie10Entry {
    code: string;
    description: string;
    category: string;
}

/**
 * Curated high-frequency Spanish CIE-10 / ICD-10 catalog for outpatient clinical practice.
 */
export const CIE10_CATALOG: Cie10Entry[] = [
    { code: 'I10', description: 'Hipertensión esencial (primaria)', category: 'Cardiovascular' },
    { code: 'I20.9', description: 'Angina de pecho, no especificada', category: 'Cardiovascular' },
    { code: 'I48', description: 'Fibrilación y aleteo auricular', category: 'Cardiovascular' },
    { code: 'I50.9', description: 'Insuficiencia cardíaca, no especificada', category: 'Cardiovascular' },
    { code: 'E11.9', description: 'Diabetes mellitus tipo 2 sin complicaciones', category: 'Endocrino' },
    { code: 'E10.9', description: 'Diabetes mellitus tipo 1 sin complicaciones', category: 'Endocrino' },
    { code: 'E03.9', description: 'Hipotiroidismo, no especificado', category: 'Endocrino' },
    { code: 'E05.9', description: 'Tirotoxicosis / Hipertiroidismo', category: 'Endocrino' },
    { code: 'E78.5', description: 'Hiperlipidemia / Dislipidemia, no especificada', category: 'Endocrino' },
    { code: 'E66.9', description: 'Obesidad, no especificada', category: 'Endocrino' },
    { code: 'J00', description: 'Rinofaringitis aguda (resfriado común)', category: 'Respiratorio' },
    { code: 'J02.9', description: 'Faringitis aguda, no especificada', category: 'Respiratorio' },
    { code: 'J03.9', description: 'Amigdalitis aguda, no especificada', category: 'Respiratorio' },
    { code: 'J01.9', description: 'Sinusitis aguda, no especificada', category: 'Respiratorio' },
    { code: 'J06.9', description: 'Infección aguda de las vías respiratorias superiores', category: 'Respiratorio' },
    { code: 'J18.9', description: 'Neumonía, no especificada', category: 'Respiratorio' },
    { code: 'J20.9', description: 'Bronquitis aguda, no especificada', category: 'Respiratorio' },
    { code: 'J30.4', description: 'Rinitis alérgica, no especificada', category: 'Respiratorio' },
    { code: 'J45.9', description: 'Asma, no especificada', category: 'Respiratorio' },
    { code: 'J44.9', description: 'Enfermedad pulmonar obstructiva crónica (EPOC)', category: 'Respiratorio' },
    { code: 'K21.9', description: 'Enfermedad por reflujo gastroesofágico (ERGE)', category: 'Digestivo' },
    { code: 'K29.7', description: 'Gastritis, no especificada', category: 'Digestivo' },
    { code: 'K30', description: 'Dispepsia funcional', category: 'Digestivo' },
    { code: 'K58.9', description: 'Síndrome del intestino irritable', category: 'Digestivo' },
    { code: 'A09', description: 'Gastroenteritis y colitis de origen infeccioso', category: 'Digestivo' },
    { code: 'N39.0', description: 'Infección de vías urinarias, sitio no especificado', category: 'Genitourinario' },
    { code: 'N20.0', description: 'Cálculo del riñón (litiasis renal)', category: 'Genitourinario' },
    { code: 'M54.5', description: 'Lumbago no especificado (lumbalgia)', category: 'Musculoesquelético' },
    { code: 'M54.2', description: 'Cervicalgia', category: 'Musculoesquelético' },
    { code: 'M25.5', description: 'Dolor articular (artralgia)', category: 'Musculoesquelético' },
    { code: 'M19.9', description: 'Artrosis, no especificada', category: 'Musculoesquelético' },
    { code: 'G43.9', description: 'Migraña, no especificada', category: 'Neurológico' },
    { code: 'G44.2', description: 'Cefalea tensional', category: 'Neurológico' },
    { code: 'R51', description: 'Cefalea', category: 'Síntomas' },
    { code: 'R50.9', description: 'Fiebre, no especificada', category: 'Síntomas' },
    { code: 'F41.1', description: 'Trastorno de ansiedad generalizada', category: 'Salud mental' },
    { code: 'F32.9', description: 'Episodio depresivo, no especificado', category: 'Salud mental' },
    { code: 'G47.0', description: 'Insomnio / Trastorno del inicio y mantenimiento del sueño', category: 'Salud mental' },
    { code: 'L20.9', description: 'Dermatitis atópica, no especificada', category: 'Dermatología' },
    { code: 'L23.9', description: 'Dermatitis alérgica de contacto', category: 'Dermatología' },
    { code: 'L50.9', description: 'Urticaria, no especificada', category: 'Dermatología' },
    { code: 'B35.9', description: 'Dermatofitosis / Micosis superficial', category: 'Dermatología' },
    { code: 'H10.9', description: 'Conjuntivitis, no especificada', category: 'Oftalmología / ORL' },
    { code: 'H66.9', description: 'Otitis media, no especificada', category: 'Oftalmología / ORL' },
    { code: 'D50.9', description: 'Anemia por deficiencia de hierro', category: 'Hematología' },
    { code: 'A97.9', description: 'Dengue, no especificado', category: 'Infecciosas' },
    { code: 'U07.1', description: 'COVID-19, virus identificado', category: 'Infecciosas' },
    { code: 'Z00.0', description: 'Examen médico general / Chequeo preventivo', category: 'Preventivo' },
    { code: 'Z34.9', description: 'Supervisión de embarazo normal', category: 'Preventivo' },
];

export const TEMPLATE_PLACEHOLDERS: Array<{ token: string; label: string }> = [
    { token: '{{paciente_nombre}}', label: 'Nombre del paciente' },
    { token: '{{edad}}', label: 'Edad' },
    { token: '{{cedula}}', label: 'Cédula / ID' },
    { token: '{{fecha}}', label: 'Fecha actual' },
    { token: '{{alergias}}', label: 'Alergias conocidas' },
    { token: '{{medico_nombre}}', label: 'Nombre del médico' },
    { token: '{{clinica_nombre}}', label: 'Nombre del consultorio' },
];

export const POSOLOGY_FREQUENCY_CHIPS = ['c/6h', 'c/8h', 'c/12h', 'c/24h', '1 vez/día', 'PRN'];
export const POSOLOGY_DURATION_CHIPS = ['3 días', '5 días', '7 días', '10 días', '14 días', '30 días', 'Continuo'];

interface DrugClassRule {
    groupName: string;
    allergyKeywords: string[];
    drugKeywords: string[];
}

const DRUG_CROSS_REACTIVITY_RULES: DrugClassRule[] = [
    {
        groupName: 'Penicilinas / Betalactámicos',
        allergyKeywords: ['penicilina', 'penicil', 'betalactam', 'amoxicil', 'ampicil'],
        drugKeywords: ['penicilina', 'amoxicilina', 'ampicilina', 'augmentin', 'amoxiclav', 'piperacilina', 'dicloxacilina', 'oxacilina', 'cloxacilina', 'cefalexina', 'cefadroxilo', 'ceftriaxona', 'cefuroxima', 'cefixima'],
    },
    {
        groupName: 'AINEs / Antiinflamatorios',
        allergyKeywords: ['aine', 'aines', 'ibuprofeno', 'aspirina', 'aas', 'diclofenaco', 'naproxeno', 'ketorolaco', 'piroxicam', 'meloxicam', 'dipirona', 'metamizol'],
        drugKeywords: ['ibuprofeno', 'naproxeno', 'diclofenaco', 'ketorolaco', 'ketoprofeno', 'meloxicam', 'piroxicam', 'celecoxib', 'etoricoxib', 'aspirina', 'acido acetilsalicilico', 'dexketoprofeno', 'indometacina', 'nimesulida'],
    },
    {
        groupName: 'Sulfonamidas / Sulfas',
        allergyKeywords: ['sulfa', 'sulfonamida', 'trimetoprim', 'bactrim', 'sulfametoxazol'],
        drugKeywords: ['sulfametoxazol', 'trimetoprim', 'bactrim', 'cotrimoxazol', 'sulfadiazina', 'sulfasalazina', 'furosemida', 'hidroclorotiazida', 'celecoxib'],
    },
    {
        groupName: 'Macrólidos',
        allergyKeywords: ['macrolido', 'azitromicina', 'claritromicina', 'eritromicina'],
        drugKeywords: ['azitromicina', 'claritromicina', 'eritromicina'],
    },
    {
        groupName: 'Fluoroquinolonas',
        allergyKeywords: ['quinolona', 'ciprofloxacina', 'levofloxacina', 'moxifloxacina'],
        drugKeywords: ['ciprofloxacina', 'levofloxacina', 'moxifloxacina', 'norfloxacina', 'ofloxacina'],
    },
    {
        groupName: 'Cefalosporinas',
        allergyKeywords: ['cefalosporina', 'ceftriaxona', 'cefalexina', 'cefuroxima', 'cefadroxilo'],
        drugKeywords: ['cefalexina', 'cefadroxilo', 'ceftriaxona', 'cefuroxima', 'cefixima', 'cefotaxima', 'cefepime', 'cefazolin'],
    },
    {
        groupName: 'Dipirona / Metamizol',
        allergyKeywords: ['dipirona', 'metamizol', 'novalgina'],
        drugKeywords: ['dipirona', 'metamizol', 'novalgina'],
    },
    {
        groupName: 'Yodo / Contrastes',
        allergyKeywords: ['yodo', 'iodo', 'contraste'],
        drugKeywords: ['amiodarona', 'povidona', 'yodo', 'lugol'],
    },
];

function normalizeText(value: string): string {
    return value
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
}

export interface AllergyMedicationConflict {
    medication: string;
    allergy: string;
    reason: string;
    severity: 'direct' | 'class';
}

/**
 * Cross-checks prescribed medications against a patient's recorded allergies (direct + drug-class match).
 */
export function detectAllergyConflicts(
    allergies: string[] | undefined | null,
    medications: string[],
): AllergyMedicationConflict[] {
    if (!allergies || allergies.length === 0 || medications.length === 0) {
        return [];
    }

    const conflicts: AllergyMedicationConflict[] = [];
    const seen = new Set<string>();

    for (const rawMed of medications) {
        const med = normalizeText(rawMed);
        if (med.length < 3) continue;

        for (const rawAllergy of allergies) {
            const allergy = normalizeText(rawAllergy);
            if (allergy.length < 3) continue;

            // Direct match
            if (med.includes(allergy) || allergy.includes(med)) {
                const key = `${rawMed}|${rawAllergy}`;
                if (!seen.has(key)) {
                    seen.add(key);
                    conflicts.push({
                        medication: rawMed,
                        allergy: rawAllergy,
                        reason: `Coincidencia directa con alergia registrada (${rawAllergy})`,
                        severity: 'direct',
                    });
                }
                continue;
            }

            // Drug-class cross-reactivity match
            for (const rule of DRUG_CROSS_REACTIVITY_RULES) {
                const allergyMatches = rule.allergyKeywords.some((k) => allergy.includes(k));
                const medMatches = rule.drugKeywords.some((k) => med.includes(k));
                if (allergyMatches && medMatches) {
                    const key = `${rawMed}|${rawAllergy}`;
                    if (!seen.has(key)) {
                        seen.add(key);
                        conflicts.push({
                            medication: rawMed,
                            allergy: rawAllergy,
                            reason: `Reactividad cruzada posible (${rule.groupName}) con alergia a ${rawAllergy}`,
                            severity: 'class',
                        });
                    }
                }
            }
        }
    }

    return conflicts;
}

export function formatPatientAge(birthDate: string | null | undefined): string | null {
    if (!birthDate) return null;
    const match = birthDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const today = new Date();
    let age = today.getFullYear() - year;
    const m = today.getMonth() - month;
    if (m < 0 || (m === 0 && today.getDate() < day)) {
        age--;
    }
    if (age < 0 || age > 130) return null;
    return `${age} años`;
}
