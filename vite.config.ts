import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.tsx'],
            refresh: true,
        }),
        react(),
        tailwindcss(),
    ],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, 'resources/js'),
        },
    },
    build: {
        rollupOptions: {
            output: {
                manualChunks(id) {
                    if (!id.includes('node_modules')) {
                        return undefined;
                    }
                    if (id.includes('@tiptap') || id.includes('prosemirror')) {
                        return 'editor-vendor';
                    }
                    if (id.includes('@radix-ui')) {
                        return 'radix-vendor';
                    }
                    if (id.includes('lucide-react')) {
                        return 'icons-vendor';
                    }
                    if (id.includes('react-dom') || id.includes('/react/') || id.includes('@inertiajs')) {
                        return 'framework-vendor';
                    }
                    return undefined;
                },
            },
        },
    },
    server: {
        watch: {
            ignored: ['**/storage/framework/views/**'],
        },
    },
});
