import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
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
    createdAt: number;
}

const MAX_TOASTS = 5;
const DEDUPE_WINDOW_MS = 1800;
const DEFAULT_DURATIONS: Record<ToastVariant, number> = {
    success: 4000,
    info: 4500,
    warning: 6000,
    error: 7500,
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

    const now = Date.now();
    // Deduplicate identical messages fired in rapid succession
    const duplicate = toasts.find(
        (t) =>
            t.variant === variant &&
            t.message === trimmed &&
            now - t.createdAt < DEDUPE_WINDOW_MS,
    );
    if (duplicate) {
        return duplicate.id;
    }

    const id = nextId++;
    const item: ToastItem = {
        id,
        variant,
        message: trimmed,
        title: options?.title,
        duration: options?.duration ?? DEFAULT_DURATIONS[variant],
        createdAt: now,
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
        containerClass: 'border-status-paid-border bg-card text-foreground',
        iconClass: 'text-status-paid-fg',
        role: 'status',
        ariaLive: 'polite',
    },
    error: {
        icon: AlertCircle,
        containerClass: 'border-status-void-border bg-card text-foreground',
        iconClass: 'text-status-void-fg',
        role: 'alert',
        ariaLive: 'assertive',
    },
    warning: {
        icon: AlertTriangle,
        containerClass: 'border-status-pending-border bg-card text-foreground',
        iconClass: 'text-status-pending-fg',
        role: 'alert',
        ariaLive: 'assertive',
    },
    info: {
        icon: Info,
        containerClass: 'border-border bg-card text-foreground',
        iconClass: 'text-primary',
        role: 'status',
        ariaLive: 'polite',
    },
};

function ToastCard({ item }: { item: ToastItem }) {
    const [paused, setPaused] = useState(false);
    const remainingRef = useRef(item.duration);
    const startedAtRef = useRef(Date.now());
    const config = VARIANT_CONFIG[item.variant];
    const Icon = config.icon;

    useEffect(() => {
        if (paused || item.duration <= 0) return;

        startedAtRef.current = Date.now();
        const timer = window.setTimeout(() => {
            dismissToast(item.id);
        }, Math.max(250, remainingRef.current));

        return () => {
            window.clearTimeout(timer);
            const elapsed = Date.now() - startedAtRef.current;
            remainingRef.current = Math.max(250, remainingRef.current - elapsed);
        };
    }, [item.id, item.duration, paused]);

    return (
        <div
            role={config.role}
            aria-live={config.ariaLive}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
            className={cn(
                'pointer-events-auto flex w-full items-start gap-3 rounded-xl border px-4 py-3 shadow-lg animate-toast-in',
                config.containerClass,
            )}
        >
            <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', config.iconClass)} aria-hidden="true" />
            <div className="min-w-0 flex-1 text-sm leading-snug">
                {item.title && (
                    <p className="mb-0.5 font-semibold text-foreground">{item.title}</p>
                )}
                <p className="text-foreground">{item.message}</p>
            </div>
            <button
                type="button"
                onClick={() => dismissToast(item.id)}
                aria-label="Cerrar notificación"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
                <X className="h-4 w-4" />
            </button>
        </div>
    );
}

export function Toaster() {
    const items = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

    useEffect(() => {
        if (items.length === 0) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && items.length > 0) {
                dismissToast(items[0].id);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [items]);

    // Always mounted so assistive technology reliably registers live regions
    return (
        <div
            aria-label="Notificaciones"
            aria-live="polite"
            className="pointer-events-none fixed top-4 right-4 left-4 z-[100] flex flex-col gap-2 sm:left-auto sm:w-full sm:max-w-sm"
        >
            {items.map((item) => (
                <ToastCard key={item.id} item={item} />
            ))}
        </div>
    );
}
