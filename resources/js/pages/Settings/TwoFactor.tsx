import { useState, type FormEvent } from 'react';
import { Head, useForm, usePage } from '@inertiajs/react';
import {
    Check,
    Copy,
    Download,
    Eye,
    KeyRound,
    RefreshCw,
    ShieldAlert,
    ShieldCheck,
    ShieldOff,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SettingsLayout } from '@/layouts/SettingsLayout';
import type { SharedPageProps } from '@/types';

interface TwoFactorState {
    enabled: boolean;
    pending_confirmation: boolean;
    confirmed_at: string | null;
    qr_code_svg: string | null;
    manual_secret: string | null;
    recovery_codes_count?: number;
    recovery_codes_revealed?: boolean;
    recovery_codes: string[];
}

interface TwoFactorProps {
    twoFactor: TwoFactorState;
}

export default function TwoFactor({ twoFactor }: TwoFactorProps) {
    const { app } = usePage<SharedPageProps>().props;
    const isDesktop = Boolean(app?.is_desktop);
    const [copiedSecret, setCopiedSecret] = useState(false);
    const [copiedCodes, setCopiedCodes] = useState(false);
    const [clipboardError, setClipboardError] = useState<string | null>(null);
    const [activeAction, setActiveAction] = useState<
        'none' | 'enable' | 'disable' | 'regenerate' | 'reveal'
    >('none');

    const enableForm = useForm({ current_password: '' });
    const confirmForm = useForm({ code: '' });
    const revealForm = useForm({ current_password: '' });
    const regenerateForm = useForm({ current_password: '' });
    const disableForm = useForm({ current_password: '' });

    const codesCount = twoFactor.recovery_codes_count ?? twoFactor.recovery_codes.length;
    const codesVisible =
        Boolean(twoFactor.recovery_codes_revealed) && twoFactor.recovery_codes.length > 0;

    const handleEnable = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        enableForm.post('/settings/two-factor', {
            preserveScroll: true,
            onSuccess: () => {
                enableForm.reset();
                setActiveAction('none');
            },
        });
    };

    const handleConfirm = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        confirmForm.post('/settings/two-factor/confirm', {
            preserveScroll: true,
            onSuccess: () => {
                confirmForm.reset();
            },
        });
    };

    const handleReveal = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        revealForm.post('/settings/two-factor/reveal-recovery-codes', {
            preserveScroll: true,
            onSuccess: () => {
                revealForm.reset();
                setActiveAction('none');
            },
        });
    };

    const handleRegenerate = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        regenerateForm.post('/settings/two-factor/recovery-codes', {
            preserveScroll: true,
            onSuccess: () => {
                regenerateForm.reset();
                setActiveAction('none');
            },
        });
    };

    const handleDisable = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        disableForm.delete('/settings/two-factor', {
            preserveScroll: true,
            onSuccess: () => {
                disableForm.reset();
                setActiveAction('none');
            },
        });
    };

    const copyText = async (text: string, onDone: () => void) => {
        setClipboardError(null);
        try {
            await navigator.clipboard.writeText(text);
            onDone();
        } catch {
            setClipboardError(
                'No se pudo copiar automáticamente al portapapeles. Selecciona el texto y cópialo manualmente.',
            );
        }
    };

    const downloadRecoveryCodes = () => {
        const content = [
            'ConsultaHQ — Códigos de recuperación 2FA',
            'Guarda estos códigos en un lugar seguro. Cada código es de un solo uso.',
            '',
            ...twoFactor.recovery_codes,
        ].join('\n');

        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'consultahq-codigos-recuperacion-2fa.txt';
        link.click();
        URL.revokeObjectURL(url);
    };

    return (
        <SettingsLayout>
            <Head title="Verificación en dos pasos — Configuración" />

            <div className="space-y-6">
                <Card>
                    <CardHeader>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1">
                                <CardTitle className="flex items-center gap-2">
                                    <ShieldCheck className="h-4 w-4 text-primary" />
                                    Verificación en dos pasos (2FA)
                                </CardTitle>
                                <CardDescription>
                                    Añade una capa adicional de seguridad solicitando un código temporal desde una app autenticadora al iniciar sesión.
                                </CardDescription>
                            </div>
                            <Badge variant={twoFactor.enabled ? 'clinical' : 'operational'}>
                                {twoFactor.enabled
                                    ? 'Activada'
                                    : twoFactor.pending_confirmation
                                      ? 'Pendiente de confirmación'
                                      : 'Desactivada'}
                            </Badge>
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {clipboardError && (
                            <p
                                role="status"
                                className="rounded-lg border px-3 py-2 text-xs"
                                style={{
                                    borderColor: 'var(--status-pending-border)',
                                    backgroundColor: 'var(--status-pending-bg)',
                                    color: 'var(--status-pending-fg)',
                                }}
                            >
                                {clipboardError}
                            </p>
                        )}

                        {/* State 1: Disabled */}
                        {!twoFactor.enabled && !twoFactor.pending_confirmation && (
                            <div className="space-y-4">
                                {isDesktop && (
                                    <div
                                        role="note"
                                        className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground"
                                    >
                                        En modo escritorio local, la verificación en dos pasos es{' '}
                                        <strong className="font-semibold text-foreground">
                                            opcional
                                        </strong>
                                        . Puedes usar la aplicación normalmente sin activarla o habilitarla aquí si deseas una capa adicional de seguridad.
                                    </div>
                                )}
                                <p className="text-sm text-muted-foreground">
                                    Compatible con Google Authenticator, Authy, 1Password, Microsoft Authenticator y cualquier app TOTP estándar.
                                </p>

                                {activeAction !== 'enable' ? (
                                    <Button type="button" onClick={() => setActiveAction('enable')}>
                                        <ShieldCheck className="h-4 w-4" />
                                        Activar verificación en dos pasos
                                    </Button>
                                ) : (
                                    <form
                                        onSubmit={handleEnable}
                                        className="space-y-4 rounded-lg border border-border bg-muted/40 p-4"
                                    >
                                        <div className="space-y-1.5">
                                            <Label htmlFor="enable_password">
                                                Confirma tu contraseña actual para comenzar
                                            </Label>
                                            <Input
                                                id="enable_password"
                                                type="password"
                                                autoComplete="current-password"
                                                required
                                                value={enableForm.data.current_password}
                                                aria-invalid={Boolean(
                                                    enableForm.errors.current_password,
                                                )}
                                                onChange={(e) =>
                                                    enableForm.setData(
                                                        'current_password',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                            {enableForm.errors.current_password && (
                                                <p className="text-xs text-destructive">
                                                    {enableForm.errors.current_password}
                                                </p>
                                            )}
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            <Button type="submit" loading={enableForm.processing}>
                                                Continuar
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() => {
                                                    setActiveAction('none');
                                                    enableForm.reset();
                                                }}
                                            >
                                                Cancelar
                                            </Button>
                                        </div>
                                    </form>
                                )}
                            </div>
                        )}

                        {/* State 2: Pending QR confirmation */}
                        {twoFactor.pending_confirmation && (
                            <div className="space-y-6">
                                <div className="space-y-4 rounded-lg border border-border bg-muted/40 p-4">
                                    <p className="text-sm font-medium text-foreground">
                                        1. Escanea este código QR con tu app autenticadora
                                    </p>

                                    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                                        {twoFactor.qr_code_svg && (
                                            <div
                                                role="img"
                                                aria-label="Código QR para configurar la app autenticadora"
                                                className="inline-flex h-48 w-48 shrink-0 items-center justify-center rounded-xl border border-border bg-white p-3 shadow-xs"
                                                dangerouslySetInnerHTML={{
                                                    __html: twoFactor.qr_code_svg,
                                                }}
                                            />
                                        )}

                                        {twoFactor.manual_secret && (
                                            <div className="min-w-0 flex-1 space-y-2">
                                                <p className="text-xs text-muted-foreground">
                                                    Si no puedes escanear el QR, ingresa esta clave manualmente:
                                                </p>
                                                <div className="flex items-center gap-2">
                                                    <code className="block flex-1 truncate rounded-md border border-border bg-card px-3 py-2 font-mono text-xs tracking-wider text-foreground">
                                                        {twoFactor.manual_secret}
                                                    </code>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() =>
                                                            void copyText(
                                                                twoFactor.manual_secret!,
                                                                () => {
                                                                    setCopiedSecret(true);
                                                                    setTimeout(
                                                                        () => setCopiedSecret(false),
                                                                        2000,
                                                                    );
                                                                },
                                                            )
                                                        }
                                                    >
                                                        {copiedSecret ? (
                                                            <>
                                                                <Check className="h-3.5 w-3.5" />
                                                                Copiada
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
                                        )}
                                    </div>
                                </div>

                                <form onSubmit={handleConfirm} className="space-y-4">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="totp_code">
                                            2. Ingresa el código de 6 dígitos generado por la app
                                        </Label>
                                        <Input
                                            id="totp_code"
                                            type="text"
                                            inputMode="numeric"
                                            autoComplete="one-time-code"
                                            maxLength={6}
                                            required
                                            placeholder="000000"
                                            value={confirmForm.data.code}
                                            aria-invalid={Boolean(confirmForm.errors.code)}
                                            onChange={(e) =>
                                                confirmForm.setData(
                                                    'code',
                                                    e.target.value.replace(/\D/g, '').slice(0, 6),
                                                )
                                            }
                                            className="max-w-xs font-mono text-base tracking-[0.35em] tabular-nums"
                                        />
                                        {confirmForm.errors.code && (
                                            <p className="text-xs text-destructive">
                                                {confirmForm.errors.code}
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap gap-2">
                                        <Button type="submit" loading={confirmForm.processing}>
                                            <ShieldCheck className="h-4 w-4" />
                                            Confirmar y activar
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            onClick={() => setActiveAction('disable')}
                                        >
                                            Cancelar configuración
                                        </Button>
                                    </div>
                                </form>

                                {activeAction === 'disable' && (
                                    <form
                                        onSubmit={handleDisable}
                                        className="space-y-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4"
                                    >
                                        <Label htmlFor="cancel_setup_password">
                                            Confirma tu contraseña para cancelar la configuración
                                        </Label>
                                        <Input
                                            id="cancel_setup_password"
                                            type="password"
                                            required
                                            value={disableForm.data.current_password}
                                            onChange={(e) =>
                                                disableForm.setData(
                                                    'current_password',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                        {disableForm.errors.current_password && (
                                            <p className="text-xs text-destructive">
                                                {disableForm.errors.current_password}
                                            </p>
                                        )}
                                        <div className="flex gap-2">
                                            <Button
                                                type="submit"
                                                variant="destructive"
                                                size="sm"
                                                loading={disableForm.processing}
                                            >
                                                Descartar configuración
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => setActiveAction('none')}
                                            >
                                                Volver
                                            </Button>
                                        </div>
                                    </form>
                                )}
                            </div>
                        )}

                        {/* State 3: Enabled */}
                        {twoFactor.enabled && (
                            <div className="space-y-6">
                                <div
                                    className="flex items-start gap-3 rounded-lg border p-4 text-sm"
                                    style={{
                                        borderColor: 'var(--status-paid-border)',
                                        backgroundColor: 'var(--status-paid-bg)',
                                        color: 'var(--status-paid-fg)',
                                    }}
                                >
                                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                                    <div>
                                        <p className="font-medium">
                                            Tu cuenta está protegida con verificación en dos pasos.
                                        </p>
                                        {twoFactor.confirmed_at && (
                                            <p className="mt-0.5 text-xs tabular-nums opacity-85">
                                                Activada el{' '}
                                                {new Date(twoFactor.confirmed_at).toLocaleString(
                                                    'es-DO',
                                                )}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* Recovery Codes */}
                                <div className="space-y-3 rounded-lg border border-border p-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="space-y-0.5">
                                            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                                                <KeyRound className="h-4 w-4 text-primary" />
                                                Códigos de recuperación ({codesCount})
                                            </h3>
                                            <p className="text-xs text-muted-foreground">
                                                Úsalos si pierdes acceso a tu teléfono. Por seguridad, requieren confirmar tu contraseña para visualizarlos.
                                            </p>
                                        </div>
                                        {!codesVisible && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => setActiveAction('reveal')}
                                            >
                                                <Eye className="h-3.5 w-3.5" />
                                                Revelar códigos
                                            </Button>
                                        )}
                                    </div>

                                    {activeAction === 'reveal' && !codesVisible && (
                                        <form
                                            onSubmit={handleReveal}
                                            className="space-y-3 rounded-lg border border-border bg-muted/40 p-3.5"
                                        >
                                            <Label htmlFor="reveal_password">
                                                Confirma tu contraseña actual para desbloquear los códigos por 5 minutos
                                            </Label>
                                            <Input
                                                id="reveal_password"
                                                type="password"
                                                autoComplete="current-password"
                                                required
                                                value={revealForm.data.current_password}
                                                onChange={(e) =>
                                                    revealForm.setData(
                                                        'current_password',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                            {revealForm.errors.current_password && (
                                                <p className="text-xs text-destructive">
                                                    {revealForm.errors.current_password}
                                                </p>
                                            )}
                                            <div className="flex gap-2">
                                                <Button
                                                    type="submit"
                                                    size="sm"
                                                    loading={revealForm.processing}
                                                >
                                                    Mostrar códigos
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => {
                                                        setActiveAction('none');
                                                        revealForm.reset();
                                                    }}
                                                >
                                                    Cancelar
                                                </Button>
                                            </div>
                                        </form>
                                    )}

                                    {codesVisible && (
                                        <div className="space-y-3 pt-2">
                                            <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-muted/50 p-3 font-mono text-xs sm:grid-cols-4">
                                                {twoFactor.recovery_codes.map((code) => (
                                                    <span
                                                        key={code}
                                                        className="rounded border border-border/60 bg-card px-2 py-1.5 text-center text-foreground"
                                                    >
                                                        {code}
                                                    </span>
                                                ))}
                                            </div>
                                            <div className="flex flex-wrap gap-2">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() =>
                                                        void copyText(
                                                            twoFactor.recovery_codes.join('\n'),
                                                            () => {
                                                                setCopiedCodes(true);
                                                                setTimeout(
                                                                    () => setCopiedCodes(false),
                                                                    2000,
                                                                );
                                                            },
                                                        )
                                                    }
                                                >
                                                    {copiedCodes ? (
                                                        <>
                                                            <Check className="h-3.5 w-3.5" />
                                                            Copiados
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Copy className="h-3.5 w-3.5" />
                                                            Copiar todos
                                                        </>
                                                    )}
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={downloadRecoveryCodes}
                                                >
                                                    <Download className="h-3.5 w-3.5" />
                                                    Descargar .txt
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => setActiveAction('regenerate')}
                                                >
                                                    <RefreshCw className="h-3.5 w-3.5" />
                                                    Regenerar códigos
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {activeAction === 'regenerate' && (
                                    <form
                                        onSubmit={handleRegenerate}
                                        className="space-y-3 rounded-lg border border-border bg-muted/40 p-4"
                                    >
                                        <Label htmlFor="regenerate_password">
                                            Confirma tu contraseña actual para regenerar los códigos
                                        </Label>
                                        <Input
                                            id="regenerate_password"
                                            type="password"
                                            required
                                            value={regenerateForm.data.current_password}
                                            onChange={(e) =>
                                                regenerateForm.setData(
                                                    'current_password',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                        {regenerateForm.errors.current_password && (
                                            <p className="text-xs text-destructive">
                                                {regenerateForm.errors.current_password}
                                            </p>
                                        )}
                                        <div className="flex gap-2">
                                            <Button
                                                type="submit"
                                                size="sm"
                                                loading={regenerateForm.processing}
                                            >
                                                Regenerar ahora
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => {
                                                    setActiveAction('none');
                                                    regenerateForm.reset();
                                                }}
                                            >
                                                Cancelar
                                            </Button>
                                        </div>
                                    </form>
                                )}

                                {/* Disable 2FA */}
                                <div className="border-t border-border pt-4">
                                    {activeAction !== 'disable' ? (
                                        <Button
                                            type="button"
                                            variant="destructive"
                                            onClick={() => setActiveAction('disable')}
                                        >
                                            <ShieldOff className="h-4 w-4" />
                                            Desactivar verificación en dos pasos
                                        </Button>
                                    ) : (
                                        <form
                                            onSubmit={handleDisable}
                                            className="space-y-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4"
                                        >
                                            <div className="flex items-center gap-2 text-sm font-medium text-destructive">
                                                <ShieldAlert className="h-4 w-4" />
                                                Desactivar verificación en dos pasos
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="disable_password">
                                                    Confirma tu contraseña actual
                                                </Label>
                                                <Input
                                                    id="disable_password"
                                                    type="password"
                                                    required
                                                    value={disableForm.data.current_password}
                                                    onChange={(e) =>
                                                        disableForm.setData(
                                                            'current_password',
                                                            e.target.value,
                                                        )
                                                    }
                                                />
                                                {disableForm.errors.current_password && (
                                                    <p className="text-xs text-destructive">
                                                        {disableForm.errors.current_password}
                                                    </p>
                                                )}
                                            </div>
                                            <div className="flex gap-2">
                                                <Button
                                                    type="submit"
                                                    variant="destructive"
                                                    size="sm"
                                                    loading={disableForm.processing}
                                                >
                                                    Confirmar desactivación
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => {
                                                        setActiveAction('none');
                                                        disableForm.reset();
                                                    }}
                                                >
                                                    Cancelar
                                                </Button>
                                            </div>
                                        </form>
                                    )}
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </SettingsLayout>
    );
}
