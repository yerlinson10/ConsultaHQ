import { useEffect, useRef, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ChevronLeft,
    ChevronRight,
    Loader2,
    Plus,
    Search,
    Stethoscope,
    Users,
    X,
} from 'lucide-react';
import { PatientFormDialog } from '@/components/patients/PatientFormDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { AppLayout } from '@/layouts/AppLayout';
import { formatPatientAge } from '@/lib/clinicalData';
import type { InsurerItem, PaginatedResponse, PatientSummary } from '@/types';

interface PatientsIndexProps {
    patients: PaginatedResponse<PatientSummary>;
    insurers?: InsurerItem[];
    filters: {
        search: string;
        insurer_id?: string;
        only_allergies?: boolean;
    };
    can: {
        create: boolean;
        view_clinical: boolean;
    };
}

export default function PatientsIndex({ patients, insurers = [], filters, can }: PatientsIndexProps) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [insurerId, setInsurerId] = useState(filters.insurer_id ?? '');
    const [onlyAllergies, setOnlyAllergies] = useState(Boolean(filters.only_allergies));
    const [searching, setSearching] = useState(false);
    const [createOpen, setCreateOpen] = useState(false);
    const isFirstRender = useRef(true);

    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }

        const timeout = window.setTimeout(() => {
            const params: Record<string, string | number> = {};
            if (search.trim()) params.search = search.trim();
            if (insurerId && insurerId !== 'all') params.insurer_id = insurerId;
            if (onlyAllergies) params.only_allergies = 1;

            setSearching(true);
            router.get('/patients', params, {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                onFinish: () => setSearching(false),
            });
        }, 240);

        return () => window.clearTimeout(timeout);
    }, [search, insurerId, onlyAllergies]);

    const goToPage = (url: string | null) => {
        if (!url) return;
        router.visit(url, { preserveState: true, preserveScroll: true });
    };

    const hasActiveFilters = Boolean(search.trim() || (insurerId && insurerId !== 'all') || onlyAllergies);

    return (
        <AppLayout
            title="Pacientes"
            subtitle="Directorio y perfiles administrativos"
            actions={
                can.create ? (
                    <Button size="sm" onClick={() => setCreateOpen(true)}>
                        <Plus className="h-4 w-4" />
                        Nuevo paciente
                    </Button>
                ) : null
            }
        >
            <Head title="Pacientes" />

            <div className="space-y-4">
                <Card>
                    <CardHeader className="space-y-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <CardTitle>Listado de pacientes</CardTitle>
                                <CardDescription>
                                    {patients.total === 1
                                        ? '1 paciente encontrado'
                                        : `${patients.total} pacientes encontrados`}
                                </CardDescription>
                            </div>

                            <div className="relative w-full sm:max-w-sm">
                                {searching ? (
                                    <Loader2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
                                ) : (
                                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                )}
                                <Input
                                    type="search"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Buscar por nombre, cédula o teléfono..."
                                    className="pl-9 pr-9"
                                    aria-label="Buscar pacientes"
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => setSearch('')}
                                        className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
                                        aria-label="Limpiar búsqueda"
                                    >
                                        <X className="h-3.5 w-3.5" />
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Quick filter bar */}
                        <div className="flex flex-wrap items-center gap-2">
                            {insurers.length > 0 && (
                                <Select
                                    value={insurerId || 'all'}
                                    onValueChange={(v) => setInsurerId(v === 'all' ? '' : v)}
                                >
                                    <SelectTrigger
                                        aria-label="Filtrar por ARS o seguro"
                                        className="h-8 w-auto min-w-[180px] text-xs"
                                    >
                                        <SelectValue placeholder="Todas las ARS" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">Todas las aseguradoras</SelectItem>
                                        {insurers.map((ins) => (
                                            <SelectItem key={ins.id} value={String(ins.id)}>
                                                {ins.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}

                            <Button
                                type="button"
                                size="sm"
                                variant={onlyAllergies ? 'destructive' : 'outline'}
                                aria-pressed={onlyAllergies}
                                onClick={() => setOnlyAllergies((prev) => !prev)}
                                className="h-8 text-xs"
                            >
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Con alergias
                            </Button>

                            {hasActiveFilters && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                        setSearch('');
                                        setInsurerId('');
                                        setOnlyAllergies(false);
                                    }}
                                    className="h-8 text-xs text-muted-foreground"
                                >
                                    Limpiar filtros
                                </Button>
                            )}
                        </div>
                    </CardHeader>

                    <CardContent className="space-y-4">
                        {patients.data.length === 0 ? (
                            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 text-center">
                                <Users className="h-8 w-8 text-muted-foreground" />
                                <p className="mt-3 text-sm font-medium text-foreground">
                                    {hasActiveFilters
                                        ? 'No se encontraron pacientes con esos filtros'
                                        : 'Sin pacientes registrados'}
                                </p>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    {hasActiveFilters
                                        ? 'Prueba con otra cédula, nombre o quita los filtros activos.'
                                        : 'Registra el primer paciente para comenzar.'}
                                </p>
                            </div>
                        ) : (
                            <>
                                {/* Mobile Cards */}
                                <div className="space-y-3 md:hidden">
                                    {patients.data.map((patient) => {
                                        const ageLabel =
                                            patient.age !== undefined && patient.age !== null
                                                ? `${patient.age} años`
                                                : formatPatientAge(patient.birth_date);

                                        return (
                                            <div
                                                key={patient.id}
                                                className="space-y-2.5 rounded-xl border border-border bg-card p-3.5"
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <Link
                                                            href={`/patients/${patient.id}`}
                                                            className="font-semibold text-foreground hover:text-primary hover:underline"
                                                        >
                                                            {patient.full_name}
                                                        </Link>
                                                        <p className="text-xs text-muted-foreground tabular-nums">
                                                            {patient.document_id ?? 'Sin cédula'}
                                                            {ageLabel ? ` · ${ageLabel}` : ''}
                                                        </p>
                                                    </div>
                                                    {patient.has_allergies && (
                                                        <Badge variant="destructive" className="shrink-0 gap-1 text-[11px]">
                                                            <AlertTriangle className="h-3 w-3" />
                                                            Alergias
                                                        </Badge>
                                                    )}
                                                </div>
                                                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                                    <span>Tel: {patient.phone ?? '—'}</span>
                                                    <span>ARS: {patient.insurance_provider ?? 'Privado'}</span>
                                                </div>
                                                <div className="flex items-center gap-2 pt-1">
                                                    <Button asChild size="sm" variant="outline" className="flex-1">
                                                        <Link href={`/patients/${patient.id}`}>Ver perfil</Link>
                                                    </Button>
                                                    {can.view_clinical && (
                                                        <Button asChild size="sm" className="flex-1">
                                                            <Link href={`/patients/${patient.id}/consultations/create`}>
                                                                <Stethoscope className="h-3.5 w-3.5" />
                                                                Consulta
                                                            </Link>
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Desktop Table */}
                                <div className="hidden overflow-x-auto md:block">
                                    <table className="w-full text-left text-sm">
                                        <thead className="border-b border-border text-xs text-muted-foreground">
                                            <tr>
                                                <th className="py-2.5 pr-4 font-medium">Paciente</th>
                                                <th className="py-2.5 pr-4 font-medium">Cédula / ID</th>
                                                <th className="py-2.5 pr-4 font-medium">Edad</th>
                                                <th className="py-2.5 pr-4 font-medium">Teléfono</th>
                                                <th className="py-2.5 pr-4 font-medium">ARS / Seguro</th>
                                                <th className="py-2.5 text-right font-medium">Acciones</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border">
                                            {patients.data.map((patient) => {
                                                const ageLabel =
                                                    patient.age !== undefined && patient.age !== null
                                                        ? `${patient.age} años`
                                                        : formatPatientAge(patient.birth_date);

                                                return (
                                                    <tr
                                                        key={patient.id}
                                                        className="transition-colors hover:bg-secondary/40"
                                                    >
                                                        <td className="py-3 pr-4">
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <Link
                                                                    href={`/patients/${patient.id}`}
                                                                    className="font-medium text-foreground hover:text-primary hover:underline"
                                                                >
                                                                    {patient.full_name}
                                                                </Link>
                                                                {patient.has_allergies && (
                                                                    <Badge
                                                                        variant="destructive"
                                                                        className="gap-1 px-2 py-0 text-[11px]"
                                                                    >
                                                                        <AlertTriangle className="h-3 w-3" />
                                                                        Alergias
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                            {patient.email && (
                                                                <p className="text-xs text-muted-foreground">
                                                                    {patient.email}
                                                                </p>
                                                            )}
                                                        </td>
                                                        <td className="py-3 pr-4 font-mono text-xs tabular-nums text-foreground">
                                                            {patient.document_id ?? '—'}
                                                        </td>
                                                        <td className="py-3 pr-4 text-xs tabular-nums text-muted-foreground">
                                                            {ageLabel ?? '—'}
                                                        </td>
                                                        <td className="py-3 pr-4 tabular-nums text-muted-foreground">
                                                            {patient.phone ?? '—'}
                                                        </td>
                                                        <td className="py-3 pr-4 text-muted-foreground">
                                                            {patient.insurance_provider ?? '—'}
                                                        </td>
                                                        <td className="py-3 text-right">
                                                            <div className="inline-flex items-center gap-1.5">
                                                                {can.view_clinical && (
                                                                    <Button asChild size="sm" variant="ghost">
                                                                        <Link href={`/patients/${patient.id}/consultations/create`}>
                                                                            <Stethoscope className="h-3.5 w-3.5 text-primary" />
                                                                            Consulta
                                                                        </Link>
                                                                    </Button>
                                                                )}
                                                                <Button asChild size="sm" variant="outline">
                                                                    <Link href={`/patients/${patient.id}`}>
                                                                        Ver perfil
                                                                    </Link>
                                                                </Button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </>
                        )}

                        {patients.last_page > 1 && (
                            <div className="flex flex-col items-center justify-between gap-3 border-t border-border pt-4 sm:flex-row">
                                <p className="text-xs tabular-nums text-muted-foreground">
                                    Mostrando {patients.from ?? 0}–{patients.to ?? 0} de {patients.total}
                                </p>
                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={!patients.prev_page_url}
                                        onClick={() => goToPage(patients.prev_page_url)}
                                    >
                                        <ChevronLeft className="h-4 w-4" />
                                        Anterior
                                    </Button>
                                    <span className="text-xs tabular-nums text-muted-foreground">
                                        Página {patients.current_page} de {patients.last_page}
                                    </span>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={!patients.next_page_url}
                                        onClick={() => goToPage(patients.next_page_url)}
                                    >
                                        Siguiente
                                        <ChevronRight className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            <PatientFormDialog
                open={createOpen}
                onOpenChange={setCreateOpen}
                insurers={insurers}
                canViewClinical={can.view_clinical}
            />
        </AppLayout>
    );
}
