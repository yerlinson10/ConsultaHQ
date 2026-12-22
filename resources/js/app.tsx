import { createInertiaApp, router } from '@inertiajs/react';
import { createRoot } from 'react-dom/client';
import type { ComponentType } from 'react';
import { initializeTheme } from '@/hooks/useAppearance';
import { Toaster, toast } from '@/components/ui/toast';
import type { FlashMessages } from '@/types';

const appName = import.meta.env.VITE_APP_NAME || 'ConsultaHQ';

initializeTheme();

function emitFlashToasts(flash?: Partial<FlashMessages> | null) {
    if (!flash) return;
    if (flash.success) {
        toast.success(flash.success);
    }
    if (flash.error) {
        toast.error(flash.error);
    }
}

router.on('success', (event) => {
    const flash = event.detail.page.props.flash as Partial<FlashMessages> | undefined;
    emitFlashToasts(flash);
});

const pages = import.meta.glob<{ default: ComponentType }>('./pages/**/*.tsx');

createInertiaApp({
    title: (title) => (title ? `${title} — ${appName}` : appName),
    resolve: async (name) => {
        const loader = pages[`./pages/${name}.tsx`];
        if (!loader) {
            throw new Error(`Inertia page not found: ./pages/${name}.tsx`);
        }
        const mod = await loader();
        return mod.default;
    },
    setup({ el, App, props }) {
        emitFlashToasts(props.initialPage.props.flash as Partial<FlashMessages> | undefined);
        createRoot(el).render(
            <>
                <App {...props} />
                <Toaster />
            </>,
        );
    },
    progress: {
        color: '#0f766e',
    },
});
