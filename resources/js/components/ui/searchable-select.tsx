import { useEffect, useId, useMemo, useState } from 'react';
import { Check, ChevronsUpDown, Loader2, Plus, Search, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export interface SearchableOption {
    value: string;
    label: string;
    description?: string;
    meta?: string;
    keywords?: string;
}

interface SearchableSelectProps {
    id?: string;
    value: string;
    onValueChange: (value: string) => void;
    options: SearchableOption[];
    placeholder?: string;
    searchPlaceholder?: string;
    emptyText?: string;
    clearLabel?: string;
    allowClear?: boolean;
    disabled?: boolean;
    className?: string;
    quickCreateLabel?: string;
    onQuickCreate?: (query: string) => Promise<string | null | void>;
    onSearch?: (query: string) => Promise<SearchableOption[]>;
    ariaLabel?: string;
}

export function SearchableSelect({
    id,
    value,
    onValueChange,
    options,
    placeholder = 'Seleccionar...',
    searchPlaceholder = 'Buscar...',
    emptyText = 'Sin resultados',
    clearLabel = 'Ninguno',
    allowClear = true,
    disabled = false,
    className,
    quickCreateLabel = 'Crear',
    onQuickCreate,
    onSearch,
    ariaLabel,
}: SearchableSelectProps) {
    const listboxId = useId();
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [activeIndex, setActiveIndex] = useState(0);
    const [creating, setCreating] = useState(false);
    const [createError, setCreateError] = useState<string | null>(null);
    const [remoteOptions, setRemoteOptions] = useState<SearchableOption[] | null>(null);
    const [searching, setSearching] = useState(false);

    useEffect(() => {
        if (!open || !onSearch) {
            setRemoteOptions(null);
            return;
        }

        const q = query.trim();
        if (!q) {
            setRemoteOptions(null);
            return;
        }

        let cancelled = false;
        const timer = window.setTimeout(async () => {
            setSearching(true);
            try {
                const results = await onSearch(q);
                if (!cancelled) {
                    setRemoteOptions(results);
                }
            } catch {
                // Keep local options on transient network errors
            } finally {
                if (!cancelled) setSearching(false);
            }
        }, 200);

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [open, query, onSearch]);

    const mergedOptions = useMemo(() => {
        if (!remoteOptions) return options;
        const map = new Map<string, SearchableOption>();
        for (const opt of options) map.set(opt.value, opt);
        for (const opt of remoteOptions) map.set(opt.value, opt);
        return Array.from(map.values());
    }, [options, remoteOptions]);

    const selected = useMemo(
        () => mergedOptions.find((opt) => opt.value === value) ?? null,
        [mergedOptions, value],
    );

    const filtered = useMemo(() => {
        if (remoteOptions) return remoteOptions;
        const q = query.trim().toLowerCase();
        if (!q) return options;
        return options.filter((opt) => {
            const haystack = [opt.label, opt.description, opt.meta, opt.keywords]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            return haystack.includes(q);
        });
    }, [options, remoteOptions, query]);

    useEffect(() => {
        setActiveIndex(0);
    }, [query, filtered.length, open]);

    const exactMatch = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return false;
        return filtered.some((opt) => opt.label.trim().toLowerCase() === q);
    }, [filtered, query]);

    const handleQuickCreate = async () => {
        if (!onQuickCreate) return;
        const trimmed = query.trim();
        if (!trimmed) return;

        setCreating(true);
        setCreateError(null);
        try {
            const createdValue = await onQuickCreate(trimmed);
            if (createdValue) {
                onValueChange(createdValue);
                setQuery('');
                setOpen(false);
            }
        } catch (err) {
            setCreateError(err instanceof Error ? err.message : 'No se pudo crear el elemento.');
        } finally {
            setCreating(false);
        }
    };

    const activeOptionId =
        filtered[activeIndex] ? `${listboxId}-opt-${activeIndex}` : undefined;

    return (
        <Popover
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                if (!next) {
                    setQuery('');
                    setCreateError(null);
                    setRemoteOptions(null);
                }
            }}
        >
            <PopoverTrigger asChild>
                <button
                    id={id}
                    type="button"
                    role="combobox"
                    aria-expanded={open}
                    aria-controls={listboxId}
                    aria-label={ariaLabel}
                    disabled={disabled}
                    className={cn(
                        'flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground shadow-xs transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer',
                        className,
                    )}
                >
                    <span className={cn('truncate text-left', !selected && 'text-muted-foreground')}>
                        {selected ? selected.label : placeholder}
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                        {selected?.meta && (
                            <span className="hidden text-xs font-medium tabular-nums text-primary sm:inline">
                                {selected.meta}
                            </span>
                        )}
                        <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                    </span>
                </button>
            </PopoverTrigger>

            <PopoverContent
                align="start"
                className="w-[var(--radix-popover-trigger-width)] min-w-[260px] p-0"
            >
                <div className="flex items-center gap-2 border-b border-border px-2.5 py-2">
                    <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <input
                        type="text"
                        value={query}
                        aria-autocomplete="list"
                        aria-controls={listboxId}
                        aria-activedescendant={activeOptionId}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            setCreateError(null);
                        }}
                        onKeyDown={(e) => {
                            if (e.key === 'ArrowDown') {
                                e.preventDefault();
                                setActiveIndex((i) => Math.min(Math.max(0, filtered.length - 1), i + 1));
                            } else if (e.key === 'ArrowUp') {
                                e.preventDefault();
                                setActiveIndex((i) => Math.max(0, i - 1));
                            } else if (e.key === 'Home') {
                                e.preventDefault();
                                setActiveIndex(0);
                            } else if (e.key === 'End') {
                                e.preventDefault();
                                setActiveIndex(Math.max(0, filtered.length - 1));
                            } else if (e.key === 'Enter') {
                                e.preventDefault();
                                if (filtered[activeIndex]) {
                                    onValueChange(filtered[activeIndex].value);
                                    setOpen(false);
                                    setQuery('');
                                } else if (onQuickCreate && query.trim()) {
                                    void handleQuickCreate();
                                }
                            } else if (e.key === 'Escape') {
                                setOpen(false);
                            }
                        }}
                        placeholder={searchPlaceholder}
                        autoFocus
                        className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                    />
                    {searching && (
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-muted-foreground" aria-hidden="true" />
                    )}
                    {query && !searching && (
                        <button
                            type="button"
                            onClick={() => setQuery('')}
                            className="rounded p-0.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                            aria-label="Limpiar búsqueda"
                        >
                            <X className="h-3.5 w-3.5" />
                        </button>
                    )}
                </div>

                <div
                    id={listboxId}
                    role="listbox"
                    className="max-h-60 overflow-y-auto p-1"
                >
                    {allowClear && !query.trim() && (
                        <button
                            type="button"
                            role="option"
                            aria-selected={!value}
                            onClick={() => {
                                onValueChange('');
                                setOpen(false);
                                setQuery('');
                            }}
                            className={cn(
                                'flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer',
                                !value && 'bg-accent/60 font-medium text-accent-foreground',
                            )}
                        >
                            <span>{clearLabel}</span>
                            {!value && <Check className="h-3.5 w-3.5 text-primary" />}
                        </button>
                    )}

                    {filtered.length === 0 ? (
                        <div className="px-3 py-4 text-center text-xs text-muted-foreground">
                            {searching ? 'Buscando...' : emptyText}
                        </div>
                    ) : (
                        filtered.map((opt, idx) => {
                            const isSelected = opt.value === value;
                            const isActive = idx === activeIndex;
                            return (
                                <button
                                    key={opt.value}
                                    id={`${listboxId}-opt-${idx}`}
                                    type="button"
                                    role="option"
                                    aria-selected={isSelected}
                                    onMouseEnter={() => setActiveIndex(idx)}
                                    onClick={() => {
                                        onValueChange(opt.value);
                                        setOpen(false);
                                        setQuery('');
                                    }}
                                    className={cn(
                                        'flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors cursor-pointer',
                                        isActive && 'bg-secondary',
                                        isSelected && 'bg-accent/70 text-accent-foreground',
                                    )}
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate font-medium text-foreground">
                                            {opt.label}
                                        </p>
                                        {opt.description && (
                                            <p className="truncate text-[11px] text-muted-foreground">
                                                {opt.description}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex shrink-0 items-center gap-1.5">
                                        {opt.meta && (
                                            <span className="text-xs font-semibold tabular-nums text-primary">
                                                {opt.meta}
                                            </span>
                                        )}
                                        {isSelected && <Check className="h-4 w-4 text-primary" />}
                                    </div>
                                </button>
                            );
                        })
                    )}
                </div>

                {onQuickCreate && query.trim() && !exactMatch && (
                    <div className="border-t border-border p-1.5">
                        {createError && (
                            <p className="px-2 pb-1 text-[11px] font-medium text-destructive">
                                {createError}
                            </p>
                        )}
                        <button
                            type="button"
                            disabled={creating}
                            onClick={() => void handleQuickCreate()}
                            className="flex w-full items-center gap-2 rounded-md bg-accent/70 px-2.5 py-2 text-left text-xs font-semibold text-accent-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 cursor-pointer"
                        >
                            {creating ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                            ) : (
                                <Plus className="h-3.5 w-3.5 text-primary" />
                            )}
                            <span className="truncate">
                                {creating
                                    ? 'Creando...'
                                    : `${quickCreateLabel} "${query.trim()}"`}
                            </span>
                        </button>
                    </div>
                )}
            </PopoverContent>
        </Popover>
    );
}
