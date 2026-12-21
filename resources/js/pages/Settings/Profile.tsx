import type { FormEvent } from 'react';
import { Head, useForm } from '@inertiajs/react';
import { Mail, Phone, Save, User as UserIcon } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SettingsLayout } from '@/layouts/SettingsLayout';
import { PHONE_MAX_LENGTH, formatPhone } from '@/lib/formatters';

interface ProfileData {
    name: string;
    email: string;
    phone: string;
    role_label: string;
    is_active: boolean;
    created_at: string | null;
}

interface ProfileProps {
    profile: ProfileData;
}

function getInitials(name: string): string {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('');
}

export default function Profile({ profile }: ProfileProps) {
    const { data, setData, patch, processing, errors, isDirty } = useForm({
        name: profile.name,
        email: profile.email,
        phone: formatPhone(profile.phone),
    });

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        patch('/settings/profile', {
            preserveScroll: true,
        });
    };

    return (
        <SettingsLayout>
            <Head title="Perfil — Configuración" />

            <div className="space-y-6">
                <Card>
                    <CardHeader>
                        <div className="flex flex-wrap items-center gap-4">
                            <Avatar className="h-14 w-14">
                                <AvatarFallback className="text-base font-semibold">
                                    {getInitials(data.name || profile.name)}
                                </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <CardTitle className="truncate">{profile.name}</CardTitle>
                                    <Badge variant="clinical">{profile.role_label}</Badge>
                                </div>
                                <CardDescription className="truncate">
                                    {profile.email}
                                    {profile.created_at && (
                                        <>
                                            {' · Miembro desde '}
                                            {new Date(profile.created_at).toLocaleDateString('es-ES', {
                                                year: 'numeric',
                                                month: 'long',
                                            })}
                                        </>
                                    )}
                                </CardDescription>
                            </div>
                        </div>
                    </CardHeader>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Información personal</CardTitle>
                        <CardDescription>
                            Actualiza tu nombre, correo electrónico de acceso y teléfono de contacto.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmit} className="space-y-5">
                            <div className="space-y-1.5">
                                <Label htmlFor="name" className="flex items-center gap-1.5">
                                    <UserIcon className="h-3.5 w-3.5 text-muted-foreground" />
                                    Nombre completo
                                </Label>
                                <Input
                                    id="name"
                                    type="text"
                                    autoComplete="name"
                                    required
                                    value={data.name}
                                    aria-invalid={Boolean(errors.name)}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder="Ej. Dra. Elena Vargas"
                                />
                                {errors.name && (
                                    <p className="text-xs text-destructive">{errors.name}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="email" className="flex items-center gap-1.5">
                                    <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                                    Correo electrónico
                                </Label>
                                <Input
                                    id="email"
                                    type="email"
                                    autoComplete="email"
                                    required
                                    value={data.email}
                                    aria-invalid={Boolean(errors.email)}
                                    onChange={(e) => setData('email', e.target.value)}
                                    placeholder="correo@consultahq.test"
                                />
                                {errors.email && (
                                    <p className="text-xs text-destructive">{errors.email}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="phone" className="flex items-center gap-1.5">
                                    <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                                    Teléfono personal
                                </Label>
                                <Input
                                    id="phone"
                                    type="tel"
                                    inputMode="numeric"
                                    autoComplete="tel"
                                    maxLength={PHONE_MAX_LENGTH}
                                    value={data.phone}
                                    aria-invalid={Boolean(errors.phone)}
                                    onChange={(e) => setData('phone', formatPhone(e.target.value))}
                                    placeholder="809-555-0100"
                                />
                                {errors.phone && (
                                    <p className="text-xs text-destructive">{errors.phone}</p>
                                )}
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-2">
                                <Button type="submit" disabled={processing || !isDirty}>
                                    <Save className="h-4 w-4" />
                                    {processing ? 'Guardando...' : 'Guardar cambios'}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </div>
        </SettingsLayout>
    );
}
