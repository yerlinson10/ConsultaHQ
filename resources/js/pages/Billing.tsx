import { Head } from '@inertiajs/react';
import { Wallet } from 'lucide-react';
import { AppLayout } from '@/layouts/AppLayout';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface PaymentItem {
    id: number;
    patient_name: string;
    recorded_by: string;
    amount_cents: number;
    currency: string;
    method: string;
    status: string;
    paid_at: string | null;
}

interface BillingProps {
    payments: PaymentItem[];
}

function formatAmount(cents: number, currency: string): string {
    return new Intl.NumberFormat('es-ES', {
        style: 'currency',
        currency,
    }).format(cents / 100);
}

export default function Billing({ payments }: BillingProps) {
    return (
        <AppLayout title="Caja" subtitle="Control de cobros y comprobantes">
            <Head title="Caja" />
            <Card>
                <CardHeader>
                    <CardTitle>Movimientos recientes</CardTitle>
                    <CardDescription>
                        Cobros registrados por recepción o el médico.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {payments.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 text-center">
                            <Wallet className="h-8 w-8 text-muted-foreground" />
                            <p className="mt-3 text-sm font-medium text-foreground">
                                No hay cobros registrados
                            </p>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Los pagos de consultas se mostrarán en esta tabla.
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-border text-xs text-muted-foreground">
                                    <tr>
                                        <th className="py-2.5 pr-4 font-medium">Paciente</th>
                                        <th className="py-2.5 pr-4 font-medium">Registrado por</th>
                                        <th className="py-2.5 pr-4 font-medium">Método</th>
                                        <th className="py-2.5 pr-4 font-medium">Monto</th>
                                        <th className="py-2.5 font-medium">Estado</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {payments.map((payment) => (
                                        <tr key={payment.id}>
                                            <td className="py-3 pr-4 font-medium">
                                                {payment.patient_name}
                                            </td>
                                            <td className="py-3 pr-4 text-muted-foreground">
                                                {payment.recorded_by}
                                            </td>
                                            <td className="py-3 pr-4 uppercase text-muted-foreground">
                                                {payment.method}
                                            </td>
                                            <td className="py-3 pr-4 font-medium">
                                                {formatAmount(payment.amount_cents, payment.currency)}
                                            </td>
                                            <td className="py-3">
                                                <Badge variant="outline">{payment.status}</Badge>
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
