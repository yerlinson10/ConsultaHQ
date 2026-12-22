import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useForm } from '@inertiajs/react';
import { Save, ShieldCheck, Tag, Trash2 } from 'lucide-react';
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
import { SearchableSelect } from '@/components/ui/searchable-select';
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
import { quickCreateInsurer } from '@/lib/insurers';
import type { CurrencyOption, InsurerItem, MedicalServiceItem } from '@/types';

interface ServiceFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    service?: MedicalServiceItem | null;
    insurers?: InsurerItem[];
    currencies: CurrencyOption[];
    defaultCurrency: string;
}

interface CoverageDraft {
    insurer_id: number;
    amount_input: string;
}

export function ServiceFormDialog({
    open,
    onOpenChange,
    service,
    insurers = [],
    currencies,
    defaultCurrency,
}: ServiceFormDialogProps) {
    const isEditing = Boolean(service);
    const [priceInput, setPriceInput] = useState('');
    const [availableInsurers, setAvailableInsurers] = useState<InsurerItem[]>(insurers);
    const [coverages, setCoverages] = useState<CoverageDraft[]>([]);

    const { data, setData, post, put, transform, processing, errors, clearErrors } = useForm({
        name: '',
        code: '',
        description: '',
        currency: defaultCurrency,
        default_duration_minutes: 30,
        is_active: true,
    });

    useEffect(() => {
        setAvailableInsurers(insurers);
    }, [insurers]);

    useEffect(() => {
        if (!open) return;
        clearErrors();

        if (service) {
            setPriceInput(centsToInputValue(service.default_price_cents));
            setData({
                name: service.name,
                code: service.code ?? '',
                description: service.description ?? '',
                currency: service.currency || defaultCurrency,
                default_duration_minutes: service.default_duration_minutes || 30,
                is_active: service.is_active !== false,
            });
            const existingCoverages = Object.entries(service.insurer_coverages ?? {}).map(
                ([insId, cents]) => ({
                    insurer_id: Number(insId),
                    amount_input: centsToInputValue(cents),
                }),
            );
            setCoverages(existingCoverages);
        } else {
            setPriceInput('');
            setCoverages([]);
            setData({
                name: '',
                code: '',
                description: '',
                currency: defaultCurrency,
                default_duration_minutes: 30,
                is_active: true,
            });
        }
    }, [open, service, defaultCurrency]);

    const assignedInsurerIds = useMemo(
        () => new Set(coverages.map((c) => c.insurer_id)),
        [coverages],
    );

    const unassignedInsurerOptions = useMemo(
        () =>
            availableInsurers
                .filter((ins) => ins.is_active !== false && !assignedInsurerIds.has(ins.id))
                .map((ins) => ({
                    value: String(ins.id),
                    label: ins.name,
                    description: ins.code || undefined,
                })),
        [availableInsurers, assignedInsurerIds],
    );

    const addInsurerCoverage = (insurerIdStr: string) => {
        if (!insurerIdStr) return;
        const id = Number(insurerIdStr);
        if (!id || assignedInsurerIds.has(id)) return;
        setCoverages((prev) => [...prev, { insurer_id: id, amount_input: '' }]);
    };

    const handleQuickCreateInsurer = async (name: string): Promise<string | null> => {
        const created = await quickCreateInsurer(name);
        setAvailableInsurers((prev) =>
            prev.some((i) => i.id === created.id) ? prev : [...prev, created],
        );
        setCoverages((prev) =>
            prev.some((c) => c.insurer_id === created.id)
                ? prev
                : [...prev, { insurer_id: created.id, amount_input: '' }],
        );
        return '';
    };

    const basePriceCents = parseMoneyInputToCents(priceInput);
    const symbol = getCurrencySymbol(data.currency);

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        transform((current) => ({
            ...current,
            default_price_cents: parseMoneyInputToCents(priceInput),
            coverages: coverages.map((row) => ({
                insurer_id: row.insurer_id,
                coverage_cents: parseMoneyInputToCents(row.amount_input),
            })),
        }));

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (isEditing && service) {
            put(`/billing/services/${service.id}`, options);
        } else {
            post('/billing/services', options);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Tag className="h-4 w-4 text-primary" />
                        {isEditing ? 'Editar tarifa de consulta' : 'Nueva tarifa de consulta'}
                    </DialogTitle>
                    <DialogDescription>
                        Define el procedimiento, precio base y cuánto cubre cada aseguradora (ARS).
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-3">
                        <div className="space-y-1.5 sm:col-span-2">
                            <Label htmlFor="svc_name">Nombre del procedimiento / consulta *</Label>
                            <Input
                                id="svc_name"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                placeholder="Ej. Primera consulta"
                                required
                            />
                            {errors.name && (
                                <p className="text-xs font-medium text-destructive">{errors.name}</p>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="svc_code">Código</Label>
                            <Input
                                id="svc_code"
                                value={data.code}
                                onChange={(e) => setData('code', e.target.value.toUpperCase())}
                                placeholder="CONS-01"
                                className="font-mono uppercase"
                            />
                            {errors.code && (
                                <p className="text-xs font-medium text-destructive">{errors.code}</p>
                            )}
                        </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                        <div className="space-y-1.5">
                            <Label htmlFor="svc_price">Tarifa base ({symbol}) *</Label>
                            <Input
                                id="svc_price"
                                type="number"
                                inputMode="decimal"
                                min="0"
                                step="0.01"
                                value={priceInput}
                                onChange={(e) => setPriceInput(e.target.value)}
                                placeholder="2500.00"
                                className="tabular-nums"
                                required
                            />
                            {(errors as Record<string, string>).default_price_cents && (
                                <p className="text-xs font-medium text-destructive">
                                    {(errors as Record<string, string>).default_price_cents}
                                </p>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="svc_currency">Moneda</Label>
                            <Select
                                value={data.currency}
                                onValueChange={(value) => setData('currency', value)}
                            >
                                <SelectTrigger id="svc_currency">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {currencies.map((c) => (
                                        <SelectItem key={c.value} value={c.value}>
                                            {c.value} ({c.symbol})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {errors.currency && (
                                <p className="text-xs font-medium text-destructive">{errors.currency}</p>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="svc_duration">Duración (min)</Label>
                            <Input
                                id="svc_duration"
                                type="number"
                                min={5}
                                max={240}
                                step={5}
                                value={data.default_duration_minutes}
                                onChange={(e) =>
                                    setData('default_duration_minutes', Number(e.target.value) || 30)
                                }
                                className="tabular-nums"
                            />
                            {errors.default_duration_minutes && (
                                <p className="text-xs font-medium text-destructive">
                                    {errors.default_duration_minutes}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Insurer Coverages Section */}
                    <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-3.5">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                                <ShieldCheck className="h-4 w-4 text-primary" />
                                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    Coberturas por aseguradora (ARS)
                                </span>
                            </div>
                            <span className="text-[11px] text-muted-foreground">
                                {coverages.length} configuradas
                            </span>
                        </div>

                        <SearchableSelect
                            value=""
                            onValueChange={addInsurerCoverage}
                            options={unassignedInsurerOptions}
                            placeholder="Buscar aseguradora para asignar cobertura..."
                            searchPlaceholder="Buscar o escribir nombre de nueva ARS..."
                            emptyText="No hay más aseguradoras disponibles. Escribe el nombre para crearla."
                            allowClear={false}
                            quickCreateLabel="Crear aseguradora"
                            onQuickCreate={handleQuickCreateInsurer}
                        />

                        {coverages.length > 0 && (
                            <div className="divide-y divide-border rounded-lg border border-border bg-card">
                                {coverages.map((row) => {
                                    const insurer = availableInsurers.find(
                                        (i) => i.id === row.insurer_id,
                                    );
                                    const covCents = parseMoneyInputToCents(row.amount_input);
                                    const copayCents = Math.max(0, basePriceCents - covCents);

                                    return (
                                        <div
                                            key={row.insurer_id}
                                            className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-sm font-medium text-foreground">
                                                    {insurer?.name ?? `Aseguradora #${row.insurer_id}`}
                                                </p>
                                                <p className="text-[11px] text-muted-foreground tabular-nums">
                                                    Copago paciente:{' '}
                                                    <span className="font-semibold text-foreground">
                                                        {formatMoney(copayCents, data.currency)}
                                                    </span>
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <div className="relative w-36">
                                                    <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-muted-foreground">
                                                        {symbol}
                                                    </span>
                                                    <Input
                                                        type="number"
                                                        inputMode="decimal"
                                                        min="0"
                                                        step="0.01"
                                                        aria-label={`Cobertura de ${insurer?.name ?? 'aseguradora'}`}
                                                        value={row.amount_input}
                                                        onChange={(e) =>
                                                            setCoverages((prev) =>
                                                                prev.map((item) =>
                                                                    item.insurer_id === row.insurer_id
                                                                        ? { ...item, amount_input: e.target.value }
                                                                        : item,
                                                                ),
                                                            )
                                                        }
                                                        placeholder="0.00"
                                                        className="h-8 pl-10 text-right text-sm tabular-nums"
                                                    />
                                                </div>
                                                <Button
                                                    type="button"
                                                    size="icon"
                                                    variant="ghost"
                                                    className="h-8 w-8 shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                                    aria-label={`Quitar cobertura de ${insurer?.name ?? 'aseguradora'}`}
                                                    onClick={() =>
                                                        setCoverages((prev) =>
                                                            prev.filter((item) => item.insurer_id !== row.insurer_id),
                                                        )
                                                    }
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </Button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="svc_desc">Descripción (opcional)</Label>
                        <Textarea
                            id="svc_desc"
                            rows={2}
                            value={data.description}
                            onChange={(e) => setData('description', e.target.value)}
                            placeholder="Detalle breve de lo que incluye este servicio..."
                            className="resize-none"
                        />
                        {errors.description && (
                            <p className="text-xs font-medium text-destructive">{errors.description}</p>
                        )}
                    </div>

                    {isEditing && (
                        <label className="flex items-center gap-2.5 text-sm text-foreground cursor-pointer">
                            <input
                                type="checkbox"
                                checked={data.is_active}
                                onChange={(e) => setData('is_active', e.target.checked)}
                                className="h-4 w-4 rounded border-input accent-primary"
                            />
                            Servicio activo y disponible en agenda y caja
                        </label>
                    )}

                    <DialogFooter className="border-t border-border pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={processing}
                        >
                            Cancelar
                        </Button>
                        <Button type="submit" loading={processing} disabled={!data.name.trim()}>
                            <Save className="h-4 w-4" />
                            {isEditing ? 'Guardar cambios' : 'Crear tarifa'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
