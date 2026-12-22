import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeftRight,
    Banknote,
    CreditCard,
    Receipt,
    ShieldCheck,
    Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchableSelect, type SearchableOption } from '@/components/ui/searchable-select';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
    centsToInputValue,
    formatMoney,
    getCurrencySymbol,
    parseMoneyInputToCents,
} from '@/lib/currency';
import {
    getServiceCoverageCents,
    quickCreateInsurer,
    resolvePatientInsurerId,
} from '@/lib/insurers';
import { cn } from '@/lib/utils';
import type {
    BillingPatientOption,
    CurrencyOption,
    InsurerItem,
    MedicalServiceItem,
    PaymentMethodOption,
    PaymentMethodValue,
    PendingChargeItem,
} from '@/types';

interface PaymentFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    charge?: PendingChargeItem | null;
    patients: BillingPatientOption[];
    services: MedicalServiceItem[];
    insurers?: InsurerItem[];
    paymentMethods: PaymentMethodOption[];
    currencies: CurrencyOption[];
    defaultCurrency: string;
}

const METHOD_ICONS: Record<PaymentMethodValue, typeof Banknote> = {
    cash: Banknote,
    card: CreditCard,
    transfer: ArrowLeftRight,
    insurance: ShieldCheck,
    other: Wallet,
};

export function PaymentFormDialog({
    open,
    onOpenChange,
    charge,
    patients,
    services,
    insurers = [],
    paymentMethods,
    currencies,
    defaultCurrency,
}: PaymentFormDialogProps) {
    const activeServices = useMemo(() => services.filter((s) => s.is_active !== false), [services]);
    const [availableInsurers, setAvailableInsurers] = useState<InsurerItem[]>(insurers);
    const [availablePatients, setAvailablePatients] = useState<BillingPatientOption[]>(patients);

    useEffect(() => {
        setAvailableInsurers(insurers);
    }, [insurers]);

    useEffect(() => {
        setAvailablePatients(patients);
    }, [patients]);

    const [subtotalInput, setSubtotalInput] = useState('');
    const [discountInput, setDiscountInput] = useState('');
    const [insuranceInput, setInsuranceInput] = useState('');
    const [amountInput, setAmountInput] = useState('');
    const [amountEditedManually, setAmountEditedManually] = useState(false);
    const [receivedInput, setReceivedInput] = useState('');

    const { data, setData, post, transform, processing, errors, clearErrors } = useForm<{
        patient_id: string;
        appointment_id: number | null;
        consultation_id: number | null;
        medical_service_id: string;
        concept: string;
        amount_cents: number;
        currency: string;
        method: PaymentMethodValue;
        reference: string;
        insurer_id: string;
        insurance_provider: string;
        authorization_number: string;
        ncf_number: string;
        notes: string;
    }>({
        patient_id: '',
        appointment_id: null,
        consultation_id: null,
        medical_service_id: '',
        concept: '',
        amount_cents: 0,
        currency: defaultCurrency,
        method: 'cash',
        reference: '',
        insurer_id: '',
        insurance_provider: '',
        authorization_number: '',
        ncf_number: '',
        notes: '',
    });

    useEffect(() => {
        if (!open) return;
        clearErrors();
        setReceivedInput('');

        if (charge) {
            const sub = charge.fee_cents ?? 0;
            const disc = charge.discount_cents ?? 0;
            const resolvedInsurerId = resolvePatientInsurerId(
                insurers,
                charge.insurer_id,
                charge.patient_insurance,
            );
            const matchedSvc = activeServices.find((s) => s.id === charge.medical_service_id);
            const autoCov = getServiceCoverageCents(matchedSvc, resolvedInsurerId);
            const ins =
                charge.insurance_coverage_cents > 0 ? charge.insurance_coverage_cents : (autoCov ?? 0);
            const balance =
                charge.balance_cents > 0 ? charge.balance_cents : Math.max(0, sub - disc - ins);

            setSubtotalInput(sub > 0 ? centsToInputValue(sub) : '');
            setDiscountInput(disc > 0 ? centsToInputValue(disc) : '');
            setInsuranceInput(ins > 0 ? centsToInputValue(ins) : '');
            setAmountInput(balance > 0 ? centsToInputValue(balance) : '');
            setAmountEditedManually(charge.paid_cents > 0);

            setData({
                patient_id: String(charge.patient_id),
                appointment_id: charge.appointment_id,
                consultation_id: charge.consultation_id,
                medical_service_id: charge.medical_service_id ? String(charge.medical_service_id) : '',
                concept: charge.concept || 'Consulta médica',
                amount_cents: balance,
                currency: charge.currency || defaultCurrency,
                method: 'cash',
                reference: '',
                insurer_id: resolvedInsurerId,
                insurance_provider: charge.patient_insurance ?? '',
                authorization_number: '',
                ncf_number: '',
                notes: '',
            });
        } else {
            const singlePatient = patients.length === 1 ? patients[0] : null;
            const resolvedInsurerId = singlePatient
                ? resolvePatientInsurerId(
                      insurers,
                      singlePatient.insurer_id,
                      singlePatient.insurance_provider,
                  )
                : '';

            setSubtotalInput('');
            setDiscountInput('');
            setInsuranceInput('');
            setAmountInput('');
            setAmountEditedManually(false);

            setData({
                patient_id: singlePatient ? String(singlePatient.id) : '',
                appointment_id: null,
                consultation_id: null,
                medical_service_id: '',
                concept: '',
                amount_cents: 0,
                currency: defaultCurrency,
                method: 'cash',
                reference: '',
                insurer_id: resolvedInsurerId,
                insurance_provider: singlePatient?.insurance_provider ?? '',
                authorization_number: '',
                ncf_number: '',
                notes: '',
            });
        }
    }, [open, charge, defaultCurrency, patients]);

    const searchPatientsAsync = useCallback(
        async (query: string): Promise<SearchableOption[]> => {
            try {
                const res = await fetch(`/patients/search?q=${encodeURIComponent(query)}`, {
                    headers: { Accept: 'application/json' },
                });
                if (!res.ok) return [];
                const json = (await res.json()) as {
                    patients?: Array<{
                        id: number;
                        name: string;
                        document_id: string | null;
                        insurer_id?: number | null;
                        insurance_provider?: string | null;
                    }>;
                };
                const rows = json.patients ?? [];
                setAvailablePatients((prev) => {
                    const byId = new Map(prev.map((p) => [p.id, p]));
                    for (const row of rows) {
                        byId.set(row.id, {
                            id: row.id,
                            name: row.name,
                            document_id: row.document_id,
                            insurer_id: row.insurer_id ?? null,
                            insurance_provider: row.insurance_provider ?? null,
                        });
                    }
                    return Array.from(byId.values());
                });
                return rows.map((p) => ({
                    value: String(p.id),
                    label: p.name,
                    description: p.document_id || undefined,
                    meta: p.insurance_provider || undefined,
                    keywords: `${p.document_id ?? ''} ${p.insurance_provider ?? ''}`,
                }));
            } catch {
                return [];
            }
        },
        [],
    );

    const patientOptions = useMemo<SearchableOption[]>(
        () =>
            availablePatients.map((p) => ({
                value: String(p.id),
                label: p.name,
                description: p.document_id || undefined,
                meta: p.insurance_provider || undefined,
                keywords: `${p.document_id ?? ''} ${p.insurance_provider ?? ''}`,
            })),
        [availablePatients],
    );

    const subtotalCents = parseMoneyInputToCents(subtotalInput);
    const discountCents = parseMoneyInputToCents(discountInput);
    const insuranceCents = parseMoneyInputToCents(insuranceInput);
    const alreadyPaidCents = charge?.paid_cents ?? 0;
    const exceedsSubtotal = subtotalCents > 0 && discountCents + insuranceCents > subtotalCents;
    const netDueCents = Math.max(0, subtotalCents - discountCents - insuranceCents - alreadyPaidCents);
    const amountCents = parseMoneyInputToCents(amountInput);
    const receivedCents = parseMoneyInputToCents(receivedInput);
    const changeCents =
        data.method === 'cash' && receivedCents > amountCents ? receivedCents - amountCents : 0;
    const cashShortfall =
        data.method === 'cash' && receivedInput.trim() !== '' && receivedCents < amountCents;

    // Keep amount synced with netDue unless manually overridden
    useEffect(() => {
        if (!amountEditedManually && subtotalInput.trim() !== '') {
            setAmountInput(netDueCents > 0 ? centsToInputValue(netDueCents) : '');
        }
    }, [netDueCents, amountEditedManually, subtotalInput]);

    const selectedService = useMemo(
        () => activeServices.find((s) => String(s.id) === data.medical_service_id) ?? null,
        [activeServices, data.medical_service_id],
    );

    const serviceOptions = useMemo(
        () =>
            activeServices.map((svc) => {
                const cov = getServiceCoverageCents(svc, data.insurer_id);
                return {
                    value: String(svc.id),
                    label: svc.name,
                    description:
                        cov !== null
                            ? `Cubre ARS: ${formatMoney(cov, svc.currency)}`
                            : svc.code || undefined,
                    meta: formatMoney(svc.default_price_cents, svc.currency),
                    keywords: svc.code || '',
                };
            }),
        [activeServices, data.insurer_id],
    );

    const insurerOptions = useMemo(
        () =>
            availableInsurers
                .filter((ins) => ins.is_active !== false)
                .map((ins) => {
                    const cov = getServiceCoverageCents(selectedService, ins.id);
                    return {
                        value: String(ins.id),
                        label: ins.name,
                        description: ins.code || undefined,
                        meta:
                            cov !== null
                                ? `Cubre ${formatMoney(cov, selectedService?.currency || data.currency)}`
                                : undefined,
                        keywords: ins.code || '',
                    };
                }),
        [availableInsurers, selectedService, data.currency],
    );

    const handlePatientChange = (patientId: string) => {
        const p = availablePatients.find((item) => String(item.id) === patientId) ?? null;
        if (!p) {
            setData('patient_id', '');
            return;
        }
        const resolvedIns = resolvePatientInsurerId(
            availableInsurers,
            p.insurer_id,
            p.insurance_provider,
        );
        const matchedIns = availableInsurers.find((i) => String(i.id) === resolvedIns);
        setData((prev) => ({
            ...prev,
            patient_id: String(p.id),
            insurer_id: resolvedIns,
            insurance_provider: matchedIns?.name ?? p.insurance_provider ?? '',
        }));
        if (resolvedIns && selectedService) {
            const cov = getServiceCoverageCents(selectedService, resolvedIns);
            if (cov !== null) {
                setInsuranceInput(centsToInputValue(cov));
                setAmountEditedManually(false);
            }
        }
    };

    const handleServiceChange = (serviceId: string) => {
        if (!serviceId) {
            setData('medical_service_id', '');
            return;
        }
        const svc = activeServices.find((s) => String(s.id) === serviceId);
        if (!svc) return;

        setSubtotalInput(centsToInputValue(svc.default_price_cents));
        const cov = getServiceCoverageCents(svc, data.insurer_id);
        if (cov !== null) {
            setInsuranceInput(centsToInputValue(cov));
        }
        setAmountEditedManually(false);
        setData((prev) => ({
            ...prev,
            medical_service_id: String(svc.id),
            concept: svc.name,
            currency: svc.currency || prev.currency,
        }));
    };

    const handleInsurerChange = (insurerId: string) => {
        const chosen = availableInsurers.find((i) => String(i.id) === insurerId) ?? null;
        setData((prev) => ({
            ...prev,
            insurer_id: insurerId,
            insurance_provider: chosen?.name ?? '',
        }));

        if (!insurerId) {
            setInsuranceInput('');
            setAmountEditedManually(false);
            return;
        }

        const cov = getServiceCoverageCents(selectedService, insurerId);
        if (cov !== null) {
            setInsuranceInput(centsToInputValue(cov));
            setAmountEditedManually(false);
        }
    };

    const handleQuickCreateInsurer = async (name: string): Promise<string | null> => {
        const created = await quickCreateInsurer(name);
        setAvailableInsurers((prev) =>
            prev.some((i) => i.id === created.id) ? prev : [...prev, created],
        );
        return String(created.id);
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        transform((current) => ({
            ...current,
            patient_id: Number(current.patient_id),
            medical_service_id: current.medical_service_id ? Number(current.medical_service_id) : null,
            insurer_id: current.insurer_id ? Number(current.insurer_id) : null,
            subtotal_cents: subtotalCents || amountCents,
            discount_cents: discountCents,
            insurance_coverage_cents: insuranceCents,
            amount_cents: amountCents,
            amount_received_cents:
                current.method === 'cash' && receivedInput.trim() !== ''
                    ? receivedCents
                    : current.method === 'cash'
                      ? amountCents
                      : null,
        }));

        post('/billing/payments', {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        });
    };

    const symbol = getCurrencySymbol(data.currency);
    const errBag = errors as Record<string, string | undefined>;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto p-0">
                <div className="border-b border-border bg-card px-6 pt-5 pb-4">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-lg">
                            <Receipt className="h-5 w-5 text-primary" />
                            {charge ? 'Cobrar consulta pendiente' : 'Registrar nuevo cobro'}
                        </DialogTitle>
                        <DialogDescription>
                            {charge
                                ? `Paciente: ${charge.patient_name} · ${charge.concept}`
                                : 'Selecciona paciente, servicio o concepto y método de pago.'}
                        </DialogDescription>
                    </DialogHeader>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5 px-6 py-5">
                    {/* Patient selector */}
                    {charge ? (
                        <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-3.5 py-2.5">
                            <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-foreground">
                                    {charge.patient_name}
                                </p>
                                <p className="text-xs tabular-nums text-muted-foreground">
                                    {charge.patient_document || 'Sin cédula'}
                                    {charge.patient_insurance ? ` · ARS: ${charge.patient_insurance}` : ''}
                                </p>
                            </div>
                            {charge.paid_cents > 0 && (
                                <div className="text-right text-xs tabular-nums">
                                    <span className="text-muted-foreground">Abonado previo:</span>
                                    <p className="font-semibold text-foreground">
                                        {formatMoney(charge.paid_cents, data.currency)}
                                    </p>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-1.5">
                            <Label htmlFor="pay_patient_select">Paciente *</Label>
                            <SearchableSelect
                                id="pay_patient_select"
                                value={data.patient_id}
                                onValueChange={handlePatientChange}
                                options={patientOptions}
                                onSearch={searchPatientsAsync}
                                placeholder="Buscar paciente por nombre o cédula..."
                                searchPlaceholder="Escribe nombre o cédula..."
                                emptyText="No se encontraron pacientes."
                                allowClear={false}
                            />
                            {errors.patient_id && (
                                <p className="text-xs font-medium text-destructive">{errors.patient_id}</p>
                            )}
                        </div>
                    )}

                    {/* Service, Insurer & Concept */}
                    <div className="grid gap-3 sm:grid-cols-2">
                        {activeServices.length > 0 && (
                            <div className="space-y-1.5">
                                <Label htmlFor="pay_service">Procedimiento / servicio</Label>
                                <SearchableSelect
                                    id="pay_service"
                                    value={data.medical_service_id}
                                    onValueChange={handleServiceChange}
                                    options={serviceOptions}
                                    placeholder="Buscar procedimiento..."
                                    searchPlaceholder="Buscar por nombre o código..."
                                    clearLabel="Concepto personalizado"
                                />
                            </div>
                        )}

                        <div className={cn('space-y-1.5', activeServices.length === 0 && 'sm:col-span-2')}>
                            <Label htmlFor="pay_insurer">Aseguradora / ARS</Label>
                            <SearchableSelect
                                id="pay_insurer"
                                value={data.insurer_id}
                                onValueChange={handleInsurerChange}
                                options={insurerOptions}
                                placeholder="Sin seguro / Privado"
                                searchPlaceholder="Buscar o crear aseguradora..."
                                clearLabel="Privado (sin seguro)"
                                quickCreateLabel="Crear aseguradora"
                                onQuickCreate={handleQuickCreateInsurer}
                            />
                            {errors.insurer_id && (
                                <p className="text-xs font-medium text-destructive">{errors.insurer_id}</p>
                            )}
                        </div>

                        <div className="space-y-1.5 sm:col-span-2">
                            <Label htmlFor="pay_concept">Concepto *</Label>
                            <Input
                                id="pay_concept"
                                value={data.concept}
                                onChange={(e) => setData('concept', e.target.value)}
                                placeholder="Ej. Primera consulta, Control mensual, Procedimiento..."
                                required
                            />
                            {errors.concept && (
                                <p className="text-xs font-medium text-destructive">{errors.concept}</p>
                            )}
                        </div>
                    </div>

                    {/* Financial Breakdown */}
                    <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                Desglose de montos
                            </span>
                            <Select
                                value={data.currency}
                                onValueChange={(value) => setData('currency', value)}
                            >
                                <SelectTrigger aria-label="Moneda del cobro" className="h-7 w-28 text-xs">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {currencies.map((c) => (
                                        <SelectItem key={c.value} value={c.value} className="text-xs">
                                            {c.value} ({c.symbol})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                            <div className="space-y-1">
                                <Label htmlFor="pay_subtotal" className="text-xs">
                                    Tarifa ({symbol})
                                </Label>
                                <Input
                                    id="pay_subtotal"
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    step="0.01"
                                    value={subtotalInput}
                                    onChange={(e) => {
                                        setSubtotalInput(e.target.value);
                                        setAmountEditedManually(false);
                                    }}
                                    placeholder="0.00"
                                    className="tabular-nums"
                                />
                                {errBag.subtotal_cents && (
                                    <p className="text-[11px] text-destructive">{errBag.subtotal_cents}</p>
                                )}
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="pay_discount" className="text-xs">
                                    Descuento ({symbol})
                                </Label>
                                <Input
                                    id="pay_discount"
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    step="0.01"
                                    value={discountInput}
                                    onChange={(e) => {
                                        setDiscountInput(e.target.value);
                                        setAmountEditedManually(false);
                                    }}
                                    placeholder="0.00"
                                    className="tabular-nums"
                                />
                                {errBag.discount_cents && (
                                    <p className="text-[11px] text-destructive">{errBag.discount_cents}</p>
                                )}
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="pay_insurance" className="text-xs">
                                    Cobertura ARS ({symbol})
                                </Label>
                                <Input
                                    id="pay_insurance"
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    step="0.01"
                                    value={insuranceInput}
                                    onChange={(e) => {
                                        setInsuranceInput(e.target.value);
                                        setAmountEditedManually(false);
                                    }}
                                    placeholder="0.00"
                                    className="tabular-nums"
                                />
                                {errBag.insurance_coverage_cents && (
                                    <p className="text-[11px] text-destructive">
                                        {errBag.insurance_coverage_cents}
                                    </p>
                                )}
                            </div>
                        </div>

                        {exceedsSubtotal && (
                            <div
                                className="flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs"
                                style={{
                                    borderColor: 'var(--status-pending-border)',
                                    backgroundColor: 'var(--status-pending-bg)',
                                    color: 'var(--status-pending-fg)',
                                }}
                            >
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                <span>
                                    El descuento más la cobertura ARS exceden la tarifa base. Verifica los montos.
                                </span>
                            </div>
                        )}

                        <div className="border-t border-border pt-3">
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                                <div className="space-y-1 sm:w-56">
                                    <Label htmlFor="pay_amount" className="text-xs font-semibold text-foreground">
                                        Monto a cobrar ahora ({symbol}) *
                                    </Label>
                                    <Input
                                        id="pay_amount"
                                        type="number"
                                        inputMode="decimal"
                                        min="0.01"
                                        step="0.01"
                                        value={amountInput}
                                        onChange={(e) => {
                                            setAmountInput(e.target.value);
                                            setAmountEditedManually(true);
                                        }}
                                        placeholder="0.00"
                                        className="text-base font-semibold tabular-nums"
                                        required
                                    />
                                </div>
                                {netDueCents > 0 && amountCents > 0 && amountCents < netDueCents && (
                                    <p className="text-xs font-medium tabular-nums text-muted-foreground">
                                        Abono parcial · Restante:{' '}
                                        <span className="font-semibold text-foreground">
                                            {formatMoney(netDueCents - amountCents, data.currency)}
                                        </span>
                                    </p>
                                )}
                            </div>
                            {errors.amount_cents && (
                                <p className="mt-1 text-xs font-medium text-destructive">
                                    {errors.amount_cents}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Payment Method Selector */}
                    <div className="space-y-2">
                        <span
                            id="payment_method_label"
                            className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                        >
                            Método de pago *
                        </span>
                        <div
                            role="radiogroup"
                            aria-labelledby="payment_method_label"
                            className="grid grid-cols-2 gap-2 sm:grid-cols-5"
                        >
                            {paymentMethods.map((pm) => {
                                const Icon = METHOD_ICONS[pm.value] ?? Wallet;
                                const active = data.method === pm.value;

                                return (
                                    <button
                                        key={pm.value}
                                        type="button"
                                        role="radio"
                                        aria-checked={active}
                                        onClick={() => setData('method', pm.value)}
                                        className={cn(
                                            'flex min-h-[44px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                            active
                                                ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                                                : 'border-border bg-card text-foreground hover:bg-secondary',
                                        )}
                                    >
                                        <Icon className="h-4 w-4" />
                                        <span className="whitespace-nowrap">{pm.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                        {errors.method && (
                            <p className="text-xs font-medium text-destructive">{errors.method}</p>
                        )}
                    </div>

                    {/* Cash Change Calculator OR Reference Field */}
                    {data.method === 'cash' ? (
                        <div className="grid gap-3 rounded-lg border border-border bg-card p-3.5 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <Label htmlFor="pay_received" className="text-xs">
                                        Efectivo recibido ({symbol})
                                    </Label>
                                    {amountCents > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => setReceivedInput(centsToInputValue(amountCents))}
                                            className="cursor-pointer text-[11px] font-medium text-primary hover:underline"
                                        >
                                            Monto exacto
                                        </button>
                                    )}
                                </div>
                                <Input
                                    id="pay_received"
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    step="0.01"
                                    value={receivedInput}
                                    onChange={(e) => setReceivedInput(e.target.value)}
                                    placeholder={amountInput || '0.00'}
                                    className="tabular-nums"
                                />
                                {cashShortfall && (
                                    <p className="text-xs font-medium text-destructive">
                                        El efectivo recibido es menor al monto a cobrar.
                                    </p>
                                )}
                            </div>
                            <div className="flex flex-col justify-center rounded-lg bg-muted/50 px-3.5 py-2">
                                <span className="text-xs text-muted-foreground">Devuelta / Cambio</span>
                                <span className="text-lg font-semibold tabular-nums text-foreground">
                                    {formatMoney(changeCents, data.currency)}
                                </span>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-1.5">
                            <Label htmlFor="pay_reference">
                                {data.method === 'card'
                                    ? 'No. aprobación / últimos 4 dígitos'
                                    : data.method === 'transfer'
                                      ? 'Referencia bancaria'
                                      : 'Referencia de pago'}
                            </Label>
                            <Input
                                id="pay_reference"
                                value={data.reference}
                                onChange={(e) => setData('reference', e.target.value)}
                                placeholder="Opcional"
                            />
                            {errors.reference && (
                                <p className="text-xs font-medium text-destructive">{errors.reference}</p>
                            )}
                        </div>
                    )}

                    {/* ARS Authorization & NCF fiscal fields */}
                    <div className="grid gap-3 sm:grid-cols-2">
                        {(data.insurer_id || insuranceCents > 0 || data.method === 'insurance') && (
                            <div className="space-y-1.5">
                                <Label htmlFor="pay_auth_num">No. autorización ARS</Label>
                                <Input
                                    id="pay_auth_num"
                                    value={data.authorization_number}
                                    onChange={(e) => setData('authorization_number', e.target.value)}
                                    placeholder="Ej. AUT-849201"
                                    className="font-mono"
                                />
                                {errors.authorization_number && (
                                    <p className="text-xs font-medium text-destructive">
                                        {errors.authorization_number}
                                    </p>
                                )}
                            </div>
                        )}
                        <div className="space-y-1.5">
                            <Label htmlFor="pay_ncf">NCF / Comprobante fiscal (opcional)</Label>
                            <Input
                                id="pay_ncf"
                                value={data.ncf_number}
                                onChange={(e) => setData('ncf_number', e.target.value.toUpperCase())}
                                placeholder="Ej. B0100000001"
                                className="font-mono uppercase"
                            />
                            {errors.ncf_number && (
                                <p className="text-xs font-medium text-destructive">{errors.ncf_number}</p>
                            )}
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="pay_notes">Notas del recibo (opcional)</Label>
                        <Textarea
                            id="pay_notes"
                            rows={2}
                            value={data.notes}
                            onChange={(e) => setData('notes', e.target.value)}
                            placeholder="Observaciones adicionales..."
                            className="resize-none"
                        />
                        {errors.notes && (
                            <p className="text-xs font-medium text-destructive">{errors.notes}</p>
                        )}
                    </div>

                    <DialogFooter className="border-t border-border pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={processing}
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            loading={processing}
                            disabled={
                                !data.patient_id ||
                                !data.concept.trim() ||
                                amountCents <= 0 ||
                                cashShortfall
                            }
                        >
                            <Receipt className="h-4 w-4" />
                            Emitir recibo ({formatMoney(amountCents, data.currency)})
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
