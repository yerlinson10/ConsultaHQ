import {
    CalendarDays,
    FileText,
    LayoutDashboard,
    Settings,
    Users,
    Wallet,
} from 'lucide-react';
import type { AuthUser, NavItem } from '@/types';

export const NAVIGATION_ITEMS: NavItem[] = [
    {
        title: 'Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
        roles: ['doctor', 'secretaria'],
    },
    {
        title: 'Agenda',
        href: '/agenda',
        icon: CalendarDays,
        roles: ['doctor', 'secretaria'],
    },
    {
        title: 'Pacientes',
        href: '/patients',
        icon: Users,
        roles: ['doctor', 'secretaria'],
    },
    {
        title: 'Plantillas',
        href: '/templates',
        icon: FileText,
        roles: ['doctor'],
        clinicalOnly: true,
    },
    {
        title: 'Caja',
        href: '/billing',
        icon: Wallet,
        roles: ['doctor', 'secretaria'],
    },
    {
        title: 'Configuración',
        href: '/settings',
        icon: Settings,
        roles: ['doctor'],
        clinicalOnly: true,
    },
];

/**
 * Filtra los elementos de navegación según el rol y permisos clínicos del usuario.
 * Oculta automáticamente cualquier opción clínica al rol secretaria.
 */
export function getVisibleNavItems(user: AuthUser | null): NavItem[] {
    if (!user) {
        return [];
    }

    return NAVIGATION_ITEMS.filter((item) => {
        if (!item.roles.includes(user.role)) {
            return false;
        }

        if (item.clinicalOnly && !user.can_access_clinical) {
            return false;
        }

        return true;
    });
}
