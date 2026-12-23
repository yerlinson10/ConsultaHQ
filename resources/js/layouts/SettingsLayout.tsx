import type { ReactNode } from 'react';
import { Link, usePage } from '@inertiajs/react';
import {
    Building2,
    CalendarClock,
    HardDriveDownload,
    KeyRound,
    Palette,
    Shield,
    ShieldCheck,
    User,
    Users,
    type LucideIcon,
} from 'lucide-react';
import { AppLayout } from '@/layouts/AppLayout';
import { cn } from '@/lib/utils';
import type { SharedPageProps } from '@/types';

interface SettingsNavItem {
    title: string;
    href: string;
    icon: LucideIcon;
    doctorOnly?: boolean;
}

const ACCOUNT_ITEMS: SettingsNavItem[] = [
    {
        title: 'Perfil',
        href: '/settings/profile',
        icon: User,
    },
    {
        title: 'Contraseña',
        href: '/settings/password',
        icon: KeyRound,
    },
    {
        title: 'Verificación 2FA',
        href: '/settings/two-factor',
        icon: ShieldCheck,
    },
    {
        title: 'Apariencia',
        href: '/settings/appearance',
        icon: Palette,
    },
];

const CLINIC_ITEMS: SettingsNavItem[] = [
    {
        title: 'Consultorio',
        href: '/settings/clinic',
        icon: Building2,
        doctorOnly: true,
    },
    {
        title: 'Horario de consulta',
        href: '/settings/schedule',
        icon: CalendarClock,
        doctorOnly: true,
    },
    {
        title: 'Equipo y personal',
        href: '/settings/team',
        icon: Users,
        doctorOnly: true,
    },
    {
        title: 'Respaldos',
        href: '/settings/backups',
        icon: HardDriveDownload,
        doctorOnly: true,
    },
    {
        title: 'Auditoría',
        href: '/settings/audit',
        icon: Shield,
        doctorOnly: true,
    },
];

interface SettingsLayoutProps {
    children: ReactNode;
    wide?: boolean;
}

export function SettingsLayout({ children, wide = false }: SettingsLayoutProps) {
    const { auth } = usePage<SharedPageProps>().props;
    const { url } = usePage();
    const currentPath = url.split('?')[0];
    const isDoctor = auth.user?.role === 'doctor';

    const allMobileItems = isDoctor ? [...ACCOUNT_ITEMS, ...CLINIC_ITEMS] : ACCOUNT_ITEMS;

    return (
        <AppLayout
            title="Configuración"
            subtitle="Gestiona tu cuenta personal, seguridad, consultorio y equipo"
        >
            <div className="mx-auto max-w-5xl space-y-6">
                {/* Mobile horizontal settings strip */}
                <div className="relative md:hidden">
                    <nav
                        aria-label="Secciones de configuración"
                        className="flex gap-1.5 overflow-x-auto pb-1 pr-6"
                    >
                        {allMobileItems.map((item) => {
                            const Icon = item.icon;
                            const active = currentPath === item.href;

                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    aria-current={active ? 'page' : undefined}
                                    className={cn(
                                        'inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                        active
                                            ? 'bg-accent text-accent-foreground'
                                            : 'border border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground',
                                    )}
                                >
                                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                                    {item.title}
                                </Link>
                            );
                        })}
                    </nav>
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0 right-0 bottom-1 w-8 bg-gradient-to-l from-background to-transparent"
                    />
                </div>

                <div className="flex flex-col gap-8 md:flex-row">
                    {/* Desktop vertical settings navigation */}
                    <aside className="hidden w-56 shrink-0 md:block">
                        <nav aria-label="Secciones de configuración" className="sticky top-6 space-y-6">
                            <div className="space-y-1">
                                <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                    Cuenta
                                </p>
                                {ACCOUNT_ITEMS.map((item) => {
                                    const Icon = item.icon;
                                    const active = currentPath === item.href;

                                    return (
                                        <Link
                                            key={item.href}
                                            href={item.href}
                                            aria-current={active ? 'page' : undefined}
                                            className={cn(
                                                'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                                active
                                                    ? 'bg-accent text-accent-foreground'
                                                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                                            )}
                                        >
                                            <Icon
                                                aria-hidden="true"
                                                className={cn(
                                                    'h-4 w-4 shrink-0',
                                                    active ? 'text-primary' : 'text-muted-foreground',
                                                )}
                                            />
                                            <span className="truncate">{item.title}</span>
                                        </Link>
                                    );
                                })}
                            </div>

                            {isDoctor && (
                                <div className="space-y-1 border-t border-border pt-4">
                                    <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                        Consultorio
                                    </p>
                                    {CLINIC_ITEMS.map((item) => {
                                        const Icon = item.icon;
                                        const active = currentPath === item.href;

                                        return (
                                            <Link
                                                key={item.href}
                                                href={item.href}
                                                aria-current={active ? 'page' : undefined}
                                                className={cn(
                                                    'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                                    active
                                                        ? 'bg-accent text-accent-foreground'
                                                        : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                                                )}
                                            >
                                                <Icon
                                                    aria-hidden="true"
                                                    className={cn(
                                                        'h-4 w-4 shrink-0',
                                                        active ? 'text-primary' : 'text-muted-foreground',
                                                    )}
                                                />
                                                <span className="truncate">{item.title}</span>
                                            </Link>
                                        );
                                    })}
                                </div>
                            )}
                        </nav>
                    </aside>

                    {/* Settings content column */}
                    <div className={cn('min-w-0 flex-1', !wide && 'max-w-2xl')}>
                        {children}
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
