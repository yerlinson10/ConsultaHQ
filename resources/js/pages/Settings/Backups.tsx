import { useState, type FormEvent } from 'react';
import { Head, useForm } from '@inertiajs/react';
import {
    AlertCircle,
    CheckCircle2,
    Download,
    FolderOpen,
    HardDriveDownload,
    RotateCcw,
    ShieldCheck,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SettingsLayout } from '@/layouts/SettingsLayout';

interface BackupItem {
    filename: string;
    size_bytes: number;
    created_at: string;
}

interface BackupStatus {
    backup_dir: string;
    default_backup_dir: string;
    is_custom_dir: boolean;
    last_backup_at: string | null;
    last_backup_filename: string | null;
    last_backup_size_bytes: number | null;
    max_backups: number;
    backups: BackupItem[];
}

interface BackupsPageProps {
    backup: BackupStatus;
}

interface CreateBackupResponse {
    message: string;
    filename: string;
    download_url: string;
    backup: BackupStatus;
}

declare global {
    interface Window {
        __TAURI__?: {
            dialog?: {
                open?: (options: {
                    directory?: boolean;
                    multiple?: boolean;
                    title?: string;
                }) => Promise<string | string[] | null>;
            };
        };
        __TAURI_INTERNALS__?: {
            invoke?: (
                cmd: string,
                args?: Record<string, unknown>,
            ) => Promise<unknown>;
        };
    }
}

function getCsrfToken(): string {
    const meta = document.querySelector<HTMLMetaElement>(
        'meta[name="csrf-token"]',
    );
    if (meta?.content) {
        return meta.content;
    }

    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}

function formatBytes(bytes: number | null): string {
    if (bytes === null || Number.isNaN(bytes) || bytes < 0) {
        return '—';
    }
    if (bytes < 1024) {
        return `${bytes} B`;
    }
    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateTime(iso: string | null): string {
    if (!iso) {
        return 'Sin respaldos registrados aún';
    }
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
        return iso;
    }
    return new Intl.DateTimeFormat('es-DO', {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(date);
}

export default function Backups({ backup: initialBackup }: BackupsPageProps) {
    const [status, setStatus] = useState<BackupStatus>(initialBackup);
    const [creating, setCreating] = useState(false);
    const [actionMessage, setActionMessage] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);

    const hasTauriPicker =
        typeof window !== 'undefined' &&
        (typeof window.__TAURI__?.dialog?.open === 'function' ||
            typeof window.__TAURI_INTERNALS__?.invoke === 'function');

    const settingsForm = useForm({
        backup_dir: initialBackup.backup_dir,
    });

    const handleCreateAndDownload = async () => {
        setCreating(true);
        setActionMessage(null);
        setActionError(null);

        try {
            const response = await fetch('/settings/backups', {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                    'X-Requested-With': 'XMLHttpRequest',
                },
            });

            const payload = (await response.json()) as Partial<CreateBackupResponse>;

            if (!response.ok || !payload.backup || !payload.download_url) {
                throw new Error(
                    payload.message ?? 'No se pudo generar el respaldo local.',
                );
            }

            setStatus(payload.backup);
            setActionMessage(
                `Respaldo ${payload.filename ?? ''} generado correctamente. Descargando archivo...`,
            );

            const link = document.createElement('a');
            link.href = payload.download_url;
            link.download = payload.filename ?? 'respaldo-consultahq.zip';
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (err) {
            setActionError(
                err instanceof Error
                    ? err.message
                    : 'Error inesperado al crear el respaldo.',
            );
        } finally {
            setCreating(false);
        }
    };

    const handlePickFolder = async () => {
        setActionError(null);
        try {
            let selected: unknown = null;
            if (typeof window.__TAURI__?.dialog?.open === 'function') {
                selected = await window.__TAURI__.dialog.open({
                    directory: true,
                    multiple: false,
                    title: 'Seleccionar carpeta de respaldos',
                });
            } else if (
                typeof window.__TAURI_INTERNALS__?.invoke === 'function'
            ) {
                selected = await window.__TAURI_INTERNALS__.invoke(
                    'plugin:dialog|open',
                    {
                        options: {
                            directory: true,
                            multiple: false,
                            title: 'Seleccionar carpeta de respaldos',
                        },
                    },
                );
            }

            if (typeof selected === 'string' && selected.trim() !== '') {
                settingsForm.setData('backup_dir', selected);
            }
        } catch {
            setActionError(
                'No se pudo abrir el selector nativo de carpetas. Puedes escribir la ruta manualmente.',
            );
        }
    };

    const handleSaveDirectory = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setActionMessage(null);
        setActionError(null);

        settingsForm.patch('/settings/backups/settings', {
            preserveScroll: true,
            onSuccess: () => {
                setStatus((prev) => ({
                    ...prev,
                    backup_dir:
                        settingsForm.data.backup_dir.trim() ||
                        prev.default_backup_dir,
                    is_custom_dir:
                        settingsForm.data.backup_dir.trim() !== '' &&
                        settingsForm.data.backup_dir.trim() !==
                            prev.default_backup_dir,
                }));
                setActionMessage('Carpeta de respaldos actualizada.');
            },
        });
    };

    const handleResetDirectory = () => {
        settingsForm.setData('backup_dir', '');
        settingsForm.patch('/settings/backups/settings', {
            preserveScroll: true,
            onSuccess: () => {
                setStatus((prev) => ({
                    ...prev,
                    backup_dir: prev.default_backup_dir,
                    is_custom_dir: false,
                }));
                settingsForm.setData('backup_dir', status.default_backup_dir);
                setActionMessage(
                    'Se restauró la carpeta de respaldos predeterminada.',
                );
            },
        });
    };

    return (
        <SettingsLayout wide>
            <Head title="Respaldos" />

            <div className="space-y-6">
                <Card>
                    <CardHeader className="gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <CardTitle className="flex items-center gap-2">
                                    <HardDriveDownload
                                        className="h-5 w-5 text-primary"
                                        aria-hidden="true"
                                    />
                                    Respaldos locales
                                </CardTitle>
                                <Badge variant="secondary">
                                    Retención: últimas {status.max_backups} copias
                                </Badge>
                            </div>
                            <CardDescription>
                                Cada archivo ZIP incluye una copia consistente de la base de datos SQLite y todos los documentos adjuntos, logos, firmas y PDFs almacenados.
                            </CardDescription>
                        </div>

                        <Button
                            type="button"
                            size="lg"
                            className="min-h-[44px] shrink-0 whitespace-nowrap"
                            loading={creating}
                            onClick={handleCreateAndDownload}
                        >
                            <Download className="h-4 w-4" aria-hidden="true" />
                            Crear y descargar respaldo ahora
                        </Button>
                    </CardHeader>

                    <CardContent className="space-y-4">
                        {actionMessage && (
                            <div
                                role="status"
                                className="flex items-start gap-2.5 rounded-lg border border-border bg-accent/50 px-4 py-3 text-sm text-foreground"
                            >
                                <CheckCircle2
                                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                                    aria-hidden="true"
                                />
                                <span>{actionMessage}</span>
                            </div>
                        )}

                        {actionError && (
                            <div
                                role="alert"
                                className="flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                            >
                                <AlertCircle
                                    className="mt-0.5 h-4 w-4 shrink-0"
                                    aria-hidden="true"
                                />
                                <span>{actionError}</span>
                            </div>
                        )}

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <div className="rounded-lg border border-border bg-muted/30 p-4">
                                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                    Último respaldo
                                </p>
                                <p className="mt-1.5 text-sm font-semibold text-foreground">
                                    {formatDateTime(status.last_backup_at)}
                                </p>
                                {status.last_backup_size_bytes !== null && (
                                    <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                                        Tamaño:{' '}
                                        {formatBytes(
                                            status.last_backup_size_bytes,
                                        )}
                                    </p>
                                )}
                            </div>

                            <div className="rounded-lg border border-border bg-muted/30 p-4">
                                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                    Copias guardadas
                                </p>
                                <p className="mt-1.5 text-sm font-semibold text-foreground tabular-nums">
                                    {status.backups.length} de{' '}
                                    {status.max_backups}
                                </p>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    Rotación automática al superar el límite
                                </p>
                            </div>

                            <div className="rounded-lg border border-border bg-muted/30 p-4">
                                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                    Protección de datos
                                </p>
                                <p className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                                    <ShieldCheck
                                        className="h-4 w-4 text-primary"
                                        aria-hidden="true"
                                    />
                                    Snapshot consistente
                                </p>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    SQLite VACUUM INTO + archivos locales
                                </p>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Carpeta de respaldos</CardTitle>
                        <CardDescription>
                            Elige dónde se guardarán las copias locales (por ejemplo, una carpeta sincronizada con OneDrive, Google Drive o un disco externo).
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form
                            onSubmit={handleSaveDirectory}
                            className="space-y-4"
                        >
                            <div className="space-y-2">
                                <Label htmlFor="backup_dir">
                                    Ruta de destino
                                </Label>
                                <div className="flex flex-col gap-2 sm:flex-row">
                                    <Input
                                        id="backup_dir"
                                        type="text"
                                        value={settingsForm.data.backup_dir}
                                        placeholder={status.default_backup_dir}
                                        aria-invalid={Boolean(
                                            settingsForm.errors.backup_dir,
                                        )}
                                        onChange={(event) =>
                                            settingsForm.setData(
                                                'backup_dir',
                                                event.target.value,
                                            )
                                        }
                                        className="min-h-[44px] flex-1 font-mono text-xs"
                                    />
                                    {hasTauriPicker && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            className="min-h-[44px] shrink-0 whitespace-nowrap"
                                            onClick={handlePickFolder}
                                        >
                                            <FolderOpen
                                                className="h-4 w-4"
                                                aria-hidden="true"
                                            />
                                            Elegir carpeta
                                        </Button>
                                    )}
                                </div>
                                {settingsForm.errors.backup_dir && (
                                    <p
                                        role="alert"
                                        className="text-xs text-destructive"
                                    >
                                        {settingsForm.errors.backup_dir}
                                    </p>
                                )}
                                <p className="text-xs text-muted-foreground">
                                    Ruta predeterminada:{' '}
                                    <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">
                                        {status.default_backup_dir}
                                    </code>
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <Button
                                    type="submit"
                                    className="min-h-[44px]"
                                    loading={settingsForm.processing}
                                >
                                    Guardar ruta
                                </Button>
                                {status.is_custom_dir && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="min-h-[44px]"
                                        disabled={settingsForm.processing}
                                        onClick={handleResetDirectory}
                                    >
                                        <RotateCcw
                                            className="h-4 w-4"
                                            aria-hidden="true"
                                        />
                                        Usar ruta predeterminada
                                    </Button>
                                )}
                            </div>
                        </form>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Copias recientes</CardTitle>
                        <CardDescription>
                            Archivos ZIP disponibles en la carpeta configurada.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {status.backups.length === 0 ? (
                            <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                                Todavía no hay copias en esta carpeta. Usa el botón{' '}
                                <strong className="font-semibold text-foreground">
                                    Crear y descargar respaldo ahora
                                </strong>{' '}
                                para generar la primera.
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead>
                                        <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                                            <th className="py-2.5 pr-4 font-medium">
                                                Archivo
                                            </th>
                                            <th className="py-2.5 pr-4 font-medium">
                                                Fecha
                                            </th>
                                            <th className="py-2.5 pr-4 font-medium text-right">
                                                Tamaño
                                            </th>
                                            <th className="py-2.5 text-right font-medium">
                                                Acción
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {status.backups.map((item) => (
                                            <tr key={item.filename}>
                                                <td className="py-3 pr-4 font-mono text-xs text-foreground">
                                                    {item.filename}
                                                </td>
                                                <td className="py-3 pr-4 text-muted-foreground whitespace-nowrap">
                                                    {formatDateTime(
                                                        item.created_at,
                                                    )}
                                                </td>
                                                <td className="py-3 pr-4 text-right text-muted-foreground tabular-nums whitespace-nowrap">
                                                    {formatBytes(
                                                        item.size_bytes,
                                                    )}
                                                </td>
                                                <td className="py-3 text-right">
                                                    <Button
                                                        asChild
                                                        variant="outline"
                                                        size="sm"
                                                        className="min-h-[36px] whitespace-nowrap"
                                                    >
                                                        <a
                                                            href={`/settings/backups/${encodeURIComponent(item.filename)}/download`}
                                                            download={
                                                                item.filename
                                                            }
                                                        >
                                                            <Download
                                                                className="h-3.5 w-3.5"
                                                                aria-hidden="true"
                                                            />
                                                            Descargar
                                                        </a>
                                                    </Button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </SettingsLayout>
    );
}
