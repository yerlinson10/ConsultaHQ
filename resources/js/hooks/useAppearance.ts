import { useCallback, useEffect, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import type { AppearanceMode } from '@/types';

const STORAGE_KEY = 'appearance';

const isValidAppearance = (value: unknown): value is AppearanceMode =>
    value === 'light' || value === 'dark' || value === 'system';

const prefersDarkMedia = (): MediaQueryList | null => {
    if (typeof window === 'undefined' || !window.matchMedia) {
        return null;
    }

    return window.matchMedia('(prefers-color-scheme: dark)');
};

const getStoredAppearance = (): AppearanceMode => {
    if (typeof window === 'undefined') {
        return 'system';
    }

    const fromStorage = window.localStorage.getItem(STORAGE_KEY);
    if (isValidAppearance(fromStorage)) {
        return fromStorage;
    }

    const match = document.cookie.match(/(?:^|; )appearance=([^;]*)/);
    const fromCookie = match ? decodeURIComponent(match[1]) : null;
    if (isValidAppearance(fromCookie)) {
        return fromCookie;
    }

    return 'system';
};

export const applyTheme = (mode: AppearanceMode): 'light' | 'dark' => {
    if (typeof document === 'undefined') {
        return 'light';
    }

    const isDark =
        mode === 'dark' ||
        (mode === 'system' && (prefersDarkMedia()?.matches ?? false));

    document.documentElement.classList.toggle('dark', isDark);

    return isDark ? 'dark' : 'light';
};

const persistClientAppearance = (mode: AppearanceMode): void => {
    if (typeof window === 'undefined') {
        return;
    }

    window.localStorage.setItem(STORAGE_KEY, mode);
    const maxAge = 60 * 60 * 24 * 365;
    document.cookie = `appearance=${encodeURIComponent(mode)};path=/;max-age=${maxAge};SameSite=Lax`;
};

export const initializeTheme = (): void => {
    const mode = getStoredAppearance();
    applyTheme(mode);

    const media = prefersDarkMedia();
    media?.addEventListener('change', () => {
        if (getStoredAppearance() === 'system') {
            applyTheme('system');
        }
    });
};

export function useAppearance(serverAppearance?: AppearanceMode) {
    const lastSyncedServerRef = useRef<AppearanceMode | undefined>(undefined);

    const [appearance, setAppearance] = useState<AppearanceMode>(() => {
        if (typeof window === 'undefined') {
            return serverAppearance ?? 'system';
        }
        return getStoredAppearance();
    });

    const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>(() =>
        applyTheme(appearance),
    );

    // Sync cross-device preference updates when serverAppearance changes
    useEffect(() => {
        if (!serverAppearance || !isValidAppearance(serverAppearance)) {
            return;
        }
        if (lastSyncedServerRef.current === serverAppearance) {
            return;
        }
        lastSyncedServerRef.current = serverAppearance;
        persistClientAppearance(serverAppearance);
        setAppearance(serverAppearance);
        setResolvedTheme(applyTheme(serverAppearance));
    }, [serverAppearance]);

    useEffect(() => {
        setResolvedTheme(applyTheme(appearance));

        const media = prefersDarkMedia();
        if (!media) {
            return;
        }

        const handleChange = () => {
            if (appearance === 'system') {
                setResolvedTheme(applyTheme('system'));
            }
        };

        media.addEventListener('change', handleChange);
        return () => media.removeEventListener('change', handleChange);
    }, [appearance]);

    const updateAppearance = useCallback(
        (nextMode: AppearanceMode, persistToServer = true) => {
            lastSyncedServerRef.current = nextMode;
            setAppearance(nextMode);
            persistClientAppearance(nextMode);
            setResolvedTheme(applyTheme(nextMode));

            if (persistToServer) {
                router.patch(
                    '/settings/appearance',
                    { appearance: nextMode },
                    {
                        preserveScroll: true,
                        preserveState: true,
                    },
                );
            }
        },
        [],
    );

    return {
        appearance,
        resolvedTheme,
        updateAppearance,
    } as const;
}
