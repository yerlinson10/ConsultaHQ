import { useEffect, useState } from 'react';
import { router } from '@inertiajs/react';
import { AlertTriangle, ArrowRight, Clock, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { AgendaAppointment } from '@/types';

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
            containerClass: 'border-red-300 bg-red-50/70',
            timerClass: 'bg-red-600 text-white',
            badgeText: 'Demora crítica',
        };
    }

    if (minutes >= 20) {
        return {
            containerClass: 'border-amber-300 bg-amber-50/80',
            timerClass: 'bg-amber-500 text-white',
            badgeText: 'Atención pronto',
        };
    }

    return {
        containerClass: 'border-border bg-card',
        timerClass: 'bg-teal-100 text-teal-800',
        badgeText: 'En tiempo',
    };
}

export function WaitingRoomPanel({ entries }: WaitingRoomPanelProps) {
    const [nowMs, setNowMs] = useState(() => Date.now());

    useEffect(() => {
        const timer = window.setInterval(() => {
            setNowMs(Date.now());
        }, 15000);
        return () => window.clearInterval(timer);
    }, []);

    const moveToConsultation = (appointmentId: number) => {
        router.patch(
            `/appointments/${appointmentId}/status`,
            { status: 'in_consultation' },
            { preserveScroll: true },
        );
    };

    return (
        <Card className="lg:sticky lg:top-20">
            <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2 text-base">
                        <Clock className="h-4 w-4 text-amber-600" />
                        En sala de espera
                    </CardTitle>
                    <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-amber-100 px-2 text-xs font-semibold text-amber-900">
                        {entries.length}
                    </span>
                </div>
                <CardDescription>
                    Cronómetro en vivo desde el check-in. Ámbar &ge; 20 min, rojo &ge; 30 min.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
                {entries.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-8 text-center">
                        <Users className="h-7 w-7 text-muted-foreground" />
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
                                        <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-foreground">
                                            <span className="truncate">{entry.patient_name}</span>
                                            {entry.patient_has_allergies && (
                                                <AlertTriangle
                                                    className="h-3.5 w-3.5 shrink-0 text-red-600"
                                                    aria-label="Tiene alergias registradas"
                                                />
                                            )}
                                        </p>
                                        <p className="truncate text-xs text-muted-foreground">
                                            {entry.doctor_name}
                                        </p>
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
                                    <span>{tone.badgeText}</span>
                                </div>

                                <Button
                                    type="button"
                                    size="sm"
                                    className="w-full"
                                    onClick={() => moveToConsultation(entry.id)}
                                >
                                    Pasar a consulta
                                    <ArrowRight className="h-3.5 w-3.5" />
                                </Button>
                            </div>
                        );
                    })
                )}
            </CardContent>
        </Card>
    );
}
