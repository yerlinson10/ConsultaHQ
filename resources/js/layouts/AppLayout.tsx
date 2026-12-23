import { useEffect, useState, type ReactNode } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import {
    ChevronsUpDown,
    LogOut,
    Menu,
    Moon,
    PanelLeftClose,
    PanelLeftOpen,
    Search,
    Settings,
    Stethoscope,
    Sun,
} from 'lucide-react';
import { SidebarNav } from '@/components/layout/SidebarNav';
import { CommandPalette } from '@/components/ui/command-palette';
import { useAppearance } from '@/hooks/useAppearance';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
import { TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import type { AuthUser, SharedPageProps } from '@/types';

const SIDEBAR_STORAGE_KEY = 'consultahq_sidebar_collapsed';

interface AppLayoutProps {
    title: string;
    subtitle?: string;
    actions?: ReactNode;
    children: ReactNode;
}

function getInitials(name: string): string {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('');
}

function UserFooter({
    user,
    collapsed,
    onNavigate,
}: {
    user: AuthUser;
    collapsed: boolean;
    onNavigate?: () => void;
}) {
    const { resolvedTheme, updateAppearance } = useAppearance(user.appearance);

    const handleLogout = () => {
        router.post('/logout');
    };

    const handleToggleTheme = () => {
        updateAppearance(resolvedTheme === 'dark' ? 'light' : 'dark');
    };

    return (
        <div className="border-t border-sidebar-border p-3">
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <button
                        type="button"
                        aria-label={collapsed ? `Menú de usuario: ${user.name}` : undefined}
                        className={cn(
                            'flex w-full items-center gap-2.5 rounded-lg p-2 text-left transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer',
                            collapsed && 'justify-center',
                        )}
                    >
                        <Avatar className="h-8 w-8 shrink-0">
                            <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
                        </Avatar>
                        {!collapsed && (
                            <>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium text-foreground">
                                        {user.name}
                                    </p>
                                    <p className="truncate text-xs text-muted-foreground">
                                        {user.role_label}
                                    </p>
                                </div>
                                <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                            </>
                        )}
                    </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" side="top" className="w-56">
                    <DropdownMenuLabel className="font-normal">
                        <div className="flex flex-col space-y-1">
                            <p className="text-sm font-medium leading-none text-foreground">
                                {user.name}
                            </p>
                            <p className="truncate text-xs leading-none text-muted-foreground">
                                {user.email}
                            </p>
                            <div className="pt-1">
                                <Badge variant={user.can_access_clinical ? 'clinical' : 'operational'}>
                                    {user.role_label}
                                </Badge>
                            </div>
                        </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                        <Link href="/settings/profile" onClick={onNavigate} className="cursor-pointer">
                            <Settings className="h-4 w-4" />
                            Configuración
                        </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={handleToggleTheme} className="cursor-pointer">
                        {resolvedTheme === 'dark' ? (
                            <>
                                <Sun className="h-4 w-4" />
                                Cambiar a modo claro
                            </>
                        ) : (
                            <>
                                <Moon className="h-4 w-4" />
                                Cambiar a modo oscuro
                            </>
                        )}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                        onSelect={handleLogout}
                        className="cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive"
                    >
                        <LogOut className="h-4 w-4" />
                        Cerrar sesión
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}

export function AppLayout({ title, subtitle, actions, children }: AppLayoutProps) {
    const { auth, app } = usePage<SharedPageProps>().props;
    const [mobileOpen, setMobileOpen] = useState(false);
    const [commandOpen, setCommandOpen] = useState(false);
    const [collapsed, setCollapsed] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
    });

    const toggleCollapsed = (next: boolean) => {
        setCollapsed(next);
        if (typeof window !== 'undefined') {
            window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
        }
    };

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                setCommandOpen((prev) => !prev);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    const user = auth.user;

    if (!user) {
        return <>{children}</>;
    }

    return (
        <TooltipProvider delayDuration={600}>
            <div className="fixed inset-0 flex overflow-hidden bg-background text-foreground">
                {/* Desktop Sidebar */}
                <aside
                    className={cn(
                        'hidden lg:flex lg:h-full lg:shrink-0 lg:flex-col lg:overflow-hidden lg:border-r lg:border-sidebar-border lg:bg-sidebar lg:transition-[width] lg:duration-200',
                        collapsed ? 'lg:w-[72px]' : 'lg:w-64',
                    )}
                >
                    <div
                        className={cn(
                            'flex h-16 shrink-0 items-center border-b border-sidebar-border px-4',
                            collapsed ? 'justify-center' : 'justify-between',
                        )}
                    >
                        <Link
                            href="/dashboard"
                            className="flex items-center gap-2.5 overflow-hidden rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                                <Stethoscope className="h-4 w-4" aria-hidden="true" />
                            </div>
                            {!collapsed && (
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold tracking-tight text-foreground">
                                        {app.name}
                                    </p>
                                    <p className="truncate text-[11px] text-muted-foreground">
                                        Gestión Médica
                                    </p>
                                </div>
                            )}
                        </Link>
                        {!collapsed && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground"
                                onClick={() => toggleCollapsed(true)}
                                aria-label="Contraer menú lateral"
                            >
                                <PanelLeftClose className="h-4 w-4" />
                            </Button>
                        )}
                    </div>

                    {collapsed && (
                        <div className="flex justify-center pt-2">
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-9 w-9 text-muted-foreground"
                                onClick={() => toggleCollapsed(false)}
                                aria-label="Expandir menú lateral"
                            >
                                <PanelLeftOpen className="h-4 w-4" />
                            </Button>
                        </div>
                    )}

                    <SidebarNav user={user} collapsed={collapsed} />
                    <UserFooter user={user} collapsed={collapsed} />
                </aside>

                {/* Main Content */}
                <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                    <header className="z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-card/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-card/85 sm:px-6">
                        <div className="flex min-w-0 items-center gap-3">
                            {/* Mobile Drawer Trigger */}
                            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                                <SheetTrigger asChild>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="h-10 w-10 lg:hidden"
                                        aria-label="Abrir menú de navegación"
                                    >
                                        <Menu className="h-5 w-5" />
                                    </Button>
                                </SheetTrigger>
                                <SheetContent side="left" className="p-0" closeLabel="Cerrar menú de navegación">
                                    <div className="flex h-16 items-center gap-2.5 border-b border-sidebar-border px-4">
                                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                                            <Stethoscope className="h-4 w-4" aria-hidden="true" />
                                        </div>
                                        <div className="min-w-0">
                                            <SheetTitle>{app.name}</SheetTitle>
                                            <SheetDescription>
                                                Menú lateral de navegación del consultorio
                                            </SheetDescription>
                                            <p className="text-[11px] text-muted-foreground">
                                                Gestión Médica
                                            </p>
                                        </div>
                                    </div>
                                    <SidebarNav
                                        user={user}
                                        onNavigate={() => setMobileOpen(false)}
                                    />
                                    <UserFooter
                                        user={user}
                                        collapsed={false}
                                        onNavigate={() => setMobileOpen(false)}
                                    />
                                </SheetContent>
                            </Sheet>

                            <Separator orientation="vertical" className="h-5 lg:hidden" />

                            <div className="min-w-0">
                                <h1 className="truncate text-lg font-semibold tracking-tight text-foreground">
                                    {title}
                                </h1>
                                {subtitle && (
                                    <p className="hidden truncate text-xs text-muted-foreground sm:block">
                                        {subtitle}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setCommandOpen(true)}
                                aria-label="Búsqueda rápida (Ctrl+K)"
                                className="h-9 gap-2 px-2.5 text-muted-foreground sm:px-3"
                            >
                                <Search className="h-4 w-4" aria-hidden="true" />
                                <span className="hidden text-xs md:inline">Buscar paciente…</span>
                                <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground lg:inline">
                                    ⌘K
                                </kbd>
                            </Button>

                            {actions && (
                                <div className="flex shrink-0 items-center gap-2">
                                    {actions}
                                </div>
                            )}
                        </div>
                    </header>

                    <div className="min-h-0 flex-1 overflow-y-auto">
                        <main className="w-full p-4 sm:p-6">
                            {children}
                        </main>
                    </div>
                </div>
            </div>

            <CommandPalette
                open={commandOpen}
                onOpenChange={setCommandOpen}
                user={user}
            />
        </TooltipProvider>
    );
}
