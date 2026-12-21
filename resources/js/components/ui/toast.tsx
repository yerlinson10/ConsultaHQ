import { useEffect, useState, useSyncExternalStore } from 'react';
import {
    AlertCircle,
    AlertTriangle,
    CheckCircle2,
    Info,
    X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastOptions {
    title?: string;
    duration?: number;
}

export interface ToastItem {
    id: number;
    variant: ToastVariant;
    message: string;
    title?: string;
    duration: number;
}

const MAX_TOASTS = 5;
const DEFAULT_DURATIONS: Record<ToastVariant, number> = {
    success: 4500,
    info: 4500,
    warning: 6000,
    error: 6500,
};

let nextId = 1;
let toasts: ToastItem[] = [];
const listeners = new Set<() => void>();

function emit() {
    for (const listener of listeners) {
        listener();
    }
}

function addToast(variant: ToastVariant, message: string, options?: ToastOptions): number {
    const trimmed = message.trim();
    if (!trimmed) return -1;

    const id = nextId++;
    const item: ToastItem = {
        id,
        variant,
        message: trimmed,
        title: options?.title,
        duration: options?.duration ?? DEFAULT_DURATIONS[variant],
    };

    toasts = [item, ...toasts].slice(0, MAX_TOASTS);
    emit();
    return id;
}

function dismissToast(id: number) {
    const next = toasts.filter((t) => t.id !== id);
    if (next.length !== toasts.length) {
        toasts = next;
        emit();
    }
}

export const toast = {
    success: (message: string, options?: ToastOptions) => addToast('success', message, options),
    error: (message: string, options?: ToastOptions) => addToast('error', message, options),
    warning: (message: string, options?: ToastOptions) => addToast('warning', message, options),
    info: (message: string, options?: ToastOptions) => addToast('info', message, options),
    dismiss: dismissToast,
};

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

function getSnapshot() {
    return toasts;
}

const VARIANT_CONFIG: Record<
    ToastVariant,
    {
        icon: typeof CheckCircle2;
        containerClass: string;
        iconClass: string;
        role: 'status' | 'alert';
        ariaLive: 'polite' | 'assertive';
    }
> = {
    success: {
        icon: CheckCircle2,
        containerClass:
            'border-teal-200 bg-white text-teal-950 dark:border-teal-800/80 dark:bg-slate-900 dark:text-teal-100',
        iconClass: 'text-teal-600 dark:text-teal-400',
        role: 'status',
        ariaLive: 'polite',
    },
    error: {
        icon: AlertCircle,
        containerClass:
            'border-red-200 bg-white text-red-950 dark:border-red-900/80 dark:bg-slate-900 dark:text-red-100',
        iconClass: 'text-red-600 dark:text-red-400',
        role: 'alert',
        ariaLive: 'assertive',
    },
    warning: {
        icon: AlertTriangle,
        containerClass:
            'border-amber-200 bg-white text-amber-950 dark:border-amber-800/80 dark:bg-slate-900 dark:text-amber-100',
        iconClass: 'text-amber-600 dark:text-amber-400',
        role: 'alert',
        ariaLive: 'assertive',
    },
    info: {
        icon: Info,
        containerClass:
            'border-border bg-white text-foreground dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100',
        iconClass: 'text-primary',
        role: 'status',
        ariaLive: 'polite',
    },
};

function ToastCard({ item }: { item: ToastItem }) {
    const [paused, setPaused] = useState(false);
    const config = VARIANT_CONFIG[item.variant];
    const Icon = config.icon;

    useEffect(() => {
        if (paused || item.duration <= 0) return;

        const timer = window.setTimeout(() => {
            dismissToast(item.id);
        }, item.duration);

        return () => window.clearTimeout(timer);
    }, [item.id, item.duration, paused]);

    return (
        <div
            role={config.role}
            aria-live={config.ariaLive}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            className={cn(
                'pointer-events-auto flex w-full items-start gap-3 rounded-xl border px-4 py-3 shadow-lg transition-all animate-toast-in',
                config.containerClass,
            )}
        >
            <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', config.iconClass)} />
            <div className="min-w-0 flex-1 text-sm leading-snug">
                {item.title && (
                    <p className="mb-0.5 font-semibold">{item.title}</p>
                )}
                <p>{item.message}</p>
            </div>
            <button
                type="button"
                onClick={() => dismissToast(item.id)}
                aria-label="Cerrar notificación"
                className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
                <X className="h-4 w-4" />
            </button>
        </div>
    );
}

export function Toaster() {
    const items = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

    if (items.length === 0) {
        return null;
    }

    return (
        <div
            aria-label="Notificaciones"
            className="pointer-events-none fixed top-4 right-4 left-4 z-[100] flex flex-col gap-2 sm:left-auto sm:w-full sm:max-w-sm"
        >
            {items.map((item) => (
                <ToastCard key={item.id} item={item} />
            ))}
        </div>
    );
}
