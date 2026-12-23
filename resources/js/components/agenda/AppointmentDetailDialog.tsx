import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    CalendarPlus,
    CheckCircle2,
    Clock,
    Download,
    ExternalLink,
    FileText,
    Stethoscope,
    Trash2,
    User,
    Wallet,
} from 'lucide-react';
import {
    buildGoogleCalendarUrl,
    formatDayHeading,
    formatTime,
    getDateKey,
} from '@/components/agenda/calendarUtils';
import { APPOINTMENT_STATUS_STYLES } from '@/components/agenda/statusStyles';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { formatMoney } from '@/lib/currency';
import { cn } from '@/lib/utils';
import type { AgendaAppointment, AppointmentStatusValue, StatusOption } from '@/types';

interface AppointmentDetailDialogProps {
    appointment: AgendaAppointment | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    statusOptions: StatusOption[];
    canAccessClinical: boolean;
    canDelete: boolean;
    onStatusChange: (appointmentId: number, status: AppointmentStatusValue) => void;
    onReschedule: (appointment: AgendaAppointment) => void;
    onReassign: (appointment: AgendaAppointment) => void;
    onDelete: (appointment: AgendaAppointment) => void;
}

export function AppointmentDetailDialog({
    appointment,
    open,
    onOpenChange,
    statusOptions,
    canAccessClinical,
    canDelete,
    onStatusChange,
    onReschedule,
    onReassign,
    onDelete,
}: AppointmentDetailDialogProps) {
    if (!appointment) return null;

    const style = APPOINTMENT_STATUS_STYLES[appointment.status];
    const startTime = formatTime(appointment.scheduled_at);
    const endDate = new Date(
        new Date(appointment.scheduled_at).getTime() + (appointment.duration_minutes || 30) * 60000,
    );
    const endTime = endDate.toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    });
    const dateHeading = formatDayHeading(getDateKey(appointment.scheduled_at));

    const nextStepAction: {
        label: string;
        nextStatus: AppointmentStatusValue;
    } | null =
        appointment.status === 'scheduled' || appointment.status === 'confirmed'
            ? { label: 'Registrar llegada (Sala de espera)', nextStatus: 'waiting_room' }
            : appointment.status === 'waiting_room'
              ? { label: 'Pasar a consulta', nextStatus: 'in_consultation' }
              : appointment.status === 'in_consultation'
                ? { label: 'Marcar como finalizada', nextStatus: 'completed' }
                : null;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <div className="flex items-start gap-3">
                        <div
                            className={cn(
                                'mt-1.5 h-3 w-3 shrink-0 rounded-full',
                                style.dotClass,
                            )}
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                            <DialogTitle className="flex flex-wrap items-center gap-2 text-base">
                                <Link
                                    href={`/patients/${appointment.patient_id}`}
                                    className="hover:text-primary hover:underline"
                                >
                                    {appointment.patient_name}
                                </Link>
                                {appointment.patient_has_allergies && (
                                    <span
                                        className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700 ring-1 ring-red-200"
                                        title="Paciente con alergias registradas"
                                    >
                                        <AlertTriangle className="h-3 w-3" />
                                        Alergias
                                    </span>
                                )}
                            </DialogTitle>
                            <DialogDescription className="capitalize">
                                {dateHeading} ·{' '}
                                <span className="tabular-nums">
                                    {startTime} – {endTime}
                                </span>{' '}
                                ({appointment.duration_minutes} min)
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                <div className="space-y-4">
                    {/* Metadata */}
                    <div className="space-y-2 rounded-lg border border-border bg-background/70 p-3 text-sm">
                        <div className="flex items-center gap-2 text-foreground">
                            <User className="h-4 w-4 shrink-0 text-muted-foreground" />
                            <span>{appointment.doctor_name}</span>
                        </div>
                        {appointment.reason && (
                            <div className="flex items-start gap-2 text-foreground">
                                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                                <span>{appointment.reason}</span>
                            </div>
                        )}
                        {appointment.notes && (
                            <p className="border-t border-border pt-2 text-xs text-muted-foreground">
                                {appointment.notes}
                            </p>
                        )}
                    </div>

                    {/* Billing / Fee Summary */}
                    <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2.5 text-sm">
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <Wallet className="h-4 w-4 shrink-0 text-primary" />
                                <span className="text-xs font-medium text-muted-foreground">
                                    {appointment.service_name || 'Monto de consulta'}
                                </span>
                            </div>
                            <p className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">
                                {appointment.fee_cents !== null && appointment.fee_cents !== undefined
                                    ? formatMoney(
                                          appointment.patient_due_cents ?? appointment.fee_cents,
                                          appointment.currency || 'DOP',
                                      )
                                    : 'Sin monto asignado'}
                            </p>
                            {(appointment.paid_cents ?? 0) > 0 && (appointment.balance_cents ?? 0) > 0 && (
                                <p className="text-[11px] text-muted-foreground tabular-nums">
                                    Abonado: {formatMoney(appointment.paid_cents ?? 0, appointment.currency || 'DOP')} · Saldo:{' '}
                                    {formatMoney(appointment.balance_cents ?? 0, appointment.currency || 'DOP')}
                                </p>
                            )}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                            {appointment.payment_status === 'paid' ? (
                                <span
                                    className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold"
                                    style={{
                                        backgroundColor: 'var(--status-paid-bg)',
                                        color: 'var(--status-paid-fg)',
                                        borderColor: 'var(--status-paid-border)',
                                    }}
                                >
                                    Pagado
                                </span>
                            ) : (
                                <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                                    <Link href={`/billing?appointment_id=${appointment.id}`}>
                                        <Wallet className="h-3.5 w-3.5" />
                                        Cobrar en caja
                                    </Link>
                                </Button>
                            )}
                        </div>
                    </div>

                    {/* Quick 1-click workflow progression */}
                    {nextStepAction && (
                        <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            className="w-full justify-between border border-teal-200/80 bg-accent/80 text-accent-foreground hover:bg-accent"
                            onClick={() => onStatusChange(appointment.id, nextStepAction.nextStatus)}
                        >
                            <span className="flex items-center gap-2 font-medium">
                                <CheckCircle2 className="h-4 w-4 text-primary" />
                                {nextStepAction.label}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5 text-primary" />
                        </Button>
                    )}

                    {/* Quick Status Change */}
                    <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-medium text-muted-foreground">
                            Estado de la cita
                        </span>
                        <Select
                            value={appointment.status}
                            onValueChange={(value) =>
                                onStatusChange(appointment.id, value as AppointmentStatusValue)
                            }
                        >
                            <SelectTrigger className="h-8 w-[180px] text-xs font-medium">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {statusOptions.map((opt) => (
                                    <SelectItem key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    {/* Export single event to Google / Apple (hidden) */}
                    {appointment && Boolean(false) && (
                        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                            <Button asChild size="sm" variant="outline" className="flex-1 text-xs">
                                <a
                                    href={buildGoogleCalendarUrl(appointment)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    Google Calendar
                                </a>
                            </Button>
                            <Button asChild size="sm" variant="outline" className="flex-1 text-xs">
                                <a href={`/appointments/${appointment.id}/ics`}>
                                    <Download className="h-3.5 w-3.5" />
                                    Apple / .ics
                                </a>
                            </Button>
                        </div>
                    )}

                    {/* Primary Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                        <div className="flex flex-wrap items-center gap-2">
                            {canAccessClinical && (
                                <Button asChild size="sm">
                                    <Link href={`/appointments/${appointment.id}/consultation`}>
                                        <Stethoscope className="h-3.5 w-3.5" />
                                        Ir a consulta
                                    </Link>
                                </Button>
                            )}
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                    onOpenChange(false);
                                    onReschedule(appointment);
                                }}
                            >
                                <Clock className="h-3.5 w-3.5" />
                                Reprogramar
                            </Button>
                            {appointment.status === 'cancelled' && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        onOpenChange(false);
                                        onReassign(appointment);
                                    }}
                                >
                                    <CalendarPlus className="h-3.5 w-3.5" />
                                    Reasignar
                                </Button>
                            )}
                        </div>
                        {canDelete && (
                            <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-destructive hover:bg-red-50 hover:text-destructive"
                                onClick={() => {
                                    onOpenChange(false);
                                    onDelete(appointment);
                                }}
                                aria-label="Eliminar cita"
                            >
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
