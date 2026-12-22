import { useEffect, type FormEvent } from 'react';
import { useForm } from '@inertiajs/react';
import { AlertTriangle, Ban } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatMoney } from '@/lib/currency';
import type { PaymentRecordItem } from '@/types';

interface VoidPaymentDialogProps {
    payment: PaymentRecordItem | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function VoidPaymentDialog({ payment, open, onOpenChange }: VoidPaymentDialogProps) {
    const { data, setData, post, processing, errors, clearErrors, reset } = useForm({
        void_reason: '',
    });

    useEffect(() => {
        if (!open) return;
        clearErrors();
        reset();
    }, [open, payment]);

    if (!payment) return null;

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        post(`/billing/payments/${payment.id}/void`, {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-destructive">
                        <AlertTriangle className="h-5 w-5" />
                        Anular cobro {payment.receipt_number}
                    </DialogTitle>
                    <DialogDescription>
                        Esta acción marcará el comprobante como anulado y quedará registrada en auditoría. El saldo volverá a figurar como pendiente si estaba asociado a una consulta.
                    </DialogDescription>
                </DialogHeader>

                <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-foreground">{payment.patient_name}</span>
                        <span className="font-semibold tabular-nums text-foreground">
                            {formatMoney(payment.amount_cents, payment.currency)}
                        </span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        {payment.concept} · {payment.method_label}
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="void_reason">Motivo de la anulación *</Label>
                        <Textarea
                            id="void_reason"
                            rows={3}
                            value={data.void_reason}
                            onChange={(e) => setData('void_reason', e.target.value)}
                            placeholder="Ej. Error en el monto digitado, cobro duplicado, devolución al paciente..."
                            required
                            className="resize-none"
                        />
                        {errors.void_reason && (
                            <p className="text-xs font-medium text-destructive">{errors.void_reason}</p>
                        )}
                    </div>

                    <DialogFooter>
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
                            variant="destructive"
                            disabled={processing || data.void_reason.trim().length < 3}
                        >
                            <Ban className="h-4 w-4" />
                            {processing ? 'Anulando...' : 'Confirmar anulación'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
