import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import {
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronUp,
    Shield,
    X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { SettingsLayout } from '@/layouts/SettingsLayout';

interface AuditLogItem {
    id: number;
    user_name: string;
    action: 'created' | 'updated' | 'deleted';
    auditable_type: string;
    auditable_label?: string;
    auditable_id: number;
    old_values?: Record<string, unknown> | null;
    new_values?: Record<string, unknown> | null;
    ip_address?: string | null;
    created_at: string | null;
}

interface AuditMeta {
    current_page: number;
    last_page: number;
    total: number;
    prev_page_url: string | null;
    next_page_url: string | null;
}

interface AuditProps {
    recentLogs: AuditLogItem[];
    meta?: AuditMeta;
    filters?: {
        action: string;
        model: string;
        user_id: string;
    };
    users?: Array<{ id: number; name: string }>;
    modelOptions?: Array<{ value: string; label: string }>;
}

const ACTION_LABELS: Record<string, string> = {
    created: 'Creación',
    updated: 'Actualización',
    deleted: 'Eliminación',
};

function hasDiff(log: AuditLogItem): boolean {
    const oldCount = log.old_values ? Object.keys(log.old_values).length : 0;
    const newCount = log.new_values ? Object.keys(log.new_values).length : 0;
    return oldCount > 0 || newCount > 0;
}

function AuditDiffBlock({ log }: { log: AuditLogItem }) {
    const keys = Array.from(
        new Set([
            ...Object.keys(log.old_values ?? {}),
            ...Object.keys(log.new_values ?? {}),
        ]),
    );

    if (keys.length === 0) return null;

    return (
        <div className="mt-2 rounded-lg border border-border bg-muted/35 p-3 text-xs">
            <div className="grid gap-1.5">
                {keys.map((key) => {
                    const before = log.old_values?.[key];
                    const after = log.new_values?.[key];
                    return (
                        <div
                            key={key}
                            className="grid gap-1 border-b border-border/60 pb-1.5 last:border-b-0 last:pb-0 sm:grid-cols-12"
                        >
                            <span className="font-mono font-semibold text-foreground sm:col-span-3">
                                {key}
                            </span>
                            <div className="space-y-0.5 break-all font-mono text-[11px] sm:col-span-9">
                                {before !== undefined && (
                                    <p className="text-destructive">
                                        − {typeof before === 'object' ? JSON.stringify(before) : String(before)}
                                    </p>
                                )}
                                {after !== undefined && (
                                    <p className="text-emerald-700 dark:text-emerald-300">
                                        + {typeof after === 'object' ? JSON.stringify(after) : String(after)}
                                    </p>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export default function Audit({
    recentLogs,
    meta,
    filters = { action: 'all', model: 'all', user_id: 'all' },
    users = [],
    modelOptions = [],
}: AuditProps) {
    const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});

    const toggleExpand = (id: number) => {
        setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    const applyFilter = (patch: Partial<{ action: string; model: string; user_id: string }>) => {
        const next = { ...filters, ...patch };
        const query: Record<string, string> = {};
        if (next.action && next.action !== 'all') query.action = next.action;
        if (next.model && next.model !== 'all') query.model = next.model;
        if (next.user_id && next.user_id !== 'all') query.user_id = next.user_id;

        router.get('/settings/audit', query, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const hasFilters =
        filters.action !== 'all' || filters.model !== 'all' || filters.user_id !== 'all';

    return (
        <SettingsLayout wide>
            <Head title="Auditoría — Configuración" />

            <Card>
                <CardHeader className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                            <CardTitle className="flex items-center gap-2">
                                <Shield className="h-4 w-4 text-primary" />
                                Auditoría del sistema
                            </CardTitle>
                            <CardDescription>
                                Historial trazable de altas, modificaciones y eliminaciones (campos sensibles redactados automáticamente).
                            </CardDescription>
                        </div>
                        {hasFilters && (
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                    router.get('/settings/audit', {}, { preserveScroll: true, replace: true })
                                }
                                className="text-xs text-muted-foreground"
                            >
                                <X className="h-3.5 w-3.5" />
                                Limpiar filtros
                            </Button>
                        )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                        <div className="space-y-1">
                            <Label htmlFor="audit_action" className="text-[11px] text-muted-foreground">
                                Acción
                            </Label>
                            <Select
                                value={filters.action}
                                onValueChange={(val) => applyFilter({ action: val })}
                            >
                                <SelectTrigger id="audit_action" className="h-9 text-xs">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Todas las acciones</SelectItem>
                                    <SelectItem value="created">Creación</SelectItem>
                                    <SelectItem value="updated">Actualización</SelectItem>
                                    <SelectItem value="deleted">Eliminación</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="audit_model" className="text-[11px] text-muted-foreground">
                                Entidad
                            </Label>
                            <Select
                                value={filters.model}
                                onValueChange={(val) => applyFilter({ model: val })}
                            >
                                <SelectTrigger id="audit_model" className="h-9 text-xs">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Todas las entidades</SelectItem>
                                    {modelOptions.map((opt) => (
                                        <SelectItem key={opt.value} value={opt.value}>
                                            {opt.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="audit_user" className="text-[11px] text-muted-foreground">
                                Usuario
                            </Label>
                            <Select
                                value={filters.user_id}
                                onValueChange={(val) => applyFilter({ user_id: val })}
                            >
                                <SelectTrigger id="audit_user" className="h-9 text-xs">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Todos los usuarios</SelectItem>
                                    {users.map((u) => (
                                        <SelectItem key={u.id} value={String(u.id)}>
                                            {u.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                </CardHeader>

                <CardContent>
                    {recentLogs.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 text-center">
                            <Shield className="h-8 w-8 text-muted-foreground" />
                            <p className="mt-3 text-sm font-medium text-foreground">
                                {hasFilters
                                    ? 'No hay eventos que coincidan con los filtros'
                                    : 'Sin eventos de auditoría todavía'}
                            </p>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Cada alta, edición o eliminación quedará registrada en el historial de auditoría.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="divide-y divide-border rounded-xl border border-border">
                                {recentLogs.map((log) => {
                                    const canExpand = hasDiff(log);
                                    const isOpen = Boolean(expandedIds[log.id]);
                                    return (
                                        <div key={log.id} className="p-3.5 text-sm">
                                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-semibold text-foreground">
                                                        {log.user_name}
                                                    </span>
                                                    <Badge
                                                        variant={
                                                            log.action === 'deleted'
                                                                ? 'destructive'
                                                                : 'outline'
                                                        }
                                                    >
                                                        {ACTION_LABELS[log.action] ?? log.action}
                                                    </Badge>
                                                    <span className="text-xs text-muted-foreground">
                                                        {log.auditable_label ?? log.auditable_type}{' '}
                                                        <span className="font-mono tabular-nums">
                                                            #{log.auditable_id}
                                                        </span>
                                                    </span>
                                                </div>

                                                <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground sm:justify-end">
                                                    <span className="tabular-nums">
                                                        {log.created_at
                                                            ? new Date(log.created_at).toLocaleString(
                                                                  'es-DO',
                                                              )
                                                            : '—'}
                                                    </span>
                                                    {canExpand && (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="ghost"
                                                            className="h-7 px-2 text-xs"
                                                            onClick={() => toggleExpand(log.id)}
                                                        >
                                                            {isOpen ? (
                                                                <>
                                                                    <ChevronUp className="h-3.5 w-3.5" />
                                                                    Ocultar cambios
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <ChevronDown className="h-3.5 w-3.5" />
                                                                    Ver cambios
                                                                </>
                                                            )}
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                            {isOpen && <AuditDiffBlock log={log} />}
                                        </div>
                                    );
                                })}
                            </div>

                            {meta && meta.last_page > 1 && (
                                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
                                    <span className="tabular-nums">
                                        Página {meta.current_page} de {meta.last_page} · {meta.total} eventos
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            disabled={!meta.prev_page_url}
                                            onClick={() =>
                                                meta.prev_page_url &&
                                                router.get(meta.prev_page_url, {}, { preserveScroll: true })
                                            }
                                        >
                                            <ChevronLeft className="h-4 w-4" />
                                            Anterior
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            disabled={!meta.next_page_url}
                                            onClick={() =>
                                                meta.next_page_url &&
                                                router.get(meta.next_page_url, {}, { preserveScroll: true })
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
        </SettingsLayout>
    );
}
