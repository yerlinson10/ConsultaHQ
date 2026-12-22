import { useEffect, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { AlertTriangle, ArrowRight, Clock, Stethoscope, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { AgendaAppointment, SharedPageProps } from '@/types';

interface WaitingRoomPanelProps {
    entries: AgendaAppointment[];
}

function getMinutesWaiting(arrivedAt: string | null, fallbackAt: string, nowMs: number): number {
    const ref = arrivedAt ?? fallbackAt;
    const startMs = new Date(ref).getTime();
    if (Number.isNaN(startMs)) return 0;
    return Math.max(0, Math.floor((nowMs - startMs) / 60000));
}

function getWaitTone(minutes: number): {
    containerClass: string;
    timerClass: string;
    badgeText: string;
} {
    if (minutes >= 30) {
        return {
            containerClass: 'border-status-void-border bg-status-void-bg',
            timerClass: 'bg-destructive text-destructive-foreground',
            badgeText: 'Demora crítica',
        };
    }

    if (minutes >= 20) {
        return {
            containerClass: 'border-status-pending-border bg-status-pending-bg',
            timerClass: 'border border-status-pending-border bg-card text-status-pending-fg',
            badgeText: 'Atención pronto',
        };
    }

    return {
        containerClass: 'border-border bg-card',
        timerClass: 'border border-status-paid-border bg-status-paid-bg text-status-paid-fg',
        badgeText: 'En tiempo',
    };
}

export function WaitingRoomPanel({ entries }: WaitingRoomPanelProps) {
    const { auth } = usePage<SharedPageProps>().props;
    const isClinical = Boolean(auth.user?.can_access_clinical);
    const [nowMs, setNowMs] = useState(() => Date.now());
    const [busyId, setBusyId] = useState<number | null>(null);

    useEffect(() => {
        const timer = window.setInterval(() => {
            setNowMs(Date.now());
        }, 15000);
        return () => window.clearInterval(timer);
    }, []);

    const moveToConsultation = (appointmentId: number, openWorkspace: boolean) => {
        setBusyId(appointmentId);
        router.patch(
            `/appointments/${appointmentId}/status`,
            { status: 'in_consultation' },
            {
                preserveScroll: true,
                onSuccess: () => {
                    if (openWorkspace) {
                        router.visit(`/appointments/${appointmentId}/consultation`);
                    }
                },
                onFinish: () => setBusyId(null),
            },
        );
    };

    return (
        <Card className="lg:sticky lg:top-0">
            <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2 text-base">
                        <Clock className="h-4 w-4 text-status-pending-fg" aria-hidden="true" />
                        En sala de espera
                    </CardTitle>
                    <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full border border-status-pending-border bg-status-pending-bg px-2 text-xs font-semibold tabular-nums text-status-pending-fg">
                        {entries.length}
                    </span>
                </div>
                <CardDescription>
                    Sincronización en vivo. Ámbar &ge; 20 min, rojo &ge; 30 min.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
                {entries.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-8 text-center">
                        <Users className="h-7 w-7 text-muted-foreground" aria-hidden="true" />
                        <p className="mt-2 text-sm font-medium text-foreground">
                            Sala despejada
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Los pacientes con check-in aparecerán aquí.
                        </p>
                    </div>
                ) : (
                    entries.map((entry) => {
                        const minutes = getMinutesWaiting(
                            entry.waiting_room_arrived_at,
                            entry.scheduled_at,
                            nowMs,
                        );
                        const tone = getWaitTone(minutes);

                        return (
                            <div
                                key={entry.id}
                                className={cn(
                                    'space-y-2.5 rounded-lg border p-3 transition-colors',
                                    tone.containerClass,
                                )}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                            <Link
                                                href={`/patients/${entry.patient_id}`}
                                                className="truncate text-sm font-semibold text-foreground hover:text-primary hover:underline"
                                            >
                                                {entry.patient_name}
                                            </Link>
                                            {entry.patient_has_allergies && (
                                                <AlertTriangle
                                                    className="h-3.5 w-3.5 shrink-0 text-status-void-fg"
                                                    aria-label={
                                                        entry.patient_allergies?.length
                                                            ? `Alergias: ${entry.patient_allergies.join(', ')}`
                                                            : 'Tiene alergias registradas'
                                                    }
                                                />
                                            )}
                                        </div>
                                        <p className="truncate text-xs text-muted-foreground">
                                            {entry.doctor_name}
                                        </p>
                                        {entry.patient_allergies && entry.patient_allergies.length > 0 && (
                                            <p className="mt-0.5 truncate text-[11px] font-medium text-status-void-fg">
                                                Alergias: {entry.patient_allergies.join(', ')}
                                            </p>
                                        )}
                                    </div>
                                    <span
                                        className={cn(
                                            'shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
                                            tone.timerClass,
                                        )}
                                    >
                                        {minutes} min
                                    </span>
                                </div>

                                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                                    <span>{minutes} min esperando</span>
                                    <span className="font-medium">{tone.badgeText}</span>
                                </div>

                                <Button
                                    type="button"
                                    size="sm"
                                    className="w-full"
                                    loading={busyId === entry.id}
                                    onClick={() => moveToConsultation(entry.id, isClinical)}
                                >
                                    {isClinical ? (
                                        <>
                                            <Stethoscope className="h-3.5 w-3.5" />
                                            Iniciar consulta
                                        </>
                                    ) : (
                                        <>
                                            Pasar a consulta
                                            <ArrowRight className="h-3.5 w-3.5" />
                                        </>
                                    )}
                                </Button>
                            </div>
                        );
                    })
                )}
            </CardContent>
        </Card>
    );
}
