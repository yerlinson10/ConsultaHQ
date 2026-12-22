import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    Ban,
    ChevronLeft,
    ChevronRight,
    Clock,
    Download,
    Edit3,
    FileSpreadsheet,
    FileText,
    Filter,
    Plus,
    Printer,
    Receipt,
    Search,
    ShieldCheck,
    Tag,
    Trash2,
    TrendingUp,
    Wallet,
    X,
} from 'lucide-react';
import { InsurerFormDialog } from '@/components/billing/InsurerFormDialog';
import { PaymentFormDialog } from '@/components/billing/PaymentFormDialog';
import { ServiceFormDialog } from '@/components/billing/ServiceFormDialog';
import { VoidPaymentDialog } from '@/components/billing/VoidPaymentDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AppLayout } from '@/layouts/AppLayout';
import { formatMoney } from '@/lib/currency';
import { cn } from '@/lib/utils';
import type {
    ArsClaimItem,
    ArsClaimStatusValue,
    BillingPatientOption,
    BillingSummary,
    CurrencyOption,
    CurrencyTotalItem,
    InsurerItem,
    MedicalServiceItem,
    PaymentMethodOption,
    PaymentRecordItem,
    PendingChargeItem,
    RevenueTrendDay,
} from '@/types';

interface PaymentsMeta {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    prev_page_url: string | null;
    next_page_url: string | null;
}

interface BillingProps {
    summary: BillingSummary;
    payments: PaymentRecordItem[];
    paymentsMeta?: PaymentsMeta;
    pendingCharges: PendingChargeItem[];
    arsClaims?: ArsClaimItem[];
    services: MedicalServiceItem[];
    insurers: InsurerItem[];
    patients: BillingPatientOption[];
    paymentMethods: PaymentMethodOption[];
    currencies: CurrencyOption[];
    filters: {
        search: string;
        method: string;
        status: string;
        currency?: string;
        date_from: string;
        date_to: string;
        tab: string;
    };
    preselectedCharge: PendingChargeItem | null;
    canManageServices: boolean;
    canVoid: boolean;
}

const ARS_STATUS_OPTIONS: Array<{ value: ArsClaimStatusValue; label: string }> = [
    { value: 'pending', label: 'Pendiente' },
    { value: 'submitted', label: 'Sometida a ARS' },
    { value: 'paid', label: 'Pagada por ARS' },
    { value: 'rejected', label: 'Rechazada' },
];

function formatDateTime(iso: string | null): string {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('es-DO', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function ChargeStatusPill({ status }: { status: PendingChargeItem['payment_status'] }) {
    if (status === 'partial') {
        return (
            <span
                className="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                style={{
                    backgroundColor: 'var(--status-partial-bg)',
                    color: 'var(--status-partial-fg)',
                    borderColor: 'var(--status-partial-border)',
                }}
            >
                Abono parcial
            </span>
        );
    }

    if (status === 'pending') {
        return (
            <span
                className="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                style={{
                    backgroundColor: 'var(--status-pending-bg)',
                    color: 'var(--status-pending-fg)',
                    borderColor: 'var(--status-pending-border)',
                }}
            >
                Pendiente
            </span>
        );
    }

    return (
        <Badge variant="outline" className="text-[11px]">
            Sin monto
        </Badge>
    );
}

function MultiCurrencyLines({
    items,
    fallbackCents,
    fallbackCurrency,
}: {
    items?: CurrencyTotalItem[];
    fallbackCents: number;
    fallbackCurrency: string;
}) {
    const nonZero = (items ?? []).filter((item) => item.total_cents > 0 || item.count > 0);
    if (nonZero.length === 0) {
        return (
            <div className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
                {formatMoney(fallbackCents, fallbackCurrency)}
            </div>
        );
    }

    const [primary, ...secondary] = nonZero;

    return (
        <div className="space-y-0.5">
            <div className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
                {formatMoney(primary.total_cents, primary.currency)}
            </div>
            {secondary.map((extra) => (
                <div
                    key={extra.currency}
                    className="text-sm font-medium tabular-nums text-muted-foreground"
                >
                    + {formatMoney(extra.total_cents, extra.currency)}
                </div>
            ))}
        </div>
    );
}

function RevenueTrendChart({
    days,
    currency,
}: {
    days: RevenueTrendDay[];
    currency: string;
}) {
    const maxCents = useMemo(
        () => Math.max(1, ...days.map((d) => d.total_cents)),
        [days],
    );
    const totalWindowCents = useMemo(
        () => days.reduce((sum, d) => sum + d.total_cents, 0),
        [days],
    );

    if (days.length === 0) return null;

    return (
        <Card>
            <CardHeader className="flex flex-col gap-1 pb-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <CardTitle className="text-sm font-semibold">
                        Ingresos últimos {days.length} días ({currency})
                    </CardTitle>
                    <CardDescription className="text-xs">
                        Evolución diaria de cobros vigentes en moneda principal.
                    </CardDescription>
                </div>
                <span className="text-sm font-semibold tabular-nums text-foreground">
                    Total ventana: {formatMoney(totalWindowCents, currency)}
                </span>
            </CardHeader>
            <CardContent>
                <div className="w-full overflow-x-auto">
                    <svg
                        viewBox={`0 0 ${days.length * 42} 116`}
                        className="h-32 w-full min-w-[460px]"
                        role="img"
                        aria-label={`Gráfico de barras de ingresos diarios de los últimos ${days.length} días en ${currency}`}
                    >
                        {days.map((day, idx) => {
                            const barHeight = Math.max(
                                day.total_cents > 0 ? 6 : 2,
                                Math.round((day.total_cents / maxCents) * 76),
                            );
                            const x = idx * 42 + 8;
                            const y = 88 - barHeight;
                            const isLatest = idx === days.length - 1;

                            return (
                                <g key={day.date}>
                                    <title>
                                        {`${day.label} (${day.date}): ${formatMoney(day.total_cents, currency)} · ${day.count} cobro(s)`}
                                    </title>
                                    <rect
                                        x={x}
                                        y={y}
                                        width={26}
                                        height={barHeight}
                                        rx={4}
                                        className={
                                            day.total_cents === 0
                                                ? 'fill-muted'
                                                : isLatest
                                                  ? 'fill-primary'
                                                  : 'fill-primary/65 hover:fill-primary transition-colors'
                                        }
                                    />
                                    <text
                                        x={x + 13}
                                        y={104}
                                        textAnchor="middle"
                                        className="fill-muted-foreground text-[9px] tabular-nums"
                                    >
                                        {day.label}
                                    </text>
                                </g>
                            );
                        })}
                    </svg>
                </div>
            </CardContent>
        </Card>
    );
}

export default function Billing({
    summary,
    payments,
    paymentsMeta,
    pendingCharges,
    arsClaims = [],
    services,
    insurers,
    patients,
    paymentMethods,
    currencies,
    filters,
    preselectedCharge,
    canManageServices,
    canVoid,
}: BillingProps) {
    const [activeTab, setActiveTab] = useState(filters.tab || 'payments');
    const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
    const [selectedCharge, setSelectedCharge] = useState<PendingChargeItem | null>(null);

    const [serviceDialogOpen, setServiceDialogOpen] = useState(false);
    const [editingService, setEditingService] = useState<MedicalServiceItem | null>(null);
    const [deleteServiceTarget, setDeleteServiceTarget] = useState<MedicalServiceItem | null>(null);

    const [insurerDialogOpen, setInsurerDialogOpen] = useState(false);
    const [editingInsurer, setEditingInsurer] = useState<InsurerItem | null>(null);
    const [deleteInsurerTarget, setDeleteInsurerTarget] = useState<InsurerItem | null>(null);

    const [voidTarget, setVoidTarget] = useState<PaymentRecordItem | null>(null);
    const [voidDialogOpen, setVoidDialogOpen] = useState(false);

    const [searchInput, setSearchInput] = useState(filters.search);
    const [methodFilter, setMethodFilter] = useState(filters.method || 'all');
    const [statusFilter, setStatusFilter] = useState(filters.status || 'all');
    const [currencyFilter, setCurrencyFilter] = useState(filters.currency || 'all');
    const [dateFrom, setDateFrom] = useState(filters.date_from);
    const [dateTo, setDateTo] = useState(filters.date_to);

    useEffect(() => {
        if (filters.tab) {
            setActiveTab(filters.tab);
        }
    }, [filters.tab]);

    // Auto-open payment dialog when navigated from Agenda or Consultation Workspace
    useEffect(() => {
        if (preselectedCharge) {
            setSelectedCharge(preselectedCharge);
            setPaymentDialogOpen(true);
        }
    }, [preselectedCharge]);

    const buildQuery = (overrides?: Partial<{
        search: string;
        method: string;
        status: string;
        currency: string;
        date_from: string;
        date_to: string;
        tab: string;
    }>) => {
        const next = {
            search: overrides?.search ?? searchInput,
            method: overrides?.method ?? methodFilter,
            status: overrides?.status ?? statusFilter,
            currency: overrides?.currency ?? currencyFilter,
            date_from: overrides?.date_from ?? dateFrom,
            date_to: overrides?.date_to ?? dateTo,
            tab: overrides?.tab ?? activeTab,
        };

        const query: Record<string, string> = {};
        if (next.search.trim()) query.search = next.search.trim();
        if (next.method && next.method !== 'all') query.method = next.method;
        if (next.status && next.status !== 'all') query.status = next.status;
        if (next.currency && next.currency !== 'all') query.currency = next.currency;
        if (next.date_from) query.date_from = next.date_from;
        if (next.date_to) query.date_to = next.date_to;
        if (next.tab && next.tab !== 'payments') query.tab = next.tab;
        return query;
    };

    const applyFilters = (overrides?: Partial<{
        search: string;
        method: string;
        status: string;
        currency: string;
        date_from: string;
        date_to: string;
        tab: string;
    }>) => {
        router.get('/billing', buildQuery(overrides), {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleTabChange = (nextTab: string) => {
        setActiveTab(nextTab);
        const query = buildQuery({ tab: nextTab });
        const qs = new URLSearchParams(query).toString();
        window.history.replaceState({}, '', qs ? `/billing?${qs}` : '/billing');
    };

    const handleFilterSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        applyFilters();
    };

    const hasActiveFilters = Boolean(
        filters.search ||
            (filters.method && filters.method !== 'all') ||
            (filters.status && filters.status !== 'all') ||
            (filters.currency && filters.currency !== 'all') ||
            filters.date_from ||
            filters.date_to,
    );

    const clearFilters = () => {
        setSearchInput('');
        setMethodFilter('all');
        setStatusFilter('all');
        setCurrencyFilter('all');
        setDateFrom('');
        setDateTo('');
        router.get('/billing', activeTab !== 'payments' ? { tab: activeTab } : {}, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const exportCsvUrl = useMemo(() => {
        const params = new URLSearchParams();
        if (searchInput.trim()) params.set('search', searchInput.trim());
        if (methodFilter !== 'all') params.set('method', methodFilter);
        if (statusFilter !== 'all') params.set('status', statusFilter);
        if (currencyFilter !== 'all') params.set('currency', currencyFilter);
        if (dateFrom) params.set('date_from', dateFrom);
        if (dateTo) params.set('date_to', dateTo);
        const qs = params.toString();
        return qs ? `/billing/export/csv?${qs}` : '/billing/export/csv';
    }, [searchInput, methodFilter, statusFilter, currencyFilter, dateFrom, dateTo]);

    const cashCloseoutUrl = useMemo(() => {
        const params = new URLSearchParams();
        if (dateFrom) params.set('date_from', dateFrom);
        if (dateTo) params.set('date_to', dateTo);
        const qs = params.toString();
        return qs ? `/billing/cash-closeout/pdf?${qs}` : '/billing/cash-closeout/pdf';
    }, [dateFrom, dateTo]);

    const openNewPayment = (charge: PendingChargeItem | null = null) => {
        setSelectedCharge(charge);
        setPaymentDialogOpen(true);
    };

    const openNewService = () => {
        setEditingService(null);
        setServiceDialogOpen(true);
    };

    const openEditService = (service: MedicalServiceItem) => {
        setEditingService(service);
        setServiceDialogOpen(true);
    };

    const confirmDeleteService = () => {
        if (!deleteServiceTarget) return;
        router.delete(`/billing/services/${deleteServiceTarget.id}`, {
            preserveScroll: true,
            onFinish: () => setDeleteServiceTarget(null),
        });
    };

    const openNewInsurer = () => {
        setEditingInsurer(null);
        setInsurerDialogOpen(true);
    };

    const openEditInsurer = (insurer: InsurerItem) => {
        setEditingInsurer(insurer);
        setInsurerDialogOpen(true);
    };

    const confirmDeleteInsurer = () => {
        if (!deleteInsurerTarget) return;
        router.delete(`/billing/insurers/${deleteInsurerTarget.id}`, {
            preserveScroll: true,
            onFinish: () => setDeleteInsurerTarget(null),
        });
    };

    const handleArsStatusChange = (claimId: number, status: ArsClaimStatusValue) => {
        router.patch(
            `/billing/payments/${claimId}/ars-claim`,
            { ars_claim_status: status },
            { preserveScroll: true },
        );
    };

    const activeBreakdown = summary.breakdown_by_method.filter((b) => b.count > 0);
    const currency = summary.default_currency || 'DOP';
    const pendingArsCount = arsClaims.filter(
        (c) => c.ars_claim_status === 'pending' || c.ars_claim_status === 'submitted',
    ).length;

    return (
        <AppLayout
            title="Caja y cobros"
            subtitle="Tarifario de consultas, cobros, reclamaciones ARS, cierre de caja y control diario"
            actions={
                <div className="flex flex-wrap items-center gap-2">
                    <Button asChild type="button" size="sm" variant="outline">
                        <a href={cashCloseoutUrl} target="_blank" rel="noopener noreferrer">
                            <FileText className="h-4 w-4" />
                            <span className="hidden md:inline">Cierre de caja PDF</span>
                        </a>
                    </Button>
                    {canManageServices && (
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={openNewService}
                        >
                            <Tag className="h-4 w-4" />
                            <span className="hidden sm:inline">Nueva tarifa</span>
                        </Button>
                    )}
                    <Button
                        type="button"
                        size="sm"
                        onClick={() => openNewPayment(null)}
                    >
                        <Plus className="h-4 w-4" />
                        <span>Registrar cobro</span>
                    </Button>
                </div>
            }
        >
            <Head title="Caja y cobros" />

            <div className="space-y-6">
                {/* KPI Strip */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardDescription>Cobrado hoy</CardDescription>
                            <Wallet className="h-4 w-4 text-primary" />
                        </CardHeader>
                        <CardContent>
                            <MultiCurrencyLines
                                items={summary.today_by_currency}
                                fallbackCents={summary.today_total_cents}
                                fallbackCurrency={currency}
                            />
                            <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                                {summary.today_count}{' '}
                                {summary.today_count === 1 ? 'cobro registrado' : 'cobros registrados'}
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardDescription>Por cobrar</CardDescription>
                            <Clock className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <MultiCurrencyLines
                                items={summary.pending_by_currency}
                                fallbackCents={summary.pending_total_cents}
                                fallbackCurrency={currency}
                            />
                            <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                                {summary.pending_count}{' '}
                                {summary.pending_count === 1 ? 'consulta pendiente' : 'consultas pendientes'}
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardDescription>
                                {hasActiveFilters ? 'Total filtrado' : 'Total registrado'}
                            </CardDescription>
                            <TrendingUp className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <MultiCurrencyLines
                                items={summary.period_by_currency}
                                fallbackCents={summary.period_total_cents}
                                fallbackCurrency={currency}
                            />
                            <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                                {summary.period_count} vigentes
                                {summary.period_void_count > 0
                                    ? ` · ${summary.period_void_count} anulados`
                                    : ''}
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardDescription>Por método de pago</CardDescription>
                            <Receipt className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            {activeBreakdown.length === 0 ? (
                                <p className="text-sm text-muted-foreground">Sin movimientos vigentes</p>
                            ) : (
                                <div className="space-y-1">
                                    {activeBreakdown.map((item) => (
                                        <div
                                            key={`${item.method}-${item.currency ?? currency}`}
                                            className="flex items-center justify-between gap-2 text-xs"
                                        >
                                            <span className="truncate text-muted-foreground">
                                                {item.label} ({item.count})
                                            </span>
                                            <span className="font-semibold tabular-nums text-foreground">
                                                {formatMoney(item.total_cents, item.currency || currency)}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* 14-day Revenue Trend */}
                {summary.revenue_trend && summary.revenue_trend.days.length > 0 && (
                    <RevenueTrendChart
                        days={summary.revenue_trend.days}
                        currency={summary.revenue_trend.currency}
                    />
                )}

                {/* Main Workbench Tabs */}
                <Tabs
                    value={activeTab}
                    onValueChange={handleTabChange}
                    className="space-y-4"
                >
                    <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
                        <TabsTrigger value="payments" className="gap-2">
                            <Receipt className="h-4 w-4" />
                            Movimientos
                        </TabsTrigger>
                        <TabsTrigger value="pending" className="gap-2">
                            <Clock className="h-4 w-4" />
                            Por cobrar
                            {pendingCharges.length > 0 && (
                                <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary">
                                    {pendingCharges.length}
                                </span>
                            )}
                        </TabsTrigger>
                        <TabsTrigger value="ars" className="gap-2">
                            <ShieldCheck className="h-4 w-4" />
                            Reclamaciones ARS
                            {pendingArsCount > 0 && (
                                <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary">
                                    {pendingArsCount}
                                </span>
                            )}
                        </TabsTrigger>
                        <TabsTrigger value="services" className="gap-2">
                            <Tag className="h-4 w-4" />
                            Tarifario ({services.length})
                        </TabsTrigger>
                        <TabsTrigger value="insurers" className="gap-2">
                            <ShieldCheck className="h-4 w-4" />
                            Aseguradoras ({insurers.length})
                        </TabsTrigger>
                    </TabsList>

                    {/* TAB 1: Payment History */}
                    <TabsContent value="payments" className="space-y-4">
                        <Card>
                            <CardHeader className="pb-4">
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                    <div>
                                        <CardTitle>Movimientos de caja</CardTitle>
                                        <CardDescription>
                                            Historial de cobros emitidos, recibos y estado de cada pago.
                                        </CardDescription>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Button asChild size="sm" variant="outline">
                                            <a href={exportCsvUrl}>
                                                <FileSpreadsheet className="h-4 w-4" />
                                                Exportar CSV
                                            </a>
                                        </Button>
                                        {hasActiveFilters && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="ghost"
                                                onClick={clearFilters}
                                                className="text-xs text-muted-foreground"
                                            >
                                                <X className="h-3.5 w-3.5" />
                                                Limpiar filtros
                                            </Button>
                                        )}
                                    </div>
                                </div>

                                {/* Filter Bar */}
                                <form
                                    onSubmit={handleFilterSubmit}
                                    className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-7"
                                >
                                    <div className="space-y-1 sm:col-span-2">
                                        <Label htmlFor="billing_search" className="text-[11px] text-muted-foreground">
                                            Búsqueda
                                        </Label>
                                        <div className="relative">
                                            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                            <Input
                                                id="billing_search"
                                                value={searchInput}
                                                onChange={(e) => setSearchInput(e.target.value)}
                                                placeholder="Paciente, cédula, recibo o NCF..."
                                                className="pl-9"
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-1">
                                        <Label htmlFor="billing_date_from" className="text-[11px] text-muted-foreground">
                                            Desde
                                        </Label>
                                        <Input
                                            id="billing_date_from"
                                            type="date"
                                            value={dateFrom}
                                            onChange={(e) => {
                                                setDateFrom(e.target.value);
                                                applyFilters({ date_from: e.target.value });
                                            }}
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <Label htmlFor="billing_date_to" className="text-[11px] text-muted-foreground">
                                            Hasta
                                        </Label>
                                        <Input
                                            id="billing_date_to"
                                            type="date"
                                            value={dateTo}
                                            onChange={(e) => {
                                                setDateTo(e.target.value);
                                                applyFilters({ date_to: e.target.value });
                                            }}
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <Label htmlFor="billing_method" className="text-[11px] text-muted-foreground">
                                            Método
                                        </Label>
                                        <Select
                                            value={methodFilter}
                                            onValueChange={(value) => {
                                                setMethodFilter(value);
                                                applyFilters({ method: value });
                                            }}
                                        >
                                            <SelectTrigger id="billing_method">
                                                <SelectValue placeholder="Método" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">Todos</SelectItem>
                                                {paymentMethods.map((pm) => (
                                                    <SelectItem key={pm.value} value={pm.value}>
                                                        {pm.label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-1">
                                        <Label htmlFor="billing_currency" className="text-[11px] text-muted-foreground">
                                            Moneda
                                        </Label>
                                        <Select
                                            value={currencyFilter}
                                            onValueChange={(value) => {
                                                setCurrencyFilter(value);
                                                applyFilters({ currency: value });
                                            }}
                                        >
                                            <SelectTrigger id="billing_currency">
                                                <SelectValue placeholder="Moneda" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">Todas</SelectItem>
                                                {currencies.map((c) => (
                                                    <SelectItem key={c.value} value={c.value}>
                                                        {c.value} ({c.symbol})
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-1">
                                        <Label htmlFor="billing_status" className="text-[11px] text-muted-foreground">
                                            Estado
                                        </Label>
                                        <div className="flex gap-1.5">
                                            <Select
                                                value={statusFilter}
                                                onValueChange={(value) => {
                                                    setStatusFilter(value);
                                                    applyFilters({ status: value });
                                                }}
                                            >
                                                <SelectTrigger id="billing_status" className="flex-1">
                                                    <SelectValue placeholder="Estado" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="all">Todos</SelectItem>
                                                    <SelectItem value="paid">Pagados</SelectItem>
                                                    <SelectItem value="void">Anulados</SelectItem>
                                                </SelectContent>
                                            </Select>
                                            <Button
                                                type="submit"
                                                size="icon"
                                                variant="outline"
                                                aria-label="Aplicar filtros"
                                            >
                                                <Filter className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                </form>
                            </CardHeader>

                            <CardContent>
                                {payments.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-12 text-center">
                                        <Wallet className="h-8 w-8 text-muted-foreground" />
                                        <p className="mt-3 text-sm font-medium text-foreground">
                                            {hasActiveFilters
                                                ? 'No hay cobros que coincidan con los filtros'
                                                : 'Todavía no hay cobros registrados'}
                                        </p>
                                        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                                            {hasActiveFilters
                                                ? 'Prueba ajustando el rango de fechas o los criterios de búsqueda.'
                                                : 'Registra el primer pago de consulta o cobra una cita pendiente desde la pestaña «Por cobrar».'}
                                        </p>
                                        {!hasActiveFilters && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                className="mt-4"
                                                onClick={() => openNewPayment(null)}
                                            >
                                                <Plus className="h-4 w-4" />
                                                Registrar cobro
                                            </Button>
                                        )}
                                    </div>
                                ) : (
                                    <>
                                        {/* Desktop Table */}
                                        <div className="hidden overflow-x-auto md:block">
                                            <table className="w-full text-left text-sm">
                                                <thead className="border-b border-border text-xs text-muted-foreground">
                                                    <tr>
                                                        <th className="py-2.5 pr-4 font-medium">Recibo</th>
                                                        <th className="py-2.5 pr-4 font-medium">Paciente</th>
                                                        <th className="py-2.5 pr-4 font-medium">Concepto</th>
                                                        <th className="py-2.5 pr-4 font-medium">Método</th>
                                                        <th className="py-2.5 pr-4 text-right font-medium">Monto</th>
                                                        <th className="py-2.5 pr-4 font-medium">Estado</th>
                                                        <th className="py-2.5 text-right font-medium">Acciones</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-border">
                                                    {payments.map((payment) => {
                                                        const isVoid = payment.status === 'void';
                                                        return (
                                                            <tr
                                                                key={payment.id}
                                                                className={cn(isVoid && 'opacity-70')}
                                                            >
                                                                <td className="py-3 pr-4 align-top">
                                                                    <p className="font-mono text-xs font-semibold tabular-nums text-foreground">
                                                                        {payment.receipt_number}
                                                                    </p>
                                                                    <p className="text-[11px] tabular-nums text-muted-foreground">
                                                                        {formatDateTime(payment.paid_at)}
                                                                    </p>
                                                                    {payment.ncf_number && (
                                                                        <p className="font-mono text-[10px] text-muted-foreground">
                                                                            NCF: {payment.ncf_number}
                                                                        </p>
                                                                    )}
                                                                </td>
                                                                <td className="py-3 pr-4 align-top">
                                                                    <Link
                                                                        href={`/patients/${payment.patient_id}`}
                                                                        className="font-medium text-foreground hover:text-primary hover:underline"
                                                                    >
                                                                        {payment.patient_name}
                                                                    </Link>
                                                                    <p className="text-[11px] text-muted-foreground">
                                                                        Cobró: {payment.recorded_by}
                                                                    </p>
                                                                </td>
                                                                <td className="py-3 pr-4 align-top">
                                                                    <p className="text-foreground">{payment.concept}</p>
                                                                    {payment.reference && (
                                                                        <p className="text-[11px] text-muted-foreground">
                                                                            Ref: {payment.reference}
                                                                        </p>
                                                                    )}
                                                                    {payment.authorization_number && (
                                                                        <p className="text-[11px] text-muted-foreground">
                                                                            Aut. ARS: {payment.authorization_number}
                                                                        </p>
                                                                    )}
                                                                    {isVoid && payment.void_reason && (
                                                                        <p className="mt-0.5 text-[11px] text-destructive">
                                                                            Anulado: {payment.void_reason}
                                                                        </p>
                                                                    )}
                                                                </td>
                                                                <td className="py-3 pr-4 align-top text-muted-foreground">
                                                                    {payment.method_label}
                                                                </td>
                                                                <td className="py-3 pr-4 text-right align-top">
                                                                    <p
                                                                        className={cn(
                                                                            'font-semibold tabular-nums',
                                                                            isVoid && 'text-muted-foreground line-through',
                                                                        )}
                                                                    >
                                                                        {formatMoney(payment.amount_cents, payment.currency)}
                                                                    </p>
                                                                    {(payment.discount_cents > 0 ||
                                                                        payment.insurance_coverage_cents > 0) && (
                                                                        <p className="text-[11px] tabular-nums text-muted-foreground">
                                                                            Base: {formatMoney(payment.subtotal_cents, payment.currency)}
                                                                        </p>
                                                                    )}
                                                                </td>
                                                                <td className="py-3 pr-4 align-top">
                                                                    <span
                                                                        className="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                                                                        style={{
                                                                            backgroundColor: isVoid
                                                                                ? 'var(--status-void-bg)'
                                                                                : 'var(--status-paid-bg)',
                                                                            color: isVoid
                                                                                ? 'var(--status-void-fg)'
                                                                                : 'var(--status-paid-fg)',
                                                                            borderColor: isVoid
                                                                                ? 'var(--status-void-border)'
                                                                                : 'var(--status-paid-border)',
                                                                        }}
                                                                    >
                                                                        {payment.status_label}
                                                                    </span>
                                                                </td>
                                                                <td className="py-3 text-right align-top">
                                                                    <div className="inline-flex items-center justify-end gap-1">
                                                                        <Button
                                                                            asChild
                                                                            size="icon"
                                                                            variant="ghost"
                                                                            className="h-8 w-8"
                                                                            title="Ver / imprimir recibo"
                                                                        >
                                                                            <a
                                                                                href={payment.receipt_url}
                                                                                target="_blank"
                                                                                rel="noopener noreferrer"
                                                                                aria-label={`Ver recibo ${payment.receipt_number}`}
                                                                            >
                                                                                <Printer className="h-4 w-4" />
                                                                            </a>
                                                                        </Button>
                                                                        <Button
                                                                            asChild
                                                                            size="icon"
                                                                            variant="ghost"
                                                                            className="h-8 w-8"
                                                                            title="Descargar PDF"
                                                                        >
                                                                            <a
                                                                                href={payment.receipt_pdf_url}
                                                                                target="_blank"
                                                                                rel="noopener noreferrer"
                                                                                aria-label={`Descargar PDF ${payment.receipt_number}`}
                                                                            >
                                                                                <Download className="h-4 w-4" />
                                                                            </a>
                                                                        </Button>
                                                                        {canVoid && !isVoid && (
                                                                            <Button
                                                                                type="button"
                                                                                size="icon"
                                                                                variant="ghost"
                                                                                className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                                                                title="Anular cobro"
                                                                                aria-label={`Anular cobro ${payment.receipt_number}`}
                                                                                onClick={() => {
                                                                                    setVoidTarget(payment);
                                                                                    setVoidDialogOpen(true);
                                                                                }}
                                                                            >
                                                                                <Ban className="h-4 w-4" />
                                                                            </Button>
                                                                        )}
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>

                                        {/* Mobile Stacked Cards (full parity with desktop) */}
                                        <div className="space-y-3 md:hidden">
                                            {payments.map((payment) => {
                                                const isVoid = payment.status === 'void';
                                                return (
                                                    <div
                                                        key={payment.id}
                                                        className={cn(
                                                            'space-y-2.5 rounded-xl border border-border bg-card p-3.5',
                                                            isVoid && 'opacity-75',
                                                        )}
                                                    >
                                                        <div className="flex items-start justify-between gap-2">
                                                            <div className="min-w-0">
                                                                <p className="font-mono text-xs font-semibold text-muted-foreground">
                                                                    {payment.receipt_number}
                                                                    {payment.ncf_number ? ` · ${payment.ncf_number}` : ''}
                                                                </p>
                                                                <Link
                                                                    href={`/patients/${payment.patient_id}`}
                                                                    className="block truncate text-sm font-semibold text-foreground hover:text-primary hover:underline"
                                                                >
                                                                    {payment.patient_name}
                                                                </Link>
                                                                <p className="truncate text-xs text-muted-foreground">
                                                                    {payment.concept}
                                                                </p>
                                                                {payment.reference && (
                                                                    <p className="text-[11px] text-muted-foreground">
                                                                        Ref: {payment.reference}
                                                                    </p>
                                                                )}
                                                                <p className="text-[11px] text-muted-foreground">
                                                                    Cobró: {payment.recorded_by}
                                                                </p>
                                                                {isVoid && payment.void_reason && (
                                                                    <p className="mt-0.5 text-[11px] text-destructive">
                                                                        Anulado: {payment.void_reason}
                                                                    </p>
                                                                )}
                                                            </div>
                                                            <div className="shrink-0 text-right">
                                                                <p
                                                                    className={cn(
                                                                        'text-sm font-semibold tabular-nums',
                                                                        isVoid && 'text-muted-foreground line-through',
                                                                    )}
                                                                >
                                                                    {formatMoney(payment.amount_cents, payment.currency)}
                                                                </p>
                                                                <span
                                                                    className="mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                                                                    style={{
                                                                        backgroundColor: isVoid
                                                                            ? 'var(--status-void-bg)'
                                                                            : 'var(--status-paid-bg)',
                                                                        color: isVoid
                                                                            ? 'var(--status-void-fg)'
                                                                            : 'var(--status-paid-fg)',
                                                                        borderColor: isVoid
                                                                            ? 'var(--status-void-border)'
                                                                            : 'var(--status-paid-border)',
                                                                    }}
                                                                >
                                                                    {payment.status_label}
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-xs text-muted-foreground">
                                                            <span className="tabular-nums">
                                                                {payment.method_label} · {formatDateTime(payment.paid_at)}
                                                            </span>
                                                            <div className="flex items-center gap-1">
                                                                <Button
                                                                    asChild
                                                                    size="sm"
                                                                    variant="outline"
                                                                    className="h-8 px-2 text-xs"
                                                                >
                                                                    <a
                                                                        href={payment.receipt_url}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                    >
                                                                        <Printer className="h-3.5 w-3.5" />
                                                                        Recibo
                                                                    </a>
                                                                </Button>
                                                                <Button
                                                                    asChild
                                                                    size="sm"
                                                                    variant="outline"
                                                                    className="h-8 px-2 text-xs"
                                                                >
                                                                    <a
                                                                        href={payment.receipt_pdf_url}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                    >
                                                                        <Download className="h-3.5 w-3.5" />
                                                                        PDF
                                                                    </a>
                                                                </Button>
                                                                {canVoid && !isVoid && (
                                                                    <Button
                                                                        type="button"
                                                                        size="sm"
                                                                        variant="ghost"
                                                                        className="h-8 px-2 text-xs text-destructive"
                                                                        onClick={() => {
                                                                            setVoidTarget(payment);
                                                                            setVoidDialogOpen(true);
                                                                        }}
                                                                    >
                                                                        Anular
                                                                    </Button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>

                                        {/* Pagination Controls */}
                                        {paymentsMeta && paymentsMeta.last_page > 1 && (
                                            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
                                                <span className="tabular-nums">
                                                    Página {paymentsMeta.current_page} de {paymentsMeta.last_page} ·{' '}
                                                    {paymentsMeta.total} movimientos
                                                </span>
                                                <div className="flex items-center gap-2">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        disabled={!paymentsMeta.prev_page_url}
                                                        onClick={() =>
                                                            paymentsMeta.prev_page_url &&
                                                            router.get(paymentsMeta.prev_page_url, {}, { preserveScroll: true })
                                                        }
                                                    >
                                                        <ChevronLeft className="h-4 w-4" />
                                                        Anterior
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        disabled={!paymentsMeta.next_page_url}
                                                        onClick={() =>
                                                            paymentsMeta.next_page_url &&
                                                            router.get(paymentsMeta.next_page_url, {}, { preserveScroll: true })
                                                        }
                                                    >
                                                        Siguiente
                                                        <ChevronRight className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            </div>
                                        )}
                                    </>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* TAB 2: Pending Charges Queue */}
                    <TabsContent value="pending">
                        <Card>
                            <CardHeader>
                                <CardTitle>Consultas y citas por cobrar</CardTitle>
                                <CardDescription>
                                    Citas activas, en sala o finalizadas con saldo pendiente o sin monto asignado.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {pendingCharges.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-12 text-center">
                                        <Receipt className="h-8 w-8 text-muted-foreground" />
                                        <p className="mt-3 text-sm font-medium text-foreground">
                                            Todo al día — no hay cobros pendientes
                                        </p>
                                        <p className="mt-1 text-sm text-muted-foreground">
                                            Cuando se agenden citas con tarifa o finalicen consultas sin cobrar, aparecerán aquí.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="divide-y divide-border rounded-xl border border-border">
                                        {pendingCharges.map((charge) => (
                                            <div
                                                key={charge.key}
                                                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                                            >
                                                <div className="min-w-0 space-y-1">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <Link
                                                            href={`/patients/${charge.patient_id}`}
                                                            className="font-semibold text-foreground hover:text-primary hover:underline"
                                                        >
                                                            {charge.patient_name}
                                                        </Link>
                                                        <ChargeStatusPill status={charge.payment_status} />
                                                        <Badge variant="outline" className="text-[11px]">
                                                            {charge.appointment_status_label}
                                                        </Badge>
                                                        {charge.days_overdue && charge.days_overdue > 0 ? (
                                                            <span
                                                                className="rounded-full border px-2 py-0.5 text-[10px] font-semibold tabular-nums"
                                                                style={{
                                                                    backgroundColor: 'var(--status-void-bg)',
                                                                    color: 'var(--status-void-fg)',
                                                                    borderColor: 'var(--status-void-border)',
                                                                }}
                                                            >
                                                                Hace {charge.days_overdue}d
                                                            </span>
                                                        ) : null}
                                                    </div>
                                                    <p className="text-sm text-foreground">{charge.concept}</p>
                                                    <p className="text-xs tabular-nums text-muted-foreground">
                                                        {formatDateTime(charge.scheduled_at)} · {charge.doctor_name}
                                                        {charge.paid_cents > 0
                                                            ? ` · Abonado: ${formatMoney(charge.paid_cents, charge.currency)}`
                                                            : ''}
                                                    </p>
                                                </div>

                                                <div className="flex items-center justify-between gap-4 sm:justify-end">
                                                    <div className="text-left sm:text-right">
                                                        <p className="text-[11px] text-muted-foreground">
                                                            {charge.fee_cents !== null ? 'Saldo a cobrar' : 'Tarifa'}
                                                        </p>
                                                        <p className="text-base font-semibold tabular-nums text-foreground">
                                                            {charge.fee_cents !== null
                                                                ? formatMoney(charge.balance_cents, charge.currency)
                                                                : 'Definir al cobrar'}
                                                        </p>
                                                    </div>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        className="min-h-[40px]"
                                                        onClick={() => openNewPayment(charge)}
                                                    >
                                                        <Wallet className="h-4 w-4" />
                                                        Cobrar
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* TAB 3: Reclamaciones ARS */}
                    <TabsContent value="ars">
                        <Card>
                            <CardHeader>
                                <CardTitle>Reclamaciones a aseguradoras (ARS)</CardTitle>
                                <CardDescription>
                                    Seguimiento de coberturas de seguro registradas en pagos para someter y conciliar con cada ARS.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {arsClaims.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-12 text-center">
                                        <ShieldCheck className="h-8 w-8 text-muted-foreground" />
                                        <p className="mt-3 text-sm font-medium text-foreground">
                                            Sin reclamaciones ARS registradas
                                        </p>
                                        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                                            Los cobros con cobertura de aseguradora mayor a 0 aparecerán aquí automáticamente.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="divide-y divide-border rounded-xl border border-border">
                                        {arsClaims.map((claim) => (
                                            <div
                                                key={claim.id}
                                                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                                            >
                                                <div className="min-w-0 space-y-1">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="font-mono text-xs font-semibold text-muted-foreground">
                                                            {claim.receipt_number}
                                                        </span>
                                                        <Link
                                                            href={`/patients/${claim.patient_id}`}
                                                            className="font-semibold text-foreground hover:text-primary hover:underline"
                                                        >
                                                            {claim.patient_name}
                                                        </Link>
                                                        <Badge variant="outline" className="text-[11px]">
                                                            {claim.insurer_name}
                                                        </Badge>
                                                    </div>
                                                    <p className="text-sm text-foreground">{claim.concept}</p>
                                                    <p className="text-xs tabular-nums text-muted-foreground">
                                                        {formatDateTime(claim.paid_at)}
                                                        {claim.patient_insurance_number
                                                            ? ` · Afiliado: ${claim.patient_insurance_number}`
                                                            : ''}
                                                        {claim.authorization_number
                                                            ? ` · Aut.: ${claim.authorization_number}`
                                                            : ''}
                                                        {claim.ncf_number ? ` · NCF: ${claim.ncf_number}` : ''}
                                                    </p>
                                                </div>

                                                <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                                                    <div className="text-left sm:text-right">
                                                        <p className="text-[11px] text-muted-foreground">
                                                            Cobertura ARS
                                                        </p>
                                                        <p className="text-base font-semibold tabular-nums text-foreground">
                                                            {formatMoney(claim.insurance_coverage_cents, claim.currency)}
                                                        </p>
                                                    </div>
                                                    <Select
                                                        value={claim.ars_claim_status}
                                                        onValueChange={(val) =>
                                                            handleArsStatusChange(
                                                                claim.id,
                                                                val as ArsClaimStatusValue,
                                                            )
                                                        }
                                                    >
                                                        <SelectTrigger
                                                            aria-label={`Estado reclamación ${claim.receipt_number}`}
                                                            className="h-9 w-40 text-xs"
                                                        >
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {ARS_STATUS_OPTIONS.map((opt) => (
                                                                <SelectItem key={opt.value} value={opt.value}>
                                                                    {opt.label}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* TAB 4: Tarifario de Consultas */}
                    <TabsContent value="services">
                        <Card>
                            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <CardTitle>Tarifario de consultas y servicios</CardTitle>
                                    <CardDescription>
                                        Catálogo de precios base utilizados al agendar citas, atender consultas y cobrar en caja.
                                    </CardDescription>
                                </div>
                                {canManageServices && (
                                    <Button type="button" size="sm" onClick={openNewService}>
                                        <Plus className="h-4 w-4" />
                                        Agregar tarifa
                                    </Button>
                                )}
                            </CardHeader>
                            <CardContent>
                                {services.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-12 text-center">
                                        <Tag className="h-8 w-8 text-muted-foreground" />
                                        <p className="mt-3 text-sm font-medium text-foreground">
                                            Aún no hay tarifas configuradas
                                        </p>
                                        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                                            Crea tus tipos de consulta (ej. Primera consulta, Seguimiento, Control) para agilizar el agendamiento y cobro.
                                        </p>
                                        {canManageServices && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                className="mt-4"
                                                onClick={openNewService}
                                            >
                                                <Plus className="h-4 w-4" />
                                                Crear primera tarifa
                                            </Button>
                                        )}
                                    </div>
                                ) : (
                                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                        {services.map((service) => (
                                            <div
                                                key={service.id}
                                                className={cn(
                                                    'flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4',
                                                    service.is_active === false && 'opacity-65',
                                                )}
                                            >
                                                <div className="space-y-1.5">
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div className="min-w-0">
                                                            <p className="truncate font-semibold text-foreground">
                                                                {service.name}
                                                            </p>
                                                            <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                                                                {service.code && (
                                                                    <span className="font-mono">{service.code}</span>
                                                                )}
                                                                <span className="tabular-nums">
                                                                    {service.default_duration_minutes} min
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <Badge
                                                            variant={service.is_active !== false ? 'outline' : 'secondary'}
                                                            className="shrink-0 text-[11px]"
                                                        >
                                                            {service.is_active !== false ? 'Activo' : 'Inactivo'}
                                                        </Badge>
                                                    </div>
                                                    {service.description && (
                                                        <p className="text-xs text-muted-foreground">
                                                            {service.description}
                                                        </p>
                                                    )}
                                                    {service.insurer_coverages &&
                                                        Object.keys(service.insurer_coverages).length > 0 && (
                                                            <div className="flex flex-wrap gap-1 pt-1">
                                                                {Object.entries(service.insurer_coverages)
                                                                    .slice(0, 3)
                                                                    .map(([insId, cents]) => {
                                                                        const ins = insurers.find(
                                                                            (i) => String(i.id) === insId,
                                                                        );
                                                                        return (
                                                                            <span
                                                                                key={insId}
                                                                                className="inline-flex items-center gap-1 rounded-md bg-accent/70 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-accent-foreground"
                                                                            >
                                                                                <ShieldCheck className="h-2.5 w-2.5 text-primary" />
                                                                                {ins?.name ?? 'ARS'}:{' '}
                                                                                {formatMoney(cents, service.currency)}
                                                                            </span>
                                                                        );
                                                                    })}
                                                                {Object.keys(service.insurer_coverages).length > 3 && (
                                                                    <span className="text-[10px] text-muted-foreground">
                                                                        +{Object.keys(service.insurer_coverages).length - 3} más
                                                                    </span>
                                                                )}
                                                            </div>
                                                        )}
                                                </div>

                                                <div className="flex items-center justify-between border-t border-border pt-3">
                                                    <span className="text-lg font-semibold tabular-nums text-foreground">
                                                        {formatMoney(service.default_price_cents, service.currency)}
                                                    </span>
                                                    {canManageServices && (
                                                        <div className="flex items-center gap-1">
                                                            <Button
                                                                type="button"
                                                                size="icon"
                                                                variant="ghost"
                                                                className="h-8 w-8"
                                                                aria-label={`Editar ${service.name}`}
                                                                onClick={() => openEditService(service)}
                                                            >
                                                                <Edit3 className="h-4 w-4" />
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                size="icon"
                                                                variant="ghost"
                                                                className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                                                aria-label={`Eliminar ${service.name}`}
                                                                onClick={() => setDeleteServiceTarget(service)}
                                                            >
                                                                <Trash2 className="h-4 w-4" />
                                                            </Button>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* TAB 5: Aseguradoras (ARS) */}
                    <TabsContent value="insurers">
                        <Card>
                            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <CardTitle>Aseguradoras / ARS</CardTitle>
                                    <CardDescription>
                                        Gestiona las aseguradoras aceptadas en el consultorio para asignar coberturas por procedimiento.
                                    </CardDescription>
                                </div>
                                <Button type="button" size="sm" onClick={openNewInsurer}>
                                    <Plus className="h-4 w-4" />
                                    Nueva aseguradora
                                </Button>
                            </CardHeader>
                            <CardContent>
                                {insurers.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-12 text-center">
                                        <ShieldCheck className="h-8 w-8 text-muted-foreground" />
                                        <p className="mt-3 text-sm font-medium text-foreground">
                                            Aún no hay aseguradoras registradas
                                        </p>
                                        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                                            Crea tus aseguradoras (ej. ARS Humano, SeNaSa, Universal) para configurar cuánto cubren en cada consulta o procedimiento.
                                        </p>
                                        <Button
                                            type="button"
                                            size="sm"
                                            className="mt-4"
                                            onClick={openNewInsurer}
                                        >
                                            <Plus className="h-4 w-4" />
                                            Registrar primera aseguradora
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                        {insurers.map((insurer) => (
                                            <div
                                                key={insurer.id}
                                                className={cn(
                                                    'flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4',
                                                    insurer.is_active === false && 'opacity-65',
                                                )}
                                            >
                                                <div className="space-y-1">
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div className="min-w-0">
                                                            <p className="truncate font-semibold text-foreground">
                                                                {insurer.name}
                                                            </p>
                                                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                                                {insurer.code && (
                                                                    <span className="font-mono">{insurer.code}</span>
                                                                )}
                                                                {insurer.phone && (
                                                                    <span className="tabular-nums">{insurer.phone}</span>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <Badge
                                                            variant={insurer.is_active !== false ? 'outline' : 'secondary'}
                                                            className="shrink-0 text-[11px]"
                                                        >
                                                            {insurer.is_active !== false ? 'Activa' : 'Inactiva'}
                                                        </Badge>
                                                    </div>
                                                    {insurer.notes && (
                                                        <p className="text-xs text-muted-foreground">
                                                            {insurer.notes}
                                                        </p>
                                                    )}
                                                </div>

                                                <div className="flex items-center justify-between border-t border-border pt-3">
                                                    <span className="text-xs tabular-nums text-muted-foreground">
                                                        {insurer.coverages_count ?? 0}{' '}
                                                        {(insurer.coverages_count ?? 0) === 1
                                                            ? 'tarifa con cobertura'
                                                            : 'tarifas con cobertura'}
                                                    </span>
                                                    {canManageServices && (
                                                        <div className="flex items-center gap-1">
                                                            <Button
                                                                type="button"
                                                                size="icon"
                                                                variant="ghost"
                                                                className="h-8 w-8"
                                                                aria-label={`Editar ${insurer.name}`}
                                                                onClick={() => openEditInsurer(insurer)}
                                                            >
                                                                <Edit3 className="h-4 w-4" />
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                size="icon"
                                                                variant="ghost"
                                                                className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                                                aria-label={`Eliminar ${insurer.name}`}
                                                                onClick={() => setDeleteInsurerTarget(insurer)}
                                                            >
                                                                <Trash2 className="h-4 w-4" />
                                                            </Button>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            </div>

            <PaymentFormDialog
                open={paymentDialogOpen}
                onOpenChange={setPaymentDialogOpen}
                charge={selectedCharge}
                patients={patients}
                services={services}
                insurers={insurers}
                paymentMethods={paymentMethods}
                currencies={currencies}
                defaultCurrency={currency}
            />

            <ServiceFormDialog
                open={serviceDialogOpen}
                onOpenChange={setServiceDialogOpen}
                service={editingService}
                insurers={insurers}
                currencies={currencies}
                defaultCurrency={currency}
            />

            <InsurerFormDialog
                open={insurerDialogOpen}
                onOpenChange={setInsurerDialogOpen}
                insurer={editingInsurer}
            />

            <VoidPaymentDialog
                payment={voidTarget}
                open={voidDialogOpen}
                onOpenChange={setVoidDialogOpen}
            />

            <ConfirmDialog
                open={Boolean(deleteServiceTarget)}
                onOpenChange={(open) => !open && setDeleteServiceTarget(null)}
                title="Eliminar tarifa del tarifario"
                description={`¿Seguro que deseas eliminar «${deleteServiceTarget?.name ?? ''}» del tarifario? Los cobros históricos no se verán afectados.`}
                confirmLabel="Eliminar tarifa"
                destructive
                onConfirm={confirmDeleteService}
            />

            <ConfirmDialog
                open={Boolean(deleteInsurerTarget)}
                onOpenChange={(open) => !open && setDeleteInsurerTarget(null)}
                title="Eliminar aseguradora"
                description={`¿Seguro que deseas eliminar «${deleteInsurerTarget?.name ?? ''}»?`}
                confirmLabel="Eliminar aseguradora"
                destructive
                onConfirm={confirmDeleteInsurer}
            />
        </AppLayout>
    );
}
