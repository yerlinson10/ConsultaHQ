import { Head } from '@inertiajs/react';
import { Shield } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SettingsLayout } from '@/layouts/SettingsLayout';

interface AuditLogItem {
    id: number;
    user_name: string;
    action: 'created' | 'updated' | 'deleted';
    auditable_type: string;
    auditable_id: number;
    created_at: string | null;
}

interface AuditProps {
    recentLogs: AuditLogItem[];
}

const ACTION_LABELS: Record<string, string> = {
    created: 'Creación',
    updated: 'Actualización',
    deleted: 'Eliminación',
};

export default function Audit({ recentLogs }: AuditProps) {
    return (
        <SettingsLayout wide>
            <Head title="Auditoría — Configuración" />

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Shield className="h-4 w-4 text-primary" />
                        Auditoría reciente
                    </CardTitle>
                    <CardDescription>
                        Registro de cambios auditados (creación, actualización y eliminación) sobre los modelos del sistema.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {recentLogs.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 text-center">
                            <Shield className="h-8 w-8 text-muted-foreground" />
                            <p className="mt-3 text-sm font-medium text-foreground">
                                Sin eventos de auditoría todavía
                            </p>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Cada alta, edición o eliminación quedará registrada en el historial de auditoría.
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-border text-xs text-muted-foreground">
                                    <tr>
                                        <th className="py-2.5 pr-4 font-medium">Usuario</th>
                                        <th className="py-2.5 pr-4 font-medium">Acción</th>
                                        <th className="py-2.5 pr-4 font-medium">Entidad</th>
                                        <th className="py-2.5 font-medium">Fecha</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {recentLogs.map((log) => (
                                        <tr key={log.id}>
                                            <td className="py-3 pr-4 font-medium text-foreground">
                                                {log.user_name}
                                            </td>
                                            <td className="py-3 pr-4">
                                                <Badge
                                                    variant={
                                                        log.action === 'deleted'
                                                            ? 'destructive'
                                                            : 'outline'
                                                    }
                                                >
                                                    {ACTION_LABELS[log.action] ?? log.action}
                                                </Badge>
                                            </td>
                                            <td className="py-3 pr-4 text-muted-foreground">
                                                {log.auditable_type} #{log.auditable_id}
                                            </td>
                                            <td className="py-3 text-muted-foreground">
                                                {log.created_at
                                                    ? new Date(log.created_at).toLocaleString('es-ES')
                                                    : '—'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </SettingsLayout>
    );
}
