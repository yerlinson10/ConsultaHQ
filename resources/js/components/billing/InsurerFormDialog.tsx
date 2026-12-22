import { useEffect, type FormEvent } from 'react';
import { useForm } from '@inertiajs/react';
import { Save, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { PHONE_MAX_LENGTH, formatPhone } from '@/lib/formatters';
import type { InsurerItem } from '@/types';

interface InsurerFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    insurer?: InsurerItem | null;
}

export function InsurerFormDialog({ open, onOpenChange, insurer }: InsurerFormDialogProps) {
    const isEditing = Boolean(insurer);

    const { data, setData, post, put, processing, errors, clearErrors } = useForm({
        name: '',
        code: '',
        phone: '',
        email: '',
        notes: '',
        is_active: true,
    });

    useEffect(() => {
        if (!open) return;
        clearErrors();

        if (insurer) {
            setData({
                name: insurer.name,
                code: insurer.code ?? '',
                phone: formatPhone(insurer.phone ?? ''),
                email: insurer.email ?? '',
                notes: insurer.notes ?? '',
                is_active: insurer.is_active !== false,
            });
        } else {
            setData({
                name: '',
                code: '',
                phone: '',
                email: '',
                notes: '',
                is_active: true,
            });
        }
    }, [open, insurer]);

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (isEditing && insurer) {
            put(`/billing/insurers/${insurer.id}`, options);
        } else {
            post('/billing/insurers', options);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-lg">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-primary" />
                        {isEditing ? 'Editar aseguradora / ARS' : 'Nueva aseguradora / ARS'}
                    </DialogTitle>
                    <DialogDescription>
                        Registra la aseguradora para configurar coberturas por procedimiento en el tarifario y seleccionarla en pacientes y consultas.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-3">
                        <div className="space-y-1.5 sm:col-span-2">
                            <Label htmlFor="ins_name">Nombre de la aseguradora *</Label>
                            <Input
                                id="ins_name"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                placeholder="Ej. ARS Humano, SeNaSa, Universal..."
                                required
                                autoFocus
                            />
                            {errors.name && (
                                <p className="text-xs font-medium text-destructive">{errors.name}</p>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="ins_code">Código</Label>
                            <Input
                                id="ins_code"
                                value={data.code}
                                onChange={(e) => setData('code', e.target.value.toUpperCase())}
                                placeholder="HUM"
                                className="font-mono uppercase"
                            />
                            {errors.code && (
                                <p className="text-xs font-medium text-destructive">{errors.code}</p>
                            )}
                        </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="ins_phone">Teléfono</Label>
                            <Input
                                id="ins_phone"
                                type="tel"
                                inputMode="numeric"
                                maxLength={PHONE_MAX_LENGTH}
                                value={data.phone}
                                onChange={(e) => setData('phone', formatPhone(e.target.value))}
                                placeholder="809-555-0100"
                            />
                            {errors.phone && (
                                <p className="text-xs font-medium text-destructive">{errors.phone}</p>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="ins_email">Correo (reclamaciones)</Label>
                            <Input
                                id="ins_email"
                                type="email"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                placeholder="reclamaciones@ars.do"
                            />
                            {errors.email && (
                                <p className="text-xs font-medium text-destructive">{errors.email}</p>
                            )}
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="ins_notes">Notas (opcional)</Label>
                        <Textarea
                            id="ins_notes"
                            rows={2}
                            value={data.notes}
                            onChange={(e) => setData('notes', e.target.value)}
                            placeholder="Ej. Requiere autorización previa para estudios..."
                            className="resize-none"
                        />
                        {errors.notes && (
                            <p className="text-xs font-medium text-destructive">{errors.notes}</p>
                        )}
                    </div>

                    {isEditing && (
                        <label className="flex items-center gap-2.5 text-sm text-foreground cursor-pointer">
                            <input
                                type="checkbox"
                                checked={data.is_active}
                                onChange={(e) => setData('is_active', e.target.checked)}
                                className="h-4 w-4 rounded border-input accent-primary"
                            />
                            Aseguradora activa
                        </label>
                    )}

                    <DialogFooter className="border-t border-border pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={processing}
                        >
                            Cancelar
                        </Button>
                        <Button type="submit" loading={processing} disabled={!data.name.trim()}>
                            <Save className="h-4 w-4" />
                            {isEditing ? 'Guardar cambios' : 'Crear aseguradora'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
