import { Link, usePage } from '@inertiajs/react';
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
        <nav aria-label="Navegación principal" className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 py-4">
            {!collapsed && (
                <div className="mb-2 px-2.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Menú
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
                        aria-current={isActive ? 'page' : undefined}
                        aria-label={collapsed ? item.title : undefined}
                        className={cn(
                            'group flex min-h-[40px] items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            isActive
                                ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                                : 'text-sidebar-foreground hover:bg-secondary hover:text-foreground',
                            collapsed && 'justify-center px-2',
                        )}
                    >
                        <Icon
                            aria-hidden="true"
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
