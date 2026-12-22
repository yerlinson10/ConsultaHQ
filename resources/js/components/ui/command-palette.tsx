import { useEffect, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import {
    AlertTriangle,
    CalendarDays,
    FileText,
    LayoutDashboard,
    Loader2,
    Search,
    Settings,
    Stethoscope,
    User,
    Users,
    Wallet,
} from 'lucide-react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { AuthUser } from '@/types';

interface PatientSearchHit {
    id: number;
    name: string;
    document_id: string | null;
    phone: string | null;
    insurance_provider: string | null;
    has_allergies: boolean;
}

interface CommandItem {
    id: string;
    group: 'Pacientes' | 'Navegación' | 'Acciones rápidas';
    label: string;
    subtitle?: string;
    href: string;
    hasAllergies?: boolean;
    icon: typeof User;
}

interface CommandPaletteProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    user: AuthUser;
}

export function CommandPalette({ open, onOpenChange, user }: CommandPaletteProps) {
    const [query, setQuery] = useState('');
    const [patients, setPatients] = useState<PatientSearchHit[]>([]);
    const [loading, setLoading] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);
    const abortRef = useRef<AbortController | null>(null);

    useEffect(() => {
        if (!open) {
            setQuery('');
            setPatients([]);
            setActiveIndex(0);
            return;
        }

        const timer = window.setTimeout(async () => {
            abortRef.current?.abort();
            const controller = new AbortController();
            abortRef.current = controller;

            setLoading(true);
            try {
                const res = await fetch(
                    `/patients/search?q=${encodeURIComponent(query.trim())}&limit=8`,
                    {
                        headers: { Accept: 'application/json' },
                        signal: controller.signal,
                    },
                );
                if (res.ok) {
                    const data = (await res.json()) as { patients?: PatientSearchHit[] };
                    setPatients(data.patients ?? []);
                }
            } catch {
                // Ignore abort / network errors
            } finally {
                setLoading(false);
            }
        }, 160);

        return () => window.clearTimeout(timer);
    }, [open, query]);

    const navCommands: CommandItem[] = [
        { id: 'nav-dashboard', group: 'Navegación', label: 'Ir al Dashboard', subtitle: 'Resumen diario del consultorio', href: '/dashboard', icon: LayoutDashboard },
        { id: 'nav-agenda', group: 'Navegación', label: 'Abrir Agenda', subtitle: 'Calendario, citas y sala de espera', href: '/agenda', icon: CalendarDays },
        { id: 'nav-patients', group: 'Navegación', label: 'Directorio de Pacientes', subtitle: 'Expedientes y documentos', href: '/patients', icon: Users },
        { id: 'nav-billing', group: 'Navegación', label: 'Caja y Facturación', subtitle: 'Cobros, ARS y servicios', href: '/billing', icon: Wallet },
        ...(user.can_access_clinical
            ? [
                  { id: 'nav-templates', group: 'Navegación' as const, label: 'Plantillas Médicas', subtitle: 'Notas, combos de receta y órdenes', href: '/templates', icon: FileText },
                  { id: 'nav-team', group: 'Navegación' as const, label: 'Equipo y Personal', subtitle: 'Médicos y recepcionistas', href: '/settings/team', icon: Settings },
              ]
            : []),
        { id: 'nav-settings', group: 'Navegación', label: 'Configuración', subtitle: 'Perfil, seguridad 2FA y apariencia', href: '/settings/profile', icon: Settings },
    ];

    const q = query.trim().toLowerCase();
    const filteredNav = q
        ? navCommands.filter(
              (c) =>
                  c.label.toLowerCase().includes(q) ||
                  (c.subtitle?.toLowerCase().includes(q) ?? false),
          )
        : navCommands;

    const patientCommands: CommandItem[] = patients.flatMap((p) => {
        const items: CommandItem[] = [
            {
                id: `patient-${p.id}`,
                group: 'Pacientes',
                label: p.name,
                subtitle: [p.document_id, p.phone, p.insurance_provider].filter(Boolean).join(' · '),
                href: `/patients/${p.id}`,
                hasAllergies: p.has_allergies,
                icon: User,
            },
        ];
        if (user.can_access_clinical && q.length >= 2) {
            items.push({
                id: `patient-consult-${p.id}`,
                group: 'Acciones rápidas',
                label: `Nueva consulta: ${p.name}`,
                subtitle: 'Abrir espacio clínico directo',
                href: `/patients/${p.id}/consultations/create`,
                icon: Stethoscope,
            });
        }
        return items;
    });

    const allItems = [...patientCommands, ...filteredNav];

    useEffect(() => {
        setActiveIndex(0);
    }, [query, patients.length]);

    const selectItem = (item: CommandItem) => {
        onOpenChange(false);
        router.visit(item.href);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-lg gap-0 overflow-hidden p-0">
                <DialogTitle className="sr-only">Búsqueda rápida</DialogTitle>
                <DialogDescription className="sr-only">
                    Busca pacientes por nombre, cédula o teléfono, o navega a cualquier módulo.
                </DialogDescription>

                <div className="flex items-center gap-2.5 border-b border-border px-4 py-3 pr-12">
                    <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'ArrowDown') {
                                e.preventDefault();
                                setActiveIndex((i) => Math.min(allItems.length - 1, i + 1));
                            } else if (e.key === 'ArrowUp') {
                                e.preventDefault();
                                setActiveIndex((i) => Math.max(0, i - 1));
                            } else if (e.key === 'Enter' && allItems[activeIndex]) {
                                e.preventDefault();
                                selectItem(allItems[activeIndex]);
                            }
                        }}
                        placeholder="Buscar paciente (nombre, cédula, teléfono) o módulo..."
                        autoFocus
                        aria-label="Buscar paciente o módulo"
                        className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                    />
                    {loading && (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" aria-hidden="true" />
                    )}
                </div>

                <div
                    role="listbox"
                    aria-label="Resultados de búsqueda"
                    className="max-h-80 overflow-y-auto p-2"
                >
                    {allItems.length === 0 ? (
                        <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                            No se encontraron resultados para «{query}».
                        </p>
                    ) : (
                        allItems.map((item, idx) => {
                            const Icon = item.icon;
                            const isActive = idx === activeIndex;
                            const showGroupHeader =
                                idx === 0 || allItems[idx - 1].group !== item.group;

                            return (
                                <div key={item.id}>
                                    {showGroupHeader && (
                                        <p className="px-2.5 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                            {item.group}
                                        </p>
                                    )}
                                    <button
                                        type="button"
                                        role="option"
                                        aria-selected={isActive}
                                        onMouseEnter={() => setActiveIndex(idx)}
                                        onClick={() => selectItem(item)}
                                        className={cn(
                                            'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition-colors cursor-pointer',
                                            isActive
                                                ? 'bg-accent text-accent-foreground'
                                                : 'text-foreground hover:bg-secondary',
                                        )}
                                    >
                                        <Icon
                                            className={cn(
                                                'h-4 w-4 shrink-0',
                                                isActive ? 'text-primary' : 'text-muted-foreground',
                                            )}
                                            aria-hidden="true"
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate font-medium">{item.label}</p>
                                            {item.subtitle && (
                                                <p className="truncate text-xs text-muted-foreground">
                                                    {item.subtitle}
                                                </p>
                                            )}
                                        </div>
                                        {item.hasAllergies && (
                                            <span
                                                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-status-void-border bg-status-void-bg px-2 py-0.5 text-[11px] font-medium text-status-void-fg"
                                                title="Paciente con alergias registradas"
                                            >
                                                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                                Alergias
                                            </span>
                                        )}
                                    </button>
                                </div>
                            );
                        })
                    )}
                </div>

                <div className="flex items-center justify-between border-t border-border bg-muted/40 px-4 py-2 text-[11px] text-muted-foreground">
                    <span>↑↓ Navegar · Enter Abrir · Esc Cerrar</span>
                    <kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px]">
                        Ctrl / ⌘ K
                    </kbd>
                </div>
            </DialogContent>
        </Dialog>
    );
}
