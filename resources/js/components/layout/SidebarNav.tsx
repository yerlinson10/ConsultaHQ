import { Link, usePage } from '@inertiajs/react';
import { ShieldCheck, Stethoscope } from 'lucide-react';
import { getVisibleNavItems } from '@/config/navigation';
import { cn } from '@/lib/utils';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import type { AuthUser } from '@/types';

interface SidebarNavProps {
    user: AuthUser;
    collapsed?: boolean;
    onNavigate?: () => void;
}

export function SidebarNav({ user, collapsed = false, onNavigate }: SidebarNavProps) {
    const { url } = usePage();
    const currentPath = url.split('?')[0];
    const items = getVisibleNavItems(user);

    return (
        <nav aria-label="Navegación principal" className="flex flex-1 flex-col gap-1 px-3 py-4">
            {!collapsed && (
                <div className="mb-2 flex items-center justify-between px-2.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Menú
                    </span>
                    <span
                        className={cn(
                            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium',
                            user.can_access_clinical
                                ? 'bg-teal-50 text-teal-700'
                                : 'bg-slate-100 text-slate-600',
                        )}
                    >
                        {user.can_access_clinical ? (
                            <>
                                <Stethoscope className="h-3 w-3" />
                                Clínico
                            </>
                        ) : (
                            <>
                                <ShieldCheck className="h-3 w-3" />
                                Operativo
                            </>
                        )}
                    </span>
                </div>
            )}

            {items.map((item) => {
                const Icon = item.icon;
                const isActive =
                    currentPath === item.href ||
                    (item.href !== '/dashboard' && currentPath.startsWith(`${item.href}/`));

                const linkContent = (
                    <Link
                        key={item.href}
                        href={item.href}
                        onClick={onNavigate}
                        className={cn(
                            'group flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                            isActive
                                ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                                : 'text-sidebar-foreground hover:bg-secondary hover:text-foreground',
                            collapsed && 'justify-center px-2',
                        )}
                    >
                        <Icon
                            className={cn(
                                'h-4 w-4 shrink-0 transition-colors',
                                isActive
                                    ? 'text-primary'
                                    : 'text-muted-foreground group-hover:text-foreground',
                            )}
                        />
                        {!collapsed && <span className="truncate">{item.title}</span>}
                    </Link>
                );

                if (collapsed) {
                    return (
                        <Tooltip key={item.href}>
                            <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
                            <TooltipContent side="right">{item.title}</TooltipContent>
                        </Tooltip>
                    );
                }

                return linkContent;
            })}
        </nav>
    );
}
