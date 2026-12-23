import { Head, Link } from '@inertiajs/react';
import { AlertTriangle, ArrowLeft, Clock, Home, Lock, ServerCrash, Wrench } from 'lucide-react';
import type { ComponentType } from 'react';

interface ErrorPageProps {
    status: number;
}

interface ErrorContent {
    title: string;
    heading: string;
    description: string;
    icon: ComponentType<{ className?: string }>;
}

const ERROR_CONTENT: Record<number, ErrorContent> = {
    403: {
        title: 'Acceso denegado',
        heading: 'No tienes permisos para acceder aquí',
        description:
            'Tu rol actual no tiene autorización para ver este recurso. Si crees que es un error, contacta al administrador de la clínica.',
        icon: Lock,
    },
    404: {
        title: 'Página no encontrada',
        heading: 'No pudimos encontrar lo que buscas',
        description:
            'El enlace puede estar desactualizado o el registro ya no existe. Verifica la dirección o vuelve al panel principal.',
        icon: AlertTriangle,
    },
    419: {
        title: 'Sesión expirada',
        heading: 'Tu sesión ha expirado',
        description:
            'Por seguridad, el formulario venció tras un periodo de inactividad. Recarga la página e intenta nuevamente.',
        icon: Clock,
    },
    500: {
        title: 'Error del servidor',
        heading: 'Ocurrió un problema inesperado',
        description:
            'Estamos teniendo un inconveniente técnico al procesar tu solicitud. Intenta de nuevo en unos momentos.',
        icon: ServerCrash,
    },
    503: {
        title: 'Servicio en mantenimiento',
        heading: 'Volvemos en unos minutos',
        description:
            'Estamos realizando tareas de mantenimiento para mejorar el sistema. Por favor intenta ingresar más tarde.',
        icon: Wrench,
    },
};

export default function ErrorPage({ status }: ErrorPageProps) {
    const content = ERROR_CONTENT[status] ?? ERROR_CONTENT[500];
    const Icon = content.icon;

    return (
        <>
            <Head title={`${status} — ${content.title}`} />

            <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12 text-foreground">
                <section className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-sm">
                    <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-primary">
                        <Icon className="h-6 w-6" />
                    </div>

                    <p className="text-sm font-semibold tracking-wider text-primary uppercase">
                        Error {status}
                    </p>

                    <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-card-foreground">
                        {content.heading}
                    </h1>

                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                        {content.description}
                    </p>

                    <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                        <button
                            type="button"
                            onClick={() => window.history.back()}
                            className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-card-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                            <ArrowLeft className="h-4 w-4" />
                            Volver atrás
                        </button>

                        <Link
                            href="/dashboard"
                            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                            <Home className="h-4 w-4" />
                            Ir al inicio
                        </Link>
                    </div>
                </section>
            </main>
        </>
    );
}
