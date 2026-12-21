import { useEffect, useRef, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ChevronLeft,
    ChevronRight,
    Plus,
    Search,
    Users,
    X,
} from 'lucide-react';
import { PatientFormDialog } from '@/components/patients/PatientFormDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { AppLayout } from '@/layouts/AppLayout';
import type { PaginatedResponse, PatientSummary, SharedPageProps } from '@/types';

interface PatientsIndexProps {
    patients: PaginatedResponse<PatientSummary>;
    filters: {
        search: string;
    };
    can: {
        create: boolean;
        view_clinical: boolean;
    };
}

export default function PatientsIndex({ patients, filters, can }: PatientsIndexProps) {
    const { flash } = usePage<SharedPageProps>().props;
    const [search, setSearch] = useState(filters.search ?? '');
    const [createOpen, setCreateOpen] = useState(false);
    const isFirstRender = useRef(true);

    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }

        const timeout = window.setTimeout(() => {
            router.get(
                '/patients',
                search.trim() ? { search: search.trim() } : {},
                {
                    preserveState: true,
                    preserveScroll: true,
                    replace: true,
                },
            );
        }, 250);

        return () => window.clearTimeout(timeout);
    }, [search]);

    const goToPage = (url: string | null) => {
        if (!url) return;
        router.visit(url, { preserveState: true, preserveScroll: true });
    };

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
                {flash.success && (
                    <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800">
                        {flash.success}
                    </div>
                )}

                <Card>
                    <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <CardTitle>Listado de pacientes</CardTitle>
                            <CardDescription>
                                {patients.total === 1
                                    ? '1 paciente encontrado'
                                    : `${patients.total} pacientes encontrados`}
                            </CardDescription>
                        </div>

                        <div className="relative w-full sm:max-w-sm">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Buscar por nombre, cédula o teléfono..."
                                className="pl-9 pr-8"
                                aria-label="Buscar pacientes"
                            />
                            {search && (
                                <button
                                    type="button"
                                    onClick={() => setSearch('')}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                                    aria-label="Limpiar búsqueda"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </div>
                    </CardHeader>

                    <CardContent className="space-y-4">
                        {patients.data.length === 0 ? (
                            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 text-center">
                                <Users className="h-8 w-8 text-muted-foreground" />
                                <p className="mt-3 text-sm font-medium text-foreground">
                                    {search
                                        ? 'No se encontraron pacientes con esa búsqueda'
                                        : 'Sin pacientes registrados'}
                                </p>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    {search
                                        ? 'Prueba con otra cédula, nombre o número telefónico.'
                                        : 'Registra el primer paciente para comenzar.'}
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b border-border text-xs text-muted-foreground">
                                        <tr>
                                            <th className="py-2.5 pr-4 font-medium">Paciente</th>
                                            <th className="py-2.5 pr-4 font-medium">Cédula / ID</th>
                                            <th className="py-2.5 pr-4 font-medium">Teléfono</th>
                                            <th className="py-2.5 pr-4 font-medium">ARS / Seguro</th>
                                            <th className="py-2.5 text-right font-medium">Acción</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {patients.data.map((patient) => (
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
                                                <td className="py-3 pr-4 font-mono text-xs text-slate-700">
                                                    {patient.document_id ?? '—'}
                                                </td>
                                                <td className="py-3 pr-4 text-muted-foreground">
                                                    {patient.phone ?? '—'}
                                                </td>
                                                <td className="py-3 pr-4 text-muted-foreground">
                                                    {patient.insurance_provider ?? '—'}
                                                </td>
                                                <td className="py-3 text-right">
                                                    <Button asChild size="sm" variant="outline">
                                                        <Link href={`/patients/${patient.id}`}>
                                                            Ver perfil
                                                        </Link>
                                                    </Button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {patients.last_page > 1 && (
                            <div className="flex flex-col items-center justify-between gap-3 border-t border-border pt-4 sm:flex-row">
                                <p className="text-xs text-muted-foreground">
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
                                    <span className="text-xs text-muted-foreground">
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
                canViewClinical={can.view_clinical}
            />
        </AppLayout>
    );
}
