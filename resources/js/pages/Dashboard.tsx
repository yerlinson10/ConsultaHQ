import { Head, Link, usePage } from '@inertiajs/react';
import {
    CalendarDays,
    ClipboardList,
    FileText,
    ShieldCheck,
    UserCheck,
    Users,
    Wallet,
} from 'lucide-react';
import { AppLayout } from '@/layouts/AppLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { SharedPageProps } from '@/types';

interface DashboardStats {
    patients: number;
    appointments_today: number;
    arrivals_waiting: number;
    payments_today_cents: number;
}

interface ClinicalStats {
    clinical_records: number;
    medical_reports: number;
    active_templates: number;
}

interface DashboardProps {
    stats: DashboardStats;
    clinicalStats: ClinicalStats | null;
}

function formatCurrency(cents: number): string {
    return new Intl.NumberFormat('es-ES', {
        style: 'currency',
        currency: 'USD',
    }).format(cents / 100);
}

export default function Dashboard({ stats, clinicalStats }: DashboardProps) {
    const { auth } = usePage<SharedPageProps>().props;
    const user = auth.user!;

    return (
        <AppLayout
            title="Dashboard"
            subtitle={`Bienvenido, ${user.name}`}
            actions={
                <Button asChild size="sm">
                    <Link href="/agenda">Ver agenda</Link>
                </Button>
            }
        >
            <Head title="Dashboard" />

            <div className="space-y-6">
                {/* Operational KPIs (visible to doctor & secretaria) */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardDescription>Pacientes registrados</CardDescription>
                            <Users className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-semibold tracking-tight">
                                {stats.patients}
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardDescription>Citas de hoy</CardDescription>
                            <CalendarDays className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-semibold tracking-tight">
                                {stats.appointments_today}
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardDescription>En sala de espera</CardDescription>
                            <UserCheck className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-semibold tracking-tight">
                                {stats.arrivals_waiting}
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardDescription>Cobros del día</CardDescription>
                            <Wallet className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-semibold tracking-tight">
                                {formatCurrency(stats.payments_today_cents)}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Clinical section (strictly hidden when user cannot access clinical data) */}
                {user.can_access_clinical && clinicalStats ? (
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between">
                            <div>
                                <CardTitle>Resumen clínico</CardTitle>
                                <CardDescription>
                                    Visible exclusivamente para el rol médico.
                                </CardDescription>
                            </div>
                            <Badge variant="clinical">Acceso clínico</Badge>
                        </CardHeader>
                        <CardContent>
                            <div className="grid gap-4 sm:grid-cols-3">
                                <div className="rounded-lg border border-border bg-background p-4">
                                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                        <ClipboardList className="h-4 w-4 text-primary" />
                                        Diagnósticos / Notas
                                    </div>
                                    <p className="mt-2 text-2xl font-semibold">
                                        {clinicalStats.clinical_records}
                                    </p>
                                </div>
                                <div className="rounded-lg border border-border bg-background p-4">
                                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                        <FileText className="h-4 w-4 text-primary" />
                                        Informes médicos
                                    </div>
                                    <p className="mt-2 text-2xl font-semibold">
                                        {clinicalStats.medical_reports}
                                    </p>
                                </div>
                                <div className="rounded-lg border border-border bg-background p-4">
                                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                        <FileText className="h-4 w-4 text-primary" />
                                        Plantillas activas
                                    </div>
                                    <p className="mt-2 text-2xl font-semibold">
                                        {clinicalStats.active_templates}
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ) : (
                    <Card>
                        <CardContent className="flex items-start gap-3 p-5">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                                <ShieldCheck className="h-5 w-5" />
                            </div>
                            <div>
                                <p className="text-sm font-medium text-foreground">
                                    Vista operativa de recepción
                                </p>
                                <p className="mt-0.5 text-sm text-muted-foreground">
                                    Tu rol permite gestionar pacientes, agenda, llegadas y cobros. Los diagnósticos, informes médicos y plantillas clínicas están restringidos al médico.
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}
