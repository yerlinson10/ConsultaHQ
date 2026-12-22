import { useEffect, useState } from 'react';
import { Head, Link, router, usePage, usePoll } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    CalendarDays,
    ClipboardList,
    Clock,
    FileText,
    Play,
    Plus,
    Stethoscope,
    UserCheck,
    Users,
    Wallet,
} from 'lucide-react';
import { AppLayout } from '@/layouts/AppLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatMoney } from '@/lib/currency';
import { cn } from '@/lib/utils';
import type { CurrencyTotalItem, SharedPageProps } from '@/types';

interface DashboardStats {
    patients: number;
    appointments_today: number;
    arrivals_waiting: number;
    payments_today_cents: number;
    payments_today_by_currency?: CurrencyTotalItem[];
    pending_charges_count?: number;
    default_currency?: string;
}

interface ClinicalStats {
    clinical_records: number;
    medical_reports: number;
    active_templates: number;
}

interface DashboardWaitingItem {
    id: number;
    patient_id: number;
    patient_name: string;
    patient_allergies: string[];
    doctor_name: string;
    reason: string | null;
    scheduled_at: string | null;
    waiting_room_arrived_at: string | null;
    consultation_url: string | null;
}

interface DashboardUpcomingItem {
    id: number;
    patient_id: number;
    patient_name: string;
    patient_phone: string | null;
    patient_allergies: string[];
    doctor_name: string;
    service_name: string | null;
    reason: string | null;
    scheduled_at: string | null;
    duration_minutes: number;
    status: string;
    status_label: string;
    waiting_room_arrived_at: string | null;
    consultation_url: string | null;
}

interface DashboardProps {
    stats: DashboardStats;
    clinicalStats: ClinicalStats | null;
    waitingRoom?: DashboardWaitingItem[];
    upcomingToday?: DashboardUpcomingItem[];
    todayDate?: string;
}

function formatTime(iso: string | null): string {
    if (!iso) return '—';
    const match = iso.match(/T(\d{2}):(\d{2})/);
    if (match) return `${match[1]}:${match[2]}`;
    const d = new Date(iso);
    return Number.isNaN(d.getTime())
        ? '—'
        : d.toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' });
}

function waitMinutes(arrivedAt: string | null, nowMs: number): number {
    if (!arrivedAt) return 0;
    const ms = new Date(arrivedAt).getTime();
    if (Number.isNaN(ms)) return 0;
    return Math.max(0, Math.floor((nowMs - ms) / 60000));
}

export default function Dashboard({
    stats,
    clinicalStats,
    waitingRoom = [],
    upcomingToday = [],
}: DashboardProps) {
    const { auth } = usePage<SharedPageProps>().props;
    const user = auth.user!;
    const [nowMs, setNowMs] = useState(() => Date.now());
    const [busyId, setBusyId] = useState<number | null>(null);

    // Live polling keeps waiting room & daily operational KPIs synchronized across workstations
    usePoll(20000, { only: ['stats', 'waitingRoom', 'upcomingToday'] });

    useEffect(() => {
        const timer = window.setInterval(() => setNowMs(Date.now()), 15000);
        return () => window.clearInterval(timer);
    }, []);

    const handleStatusAction = (appointmentId: number, status: string, redirectUrl?: string | null) => {
        setBusyId(appointmentId);
        router.patch(
            `/appointments/${appointmentId}/status`,
            { status },
            {
                preserveScroll: true,
                onSuccess: () => {
                    if (redirectUrl) {
                        router.visit(redirectUrl);
                    }
                },
                onFinish: () => setBusyId(null),
            },
        );
    };

    const paymentCurrencies =
        stats.payments_today_by_currency && stats.payments_today_by_currency.length > 0
            ? stats.payments_today_by_currency
            : [
                  {
                      currency: stats.default_currency || 'DOP',
                      total_cents: stats.payments_today_cents,
                      count: 0,
                  },
              ];

    return (
        <AppLayout
            title="Dashboard"
            subtitle={`Bienvenido, ${user.name}`}
            actions={
                <div className="flex items-center gap-2">
                    <Button asChild size="sm" variant="outline" className="hidden sm:inline-flex">
                        <Link href="/patients">
                            <Users className="h-4 w-4" />
                            Pacientes
                        </Link>
                    </Button>
                    <Button asChild size="sm">
                        <Link href="/agenda">
                            <Plus className="h-4 w-4" />
                            Ver agenda
                        </Link>
                    </Button>
                </div>
            }
        >
            <Head title="Dashboard" />

            <div className="space-y-6">
                {/* Actionable Operational KPIs */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Link
                        href="/patients"
                        className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        <Card className="h-full transition-colors group-hover:border-primary/40">
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardDescription>Pacientes registrados</CardDescription>
                                <Users className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-primary" />
                            </CardHeader>
                            <CardContent>
                                <div className="flex items-baseline justify-between">
                                    <span className="text-2xl font-semibold tracking-tight tabular-nums">
                                        {stats.patients}
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-xs font-medium text-primary opacity-80 group-hover:opacity-100">
                                        Ver directorio
                                        <ArrowRight className="h-3 w-3" />
                                    </span>
                                </div>
                            </CardContent>
                        </Card>
                    </Link>

                    <Link
                        href="/agenda"
                        className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        <Card className="h-full transition-colors group-hover:border-primary/40">
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardDescription>Citas de hoy</CardDescription>
                                <CalendarDays className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-primary" />
                            </CardHeader>
                            <CardContent>
                                <div className="flex items-baseline justify-between">
                                    <span className="text-2xl font-semibold tracking-tight tabular-nums">
                                        {stats.appointments_today}
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-xs font-medium text-primary opacity-80 group-hover:opacity-100">
                                        Abrir agenda
                                        <ArrowRight className="h-3 w-3" />
                                    </span>
                                </div>
                            </CardContent>
                        </Card>
                    </Link>

                    <Link
                        href="/agenda?view=day"
                        className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        <Card
                            className={cn(
                                'h-full transition-colors group-hover:border-primary/40',
                                stats.arrivals_waiting > 0 && 'border-status-pending-border',
                            )}
                        >
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardDescription>En sala de espera</CardDescription>
                                <UserCheck
                                    className={cn(
                                        'h-4 w-4',
                                        stats.arrivals_waiting > 0
                                            ? 'text-status-pending-fg'
                                            : 'text-muted-foreground',
                                    )}
                                />
                            </CardHeader>
                            <CardContent>
                                <div className="flex items-baseline justify-between">
                                    <span className="text-2xl font-semibold tracking-tight tabular-nums">
                                        {stats.arrivals_waiting}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                        {stats.arrivals_waiting > 0 ? 'Actualización en vivo' : 'Sin espera'}
                                    </span>
                                </div>
                            </CardContent>
                        </Card>
                    </Link>

                    <Link
                        href="/billing"
                        className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        <Card className="h-full transition-colors group-hover:border-primary/40">
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardDescription>Cobros del día</CardDescription>
                                <Wallet className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-primary" />
                            </CardHeader>
                            <CardContent className="space-y-1">
                                <div className="text-2xl font-semibold tracking-tight tabular-nums">
                                    {formatMoney(
                                        paymentCurrencies[0].total_cents,
                                        paymentCurrencies[0].currency,
                                    )}
                                </div>
                                {paymentCurrencies.length > 1 && (
                                    <div className="flex flex-wrap gap-x-2 text-xs text-muted-foreground tabular-nums">
                                        {paymentCurrencies.slice(1).map((c) => (
                                            <span key={c.currency}>
                                                + {formatMoney(c.total_cents, c.currency)}
                                            </span>
                                        ))}
                                    </div>
                                )}
                                {(stats.pending_charges_count ?? 0) > 0 && (
                                    <p className="text-xs text-status-pending-fg">
                                        {stats.pending_charges_count} cobro(s) pendiente(s) en caja
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                    </Link>
                </div>

                {/* Live Waiting Room + Today's Schedule */}
                <div className="grid gap-6 lg:grid-cols-12">
                    {/* Live Waiting Room */}
                    <Card className="lg:col-span-5">
                        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
                            <div>
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
                                    Sala de espera en vivo
                                </CardTitle>
                                <CardDescription>
                                    Pacientes presentes esperando atención hoy
                                </CardDescription>
                            </div>
                            <Badge variant={waitingRoom.length > 0 ? 'clinical' : 'secondary'}>
                                {waitingRoom.length}
                            </Badge>
                        </CardHeader>
                        <CardContent>
                            {waitingRoom.length === 0 ? (
                                <div className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-8 text-center">
                                    <UserCheck className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
                                    <p className="text-sm font-medium text-foreground">
                                        Sala de espera despejada
                                    </p>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        Cuando recepción marque la llegada de un paciente aparecerá aquí automáticamente.
                                    </p>
                                </div>
                            ) : (
                                <ul className="space-y-2.5">
                                    {waitingRoom.map((item) => {
                                        const mins = waitMinutes(item.waiting_room_arrived_at, nowMs);
                                        const isUrgent = mins >= 30;
                                        const isWarning = mins >= 15 && mins < 30;
                                        return (
                                            <li
                                                key={item.id}
                                                className={cn(
                                                    'rounded-lg border p-3 transition-colors',
                                                    isUrgent
                                                        ? 'border-status-void-border bg-status-void-bg'
                                                        : isWarning
                                                          ? 'border-status-pending-border bg-status-pending-bg'
                                                          : 'border-border bg-background',
                                                )}
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <Link
                                                            href={`/patients/${item.patient_id}`}
                                                            className="truncate text-sm font-semibold text-foreground hover:text-primary hover:underline"
                                                        >
                                                            {item.patient_name}
                                                        </Link>
                                                        <p className="truncate text-xs text-muted-foreground">
                                                            Cita {formatTime(item.scheduled_at)} · {item.doctor_name}
                                                        </p>
                                                        {item.patient_allergies.length > 0 && (
                                                            <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-status-void-fg">
                                                                <AlertTriangle className="h-3 w-3 shrink-0" />
                                                                Alergias: {item.patient_allergies.join(', ')}
                                                            </p>
                                                        )}
                                                    </div>
                                                    <span
                                                        className={cn(
                                                            'shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold tabular-nums',
                                                            isUrgent
                                                                ? 'border-status-void-border bg-card text-status-void-fg'
                                                                : isWarning
                                                                  ? 'border-status-pending-border bg-card text-status-pending-fg'
                                                                  : 'border-border bg-card text-foreground',
                                                        )}
                                                    >
                                                        {mins} min
                                                    </span>
                                                </div>
                                                <div className="mt-2.5 flex justify-end gap-2">
                                                    {user.can_access_clinical && item.consultation_url ? (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            loading={busyId === item.id}
                                                            onClick={() =>
                                                                handleStatusAction(
                                                                    item.id,
                                                                    'in_consultation',
                                                                    item.consultation_url,
                                                                )
                                                            }
                                                        >
                                                            <Stethoscope className="h-3.5 w-3.5" />
                                                            Iniciar consulta
                                                        </Button>
                                                    ) : (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="secondary"
                                                            loading={busyId === item.id}
                                                            onClick={() =>
                                                                handleStatusAction(item.id, 'in_consultation')
                                                            }
                                                        >
                                                            <Play className="h-3.5 w-3.5" />
                                                            Pasar a consulta
                                                        </Button>
                                                    )}
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </CardContent>
                    </Card>

                    {/* Today's Appointments Queue */}
                    <Card className="lg:col-span-7">
                        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
                            <div>
                                <CardTitle className="text-base">Agenda de hoy</CardTitle>
                                <CardDescription>
                                    Próximas citas programadas con acciones rápidas
                                </CardDescription>
                            </div>
                            <Button asChild size="sm" variant="ghost">
                                <Link href="/agenda?view=day">
                                    Ver completa
                                    <ArrowRight className="h-3.5 w-3.5" />
                                </Link>
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {upcomingToday.length === 0 ? (
                                <div className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-8 text-center">
                                    <CalendarDays className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
                                    <p className="text-sm font-medium text-foreground">
                                        Sin citas activas para hoy
                                    </p>
                                    <Button asChild size="sm" variant="outline" className="mt-3">
                                        <Link href="/agenda">Agendar una cita</Link>
                                    </Button>
                                </div>
                            ) : (
                                <div className="divide-y divide-border">
                                    {upcomingToday.map((appt) => (
                                        <div
                                            key={appt.id}
                                            className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                                        >
                                            <div className="flex min-w-0 items-center gap-3">
                                                <span className="w-12 shrink-0 font-mono text-xs font-semibold tabular-nums text-primary">
                                                    {formatTime(appt.scheduled_at)}
                                                </span>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-1.5">
                                                        <Link
                                                            href={`/patients/${appt.patient_id}`}
                                                            className="truncate text-sm font-medium text-foreground hover:text-primary hover:underline"
                                                        >
                                                            {appt.patient_name}
                                                        </Link>
                                                        {appt.patient_allergies.length > 0 && (
                                                            <AlertTriangle
                                                                className="h-3.5 w-3.5 shrink-0 text-destructive"
                                                                aria-label={`Alergias: ${appt.patient_allergies.join(', ')}`}
                                                            />
                                                        )}
                                                    </div>
                                                    <p className="truncate text-xs text-muted-foreground">
                                                        {appt.service_name || appt.reason || 'Consulta médica'} · {appt.doctor_name}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex shrink-0 items-center gap-2">
                                                <Badge variant="outline" className="text-[11px]">
                                                    {appt.status_label}
                                                </Badge>
                                                {(appt.status === 'scheduled' || appt.status === 'confirmed') && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        loading={busyId === appt.id}
                                                        onClick={() => handleStatusAction(appt.id, 'waiting_room')}
                                                    >
                                                        Llegó
                                                    </Button>
                                                )}
                                                {user.can_access_clinical &&
                                                    appt.consultation_url &&
                                                    (appt.status === 'waiting_room' ||
                                                        appt.status === 'in_consultation') && (
                                                        <Button asChild size="sm">
                                                            <Link href={appt.consultation_url}>Consulta</Link>
                                                        </Button>
                                                    )}
                                                {!user.can_access_clinical && appt.status === 'completed' && (
                                                    <Button asChild size="sm" variant="secondary">
                                                        <Link href={`/billing?appointment_id=${appt.id}`}>Cobrar</Link>
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* Clinical summary for Doctors (clickable links) */}
                {user.can_access_clinical && clinicalStats && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Resumen clínico</CardTitle>
                            <CardDescription>
                                Consultas registradas, documentos emitidos y plantillas médicas activas.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="grid gap-4 sm:grid-cols-3">
                                <Link
                                    href="/patients"
                                    className="rounded-lg border border-border bg-background p-4 transition-colors hover:border-primary/40"
                                >
                                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                        <ClipboardList className="h-4 w-4 text-primary" />
                                        Consultas / Notas
                                    </div>
                                    <p className="mt-2 text-2xl font-semibold tabular-nums">
                                        {clinicalStats.clinical_records}
                                    </p>
                                </Link>
                                <Link
                                    href="/patients"
                                    className="rounded-lg border border-border bg-background p-4 transition-colors hover:border-primary/40"
                                >
                                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                        <FileText className="h-4 w-4 text-primary" />
                                        Documentos / Informes emitidos
                                    </div>
                                    <p className="mt-2 text-2xl font-semibold tabular-nums">
                                        {clinicalStats.medical_reports}
                                    </p>
                                </Link>
                                <Link
                                    href="/templates"
                                    className="rounded-lg border border-border bg-background p-4 transition-colors hover:border-primary/40"
                                >
                                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                        <FileText className="h-4 w-4 text-primary" />
                                        Plantillas activas
                                    </div>
                                    <p className="mt-2 text-2xl font-semibold tabular-nums">
                                        {clinicalStats.active_templates}
                                    </p>
                                </Link>
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}
