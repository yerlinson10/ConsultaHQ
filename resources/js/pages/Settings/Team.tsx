import { useState, type FormEvent } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import {
    Pencil,
    Plus,
    ShieldCheck,
    UserCheck,
    UserMinus,
    Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { SettingsLayout } from '@/layouts/SettingsLayout';
import { PHONE_MAX_LENGTH, formatPhone } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import type { StaffMemberItem, UserRole } from '@/types';

interface TeamProps {
    members: StaffMemberItem[];
    roleOptions: Array<{ value: UserRole; label: string }>;
}

export default function Team({ members, roleOptions }: TeamProps) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<StaffMemberItem | null>(null);
    const [toggleTarget, setToggleTarget] = useState<StaffMemberItem | null>(null);

    const form = useForm<{
        name: string;
        email: string;
        phone: string;
        role: UserRole;
        specialty: string;
        license_number: string;
        password: string;
    }>({
        name: '',
        email: '',
        phone: '',
        role: 'secretaria',
        specialty: '',
        license_number: '',
        password: '',
    });

    const openCreate = () => {
        setEditing(null);
        form.clearErrors();
        form.setData({
            name: '',
            email: '',
            phone: '',
            role: 'secretaria',
            specialty: '',
            license_number: '',
            password: '',
        });
        setDialogOpen(true);
    };

    const openEdit = (member: StaffMemberItem) => {
        setEditing(member);
        form.clearErrors();
        form.setData({
            name: member.name,
            email: member.email,
            phone: formatPhone(member.phone ?? ''),
            role: member.role,
            specialty: member.specialty ?? '',
            license_number: member.license_number ?? '',
            password: '',
        });
        setDialogOpen(true);
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const options = {
            preserveScroll: true,
            onSuccess: () => {
                setDialogOpen(false);
                form.reset('password');
            },
        };

        if (editing) {
            form.put(`/settings/team/${editing.id}`, options);
        } else {
            form.post('/settings/team', options);
        }
    };

    const confirmToggleActive = () => {
        if (!toggleTarget) return;
        router.patch(
            `/settings/team/${toggleTarget.id}/toggle-active`,
            {},
            {
                preserveScroll: true,
                onFinish: () => setToggleTarget(null),
            },
        );
    };

    return (
        <SettingsLayout wide>
            <Head title="Equipo y usuarios — Configuración" />

            <Card>
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <CardTitle className="flex items-center gap-2">
                            <Users className="h-4 w-4 text-primary" />
                            Equipo y usuarios del consultorio
                        </CardTitle>
                        <CardDescription>
                            Administra médicos y secretarias con acceso a ConsultaHQ. Las cuentas desactivadas pierden acceso de inmediato.
                        </CardDescription>
                    </div>
                    <Button type="button" size="sm" onClick={openCreate}>
                        <Plus className="h-4 w-4" />
                        Nuevo usuario
                    </Button>
                </CardHeader>

                <CardContent>
                    <div className="divide-y divide-border rounded-xl border border-border">
                        {members.map((member) => (
                            <div
                                key={member.id}
                                className={cn(
                                    'flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between',
                                    !member.is_active && 'bg-muted/30 opacity-75',
                                )}
                            >
                                <div className="min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <p className="font-semibold text-foreground">{member.name}</p>
                                        <Badge variant={member.role === 'doctor' ? 'clinical' : 'operational'}>
                                            {member.role_label}
                                        </Badge>
                                        {member.is_current_user && (
                                            <Badge variant="outline" className="text-[10px]">
                                                Tú
                                            </Badge>
                                        )}
                                        {!member.is_active && (
                                            <Badge variant="destructive" className="text-[10px]">
                                                Inactivo
                                            </Badge>
                                        )}
                                        {member.two_factor_enabled && (
                                            <span
                                                className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0 text-[10px] font-medium text-emerald-700 dark:text-emerald-300"
                                                title="Verificación en dos pasos activa"
                                            >
                                                <ShieldCheck className="h-3 w-3" />
                                                2FA
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        {member.email}
                                        {member.phone ? ` · ${member.phone}` : ''}
                                        {member.specialty ? ` · ${member.specialty}` : ''}
                                        {member.license_number ? ` · Lic. ${member.license_number}` : ''}
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() => openEdit(member)}
                                    >
                                        <Pencil className="h-3.5 w-3.5" />
                                        Editar
                                    </Button>

                                    {!member.is_current_user && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant={member.is_active ? 'ghost' : 'outline'}
                                            className={
                                                member.is_active
                                                    ? 'text-destructive hover:bg-destructive/10 hover:text-destructive'
                                                    : ''
                                            }
                                            onClick={() => setToggleTarget(member)}
                                        >
                                            {member.is_active ? (
                                                <>
                                                    <UserMinus className="h-3.5 w-3.5" />
                                                    Desactivar
                                                </>
                                            ) : (
                                                <>
                                                    <UserCheck className="h-3.5 w-3.5" />
                                                    Reactivar
                                                </>
                                            )}
                                        </Button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>

            {/* Create / Edit Staff Member Dialog */}
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle>
                            {editing ? 'Editar miembro del equipo' : 'Nuevo miembro del equipo'}
                        </DialogTitle>
                        <DialogDescription>
                            {editing
                                ? 'Actualiza los datos, rol o restablece la contraseña de este usuario.'
                                : 'Crea una cuenta para un médico o personal de recepción.'}
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label htmlFor="staff_name">Nombre completo *</Label>
                                <Input
                                    id="staff_name"
                                    required
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.target.value)}
                                    placeholder="Ej. Dra. Laura Gómez / María Pérez"
                                />
                                {form.errors.name && (
                                    <p className="text-xs text-destructive">{form.errors.name}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="staff_email">Correo electrónico *</Label>
                                <Input
                                    id="staff_email"
                                    type="email"
                                    required
                                    value={form.data.email}
                                    onChange={(e) => form.setData('email', e.target.value)}
                                    placeholder="usuario@consultahq.do"
                                />
                                {form.errors.email && (
                                    <p className="text-xs text-destructive">{form.errors.email}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="staff_phone">Teléfono</Label>
                                <Input
                                    id="staff_phone"
                                    type="tel"
                                    inputMode="numeric"
                                    maxLength={PHONE_MAX_LENGTH}
                                    value={form.data.phone}
                                    onChange={(e) =>
                                        form.setData('phone', formatPhone(e.target.value))
                                    }
                                    placeholder="809-555-0100"
                                />
                                {form.errors.phone && (
                                    <p className="text-xs text-destructive">{form.errors.phone}</p>
                                )}
                            </div>

                            <div className="space-y-1.5 sm:col-span-2">
                                <Label htmlFor="staff_role">Rol *</Label>
                                <Select
                                    value={form.data.role}
                                    disabled={Boolean(editing?.is_current_user)}
                                    onValueChange={(value) => form.setData('role', value as UserRole)}
                                >
                                    <SelectTrigger id="staff_role">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {roleOptions.map((opt) => (
                                            <SelectItem key={opt.value} value={opt.value}>
                                                {opt.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {form.errors.role && (
                                    <p className="text-xs text-destructive">{form.errors.role}</p>
                                )}
                            </div>

                            {form.data.role === 'doctor' && (
                                <>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="staff_specialty">Especialidad</Label>
                                        <Input
                                            id="staff_specialty"
                                            value={form.data.specialty}
                                            onChange={(e) => form.setData('specialty', e.target.value)}
                                            placeholder="Ej. Cardiología"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="staff_license">Exequátur / Licencia</Label>
                                        <Input
                                            id="staff_license"
                                            value={form.data.license_number}
                                            onChange={(e) =>
                                                form.setData('license_number', e.target.value)
                                            }
                                            placeholder="Ej. MED-20491"
                                        />
                                    </div>
                                </>
                            )}

                            <div className="space-y-1.5 sm:col-span-2">
                                <Label htmlFor="staff_password">
                                    {editing
                                        ? 'Nueva contraseña (opcional — dejar vacío para no cambiar)'
                                        : 'Contraseña inicial *'}
                                </Label>
                                <Input
                                    id="staff_password"
                                    type="password"
                                    autoComplete="new-password"
                                    required={!editing}
                                    minLength={8}
                                    value={form.data.password}
                                    onChange={(e) => form.setData('password', e.target.value)}
                                    placeholder="Mínimo 8 caracteres"
                                />
                                {form.errors.password && (
                                    <p className="text-xs text-destructive">{form.errors.password}</p>
                                )}
                            </div>
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setDialogOpen(false)}
                                disabled={form.processing}
                            >
                                Cancelar
                            </Button>
                            <Button type="submit" loading={form.processing}>
                                {editing ? 'Guardar cambios' : 'Crear usuario'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <ConfirmDialog
                open={Boolean(toggleTarget)}
                onOpenChange={(open) => !open && setToggleTarget(null)}
                title={toggleTarget?.is_active ? 'Desactivar usuario' : 'Reactivar usuario'}
                description={
                    toggleTarget?.is_active
                        ? `¿Seguro que deseas desactivar a ${toggleTarget.name}? Su sesión actual quedará invalidada de inmediato y no podrá ingresar.`
                        : `¿Deseas reactivar el acceso de ${toggleTarget?.name ?? ''}?`
                }
                confirmLabel={toggleTarget?.is_active ? 'Desactivar cuenta' : 'Reactivar cuenta'}
                destructive={Boolean(toggleTarget?.is_active)}
                onConfirm={confirmToggleActive}
            />
        </SettingsLayout>
    );
}
