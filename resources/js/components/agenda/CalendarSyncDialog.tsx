import { useState } from 'react';
import {
    Calendar,
    Check,
    Copy,
    Download,
    ExternalLink,
    RefreshCw,
    ShieldCheck,
    Unlink,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { CalendarSyncInfo } from '@/types';

interface CalendarSyncDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    syncInfo: CalendarSyncInfo;
    onSyncInfoChange: (next: CalendarSyncInfo) => void;
}

function getCsrfToken(): string {
    return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';
}

function GoogleCalendarMark() {
    return (
        <span
            aria-hidden="true"
            className="inline-flex h-5 w-5 items-center justify-center rounded bg-blue-50 text-[11px] font-bold text-blue-600 ring-1 ring-blue-200"
        >
            G
        </span>
    );
}

function AppleCalendarMark() {
    return (
        <span
            aria-hidden="true"
            className="inline-flex h-5 w-5 items-center justify-center rounded bg-slate-900 text-white"
        >
            <Calendar className="h-3 w-3" />
        </span>
    );
}

export function CalendarSyncDialog({
    open,
    onOpenChange,
    syncInfo,
    onSyncInfoChange,
}: CalendarSyncDialogProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    const handleGenerate = async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await fetch('/agenda/calendar-sync/token', {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
            });
            if (!response.ok) {
                throw new Error('No se pudo generar el enlace de sincronización.');
            }
            const data = (await response.json()) as CalendarSyncInfo;
            onSyncInfoChange(data);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Error de conexión.');
        } finally {
            setLoading(false);
        }
    };

    const handleRevoke = async () => {
        if (
            !window.confirm(
                '¿Desactivar la sincronización? Google Calendar y Apple Calendar dejarán de actualizarse hasta que generes un enlace nuevo.',
            )
        ) {
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const response = await fetch('/agenda/calendar-sync/token', {
                method: 'DELETE',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
            });
            if (!response.ok) {
                throw new Error('No se pudo desactivar el enlace.');
            }
            const data = (await response.json()) as CalendarSyncInfo;
            onSyncInfoChange(data);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Error de conexión.');
        } finally {
            setLoading(false);
        }
    };

    const handleCopy = async () => {
        if (!syncInfo.feed_url) return;
        try {
            await navigator.clipboard.writeText(syncInfo.feed_url);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2200);
        } catch {
            setError('No se pudo copiar automáticamente. Selecciona y copia el enlace manualmente.');
        }
    };

    const googleAddByUrl = 'https://calendar.google.com/calendar/u/0/r/settings/addbyurl';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-xl">
                <DialogHeader>
                    <div className="flex items-center gap-2.5">
                        <DialogTitle>Sincronizar calendario</DialogTitle>
                        <Badge variant={syncInfo.enabled ? 'clinical' : 'secondary'}>
                            {syncInfo.enabled ? 'Activo' : 'Sin activar'}
                        </Badge>
                    </div>
                    <DialogDescription>
                        Conecta tu agenda con Google Calendar y Apple Calendar mediante un feed privado iCalendar (.ics) que se actualiza automáticamente.
                    </DialogDescription>
                </DialogHeader>

                {error && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                        {error}
                    </div>
                )}

                {!syncInfo.enabled ? (
                    <div className="space-y-4 rounded-xl border border-dashed border-border bg-background/70 p-5 text-center">
                        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-accent text-primary">
                            <Calendar className="h-5 w-5" />
                        </div>
                        <div className="space-y-1">
                            <p className="text-sm font-semibold text-foreground">
                                Activa tu enlace privado de calendario
                            </p>
                            <p className="mx-auto max-w-sm text-xs text-muted-foreground">
                                Generaremos una URL segura única para que puedas suscribirte desde Google Calendar, Mac, iPhone o iPad sin exponer datos clínicos sensibles.
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground">
                                <GoogleCalendarMark /> Google Calendar
                            </span>
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground">
                                <AppleCalendarMark /> Apple Calendar
                            </span>
                        </div>
                        <Button type="button" onClick={handleGenerate} disabled={loading}>
                            {loading ? 'Generando enlace...' : 'Activar sincronización'}
                        </Button>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {/* Private URL Bar */}
                        <div className="space-y-1.5">
                            <p className="text-xs font-medium text-foreground">
                                Enlace privado de suscripción (iCal / .ics)
                            </p>
                            <div className="flex items-center gap-2">
                                <input
                                    type="text"
                                    readOnly
                                    value={syncInfo.feed_url ?? ''}
                                    aria-label="URL del feed de calendario"
                                    onFocus={(e) => e.currentTarget.select()}
                                    className="h-9 min-w-0 flex-1 rounded-md border border-input bg-muted/60 px-3 font-mono text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                                />
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={handleCopy}
                                    className="shrink-0"
                                >
                                    {copied ? (
                                        <>
                                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                                            Copiado
                                        </>
                                    ) : (
                                        <>
                                            <Copy className="h-3.5 w-3.5" />
                                            Copiar
                                        </>
                                    )}
                                </Button>
                            </div>
                        </div>

                        {/* Platform Tabs */}
                        <Tabs defaultValue="google" className="w-full">
                            <TabsList className="grid w-full grid-cols-2">
                                <TabsTrigger value="google" className="gap-2">
                                    <GoogleCalendarMark />
                                    Google Calendar
                                </TabsTrigger>
                                <TabsTrigger value="apple" className="gap-2">
                                    <AppleCalendarMark />
                                    Apple Calendar
                                </TabsTrigger>
                            </TabsList>

                            <TabsContent value="google" className="mt-3 space-y-3">
                                <div className="rounded-lg border border-border bg-background/60 p-3.5 text-xs text-muted-foreground space-y-2">
                                    <p className="font-semibold text-foreground">
                                        Cómo conectar con Google Calendar:
                                    </p>
                                    <ol className="list-decimal space-y-1 pl-4">
                                        <li>
                                            Copia el enlace privado de arriba con el botón{' '}
                                            <strong className="text-foreground">Copiar</strong>.
                                        </li>
                                        <li>
                                            Abre{' '}
                                            <strong className="text-foreground">
                                                Google Calendar → Añadir por URL
                                            </strong>
                                            .
                                        </li>
                                        <li>
                                            Pega la URL y pulsa{' '}
                                            <strong className="text-foreground">
                                                Añadir calendario
                                            </strong>
                                            .
                                        </li>
                                    </ol>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <Button type="button" size="sm" onClick={handleCopy} variant="outline">
                                        {copied ? (
                                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                                        ) : (
                                            <Copy className="h-3.5 w-3.5" />
                                        )}
                                        {copied ? 'URL copiada' : 'Copiar URL'}
                                    </Button>
                                    <Button asChild size="sm">
                                        <a href={googleAddByUrl} target="_blank" rel="noopener noreferrer">
                                            <ExternalLink className="h-3.5 w-3.5" />
                                            Abrir Google Calendar
                                        </a>
                                    </Button>
                                </div>
                            </TabsContent>

                            <TabsContent value="apple" className="mt-3 space-y-3">
                                <div className="rounded-lg border border-border bg-background/60 p-3.5 text-xs text-muted-foreground space-y-2">
                                    <p className="font-semibold text-foreground">
                                        Cómo conectar con Mac, iPhone o iPad:
                                    </p>
                                    <ol className="list-decimal space-y-1 pl-4">
                                        <li>
                                            Pulsa{' '}
                                            <strong className="text-foreground">
                                                Suscribirse en Apple Calendar
                                            </strong>{' '}
                                            para abrir la app automáticamente.
                                        </li>
                                        <li>
                                            O en Mac: <strong className="text-foreground">Archivo → Nueva suscripción de calendario</strong> y pega el enlace.
                                        </li>
                                        <li>
                                            Elige frecuencia de actualización (recomendado:{' '}
                                            <strong className="text-foreground">cada 15 min</strong>).
                                        </li>
                                    </ol>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {syncInfo.webcal_url && (
                                        <Button asChild size="sm">
                                            <a href={syncInfo.webcal_url}>
                                                <Calendar className="h-3.5 w-3.5" />
                                                Suscribirse en Apple Calendar
                                            </a>
                                        </Button>
                                    )}
                                    {syncInfo.feed_url && (
                                        <Button asChild size="sm" variant="outline">
                                            <a href={syncInfo.feed_url} download="agenda-consultahq.ics">
                                                <Download className="h-3.5 w-3.5" />
                                                Descargar .ics
                                            </a>
                                        </Button>
                                    )}
                                </div>
                            </TabsContent>
                        </Tabs>

                        {/* Security & Footer */}
                        <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/40 p-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex items-start gap-2 text-[11px] text-muted-foreground">
                                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                                <span>
                                    Sincronización unidireccional segura. Solo incluye nombre, médico, motivo y estado (sin historia clínica).
                                </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    className="h-8 text-xs"
                                    disabled={loading}
                                    onClick={handleGenerate}
                                >
                                    <RefreshCw className="h-3.5 w-3.5" />
                                    Regenerar
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    className="h-8 text-xs text-destructive hover:bg-red-50 hover:text-destructive"
                                    disabled={loading}
                                    onClick={handleRevoke}
                                >
                                    <Unlink className="h-3.5 w-3.5" />
                                    Desactivar
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
