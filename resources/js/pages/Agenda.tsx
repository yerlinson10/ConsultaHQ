import { Head } from '@inertiajs/react';
import { CalendarDays } from 'lucide-react';
import { AppLayout } from '@/layouts/AppLayout';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface AppointmentItem {
    id: number;
    patient_name: string;
    doctor_name: string;
    scheduled_at: string | null;
    arrived_at: string | null;
    status: string;
    reason: string | null;
}

interface AgendaProps {
    appointments: AppointmentItem[];
}

const STATUS_LABELS: Record<string, string> = {
    scheduled: 'Programada',
    arrived: 'En espera',
    in_consultation: 'En consulta',
    completed: 'Finalizada',
    cancelled: 'Cancelada',
};

export default function Agenda({ appointments }: AgendaProps) {
    return (
        <AppLayout title="Agenda" subtitle="Citas programadas y registro de llegadas">
            <Head title="Agenda" />
            <Card>
                <CardHeader>
                    <CardTitle>Próximas citas</CardTitle>
                    <CardDescription>
                        Gestión de horarios y control de llegadas en recepción.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {appointments.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 text-center">
                            <CalendarDays className="h-8 w-8 text-muted-foreground" />
                            <p className="mt-3 text-sm font-medium text-foreground">
                                No hay citas registradas
                            </p>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Cuando se programen citas aparecerán aquí.
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-border text-xs text-muted-foreground">
                                    <tr>
                                        <th className="py-2.5 pr-4 font-medium">Paciente</th>
                                        <th className="py-2.5 pr-4 font-medium">Médico</th>
                                        <th className="py-2.5 pr-4 font-medium">Fecha</th>
                                        <th className="py-2.5 pr-4 font-medium">Motivo</th>
                                        <th className="py-2.5 font-medium">Estado</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {appointments.map((item) => (
                                        <tr key={item.id}>
                                            <td className="py-3 pr-4 font-medium">
                                                {item.patient_name}
                                            </td>
                                            <td className="py-3 pr-4 text-muted-foreground">
                                                {item.doctor_name}
                                            </td>
                                            <td className="py-3 pr-4 text-muted-foreground">
                                                {item.scheduled_at
                                                    ? new Date(item.scheduled_at).toLocaleString('es-ES')
                                                    : '—'}
                                            </td>
                                            <td className="py-3 pr-4 text-muted-foreground">
                                                {item.reason ?? '—'}
                                            </td>
                                            <td className="py-3">
                                                <Badge variant="outline">
                                                    {STATUS_LABELS[item.status] ?? item.status}
                                                </Badge>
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
