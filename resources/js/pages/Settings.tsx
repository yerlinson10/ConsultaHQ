import { Head } from '@inertiajs/react';
import { Shield } from 'lucide-react';
import { AppLayout } from '@/layouts/AppLayout';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface AuditLogItem {
    id: number;
    user_name: string;
    action: 'created' | 'updated' | 'deleted';
    auditable_type: string;
    auditable_id: number;
    created_at: string | null;
}

interface SettingsProps {
    recentLogs: AuditLogItem[];
}

const ACTION_LABELS: Record<string, string> = {
    created: 'Creación',
    updated: 'Actualización',
    deleted: 'Eliminación',
};

export default function Settings({ recentLogs }: SettingsProps) {
    return (
        <AppLayout
            title="Configuración"
            subtitle="Administración del consultorio y registro de auditoría"
        >
            <Head title="Configuración" />
            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle>Auditoría reciente</CardTitle>
                        <CardDescription>
                            Registro de cambios auditados (created, updated, deleted) sobre los modelos del sistema.
                        </CardDescription>
                    </div>
                    <Badge variant="clinical">Exclusivo médico</Badge>
                </CardHeader>
                <CardContent>
                    {recentLogs.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 text-center">
                            <Shield className="h-8 w-8 text-muted-foreground" />
                            <p className="mt-3 text-sm font-medium text-foreground">
                                Sin eventos de auditoría todavía
                            </p>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Cada alta, edición o eliminación quedará registrada en audit_logs.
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
                                            <td className="py-3 pr-4 font-medium">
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
        </AppLayout>
    );
}
