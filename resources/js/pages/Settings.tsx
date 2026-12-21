import { useRef, type FormEvent } from 'react';
import { Head, useForm, usePage } from '@inertiajs/react';
import { Building2, ImagePlus, Save, Shield, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AppLayout } from '@/layouts/AppLayout';
import type { SharedPageProps } from '@/types';

interface AuditLogItem {
    id: number;
    user_name: string;
    action: 'created' | 'updated' | 'deleted';
    auditable_type: string;
    auditable_id: number;
    created_at: string | null;
}

interface DoctorProfile {
    name: string;
    email: string;
    clinic_name: string;
    clinic_address: string;
    clinic_phone: string;
    specialty: string;
    license_number: string;
    has_signature: boolean;
    has_stamp: boolean;
    signature_url: string | null;
    stamp_url: string | null;
}

interface SettingsProps {
    doctorProfile: DoctorProfile;
    recentLogs: AuditLogItem[];
}

const ACTION_LABELS: Record<string, string> = {
    created: 'Creación',
    updated: 'Actualización',
    deleted: 'Eliminación',
};

export default function Settings({ doctorProfile, recentLogs }: SettingsProps) {
    const { flash } = usePage<SharedPageProps>().props;
    const signatureRef = useRef<HTMLInputElement>(null);
    const stampRef = useRef<HTMLInputElement>(null);

    const { data, setData, post, processing, errors } = useForm<{
        clinic_name: string;
        clinic_address: string;
        clinic_phone: string;
        specialty: string;
        license_number: string;
        signature: File | null;
        stamp: File | null;
        remove_signature: boolean;
        remove_stamp: boolean;
    }>({
        clinic_name: doctorProfile.clinic_name,
        clinic_address: doctorProfile.clinic_address,
        clinic_phone: doctorProfile.clinic_phone,
        specialty: doctorProfile.specialty,
        license_number: doctorProfile.license_number,
        signature: null,
        stamp: null,
        remove_signature: false,
        remove_stamp: false,
    });

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        post('/settings/profile', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setData((prev) => ({
                    ...prev,
                    signature: null,
                    stamp: null,
                    remove_signature: false,
                    remove_stamp: false,
                }));
                if (signatureRef.current) signatureRef.current.value = '';
                if (stampRef.current) stampRef.current.value = '';
            },
        });
    };

    return (
        <AppLayout
            title="Configuración"
            subtitle="Perfil del consultorio, firma/sello para PDFs y registro de auditoría"
        >
            <Head title="Configuración" />

            <div className="space-y-4">
                {flash.success && (
                    <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800">
                        {flash.success}
                    </div>
                )}

                <Tabs defaultValue="profile">
                    <TabsList>
                        <TabsTrigger value="profile">
                            <Building2 className="h-4 w-4" />
                            Perfil del consultorio
                        </TabsTrigger>
                        <TabsTrigger value="audit">
                            <Shield className="h-4 w-4" />
                            Auditoría ({recentLogs.length})
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="profile">
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle>Datos del consultorio y profesional</CardTitle>
                                    <CardDescription>
                                        Estos datos, junto con tu firma digital y sello, aparecerán en todos los PDFs generados con Gotenberg.
                                    </CardDescription>
                                </div>
                                <Badge variant="clinical">Exclusivo médico</Badge>
                            </CardHeader>
                            <CardContent>
                                <form onSubmit={handleSubmit} className="space-y-6">
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="clinic_name">Nombre de la clínica / consultorio</Label>
                                            <Input
                                                id="clinic_name"
                                                value={data.clinic_name}
                                                onChange={(e) => setData('clinic_name', e.target.value)}
                                                placeholder="Ej. Centro Médico ConsultaHQ"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="clinic_phone">Teléfono del consultorio</Label>
                                            <Input
                                                id="clinic_phone"
                                                value={data.clinic_phone}
                                                onChange={(e) => setData('clinic_phone', e.target.value)}
                                                placeholder="Ej. 809-555-0100"
                                            />
                                        </div>
                                        <div className="space-y-1.5 sm:col-span-2">
                                            <Label htmlFor="clinic_address">Dirección</Label>
                                            <Input
                                                id="clinic_address"
                                                value={data.clinic_address}
                                                onChange={(e) => setData('clinic_address', e.target.value)}
                                                placeholder="Av. Principal, Torre Médica, Suite 402"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="specialty">Especialidad</Label>
                                            <Input
                                                id="specialty"
                                                value={data.specialty}
                                                onChange={(e) => setData('specialty', e.target.value)}
                                                placeholder="Ej. Medicina Interna"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="license_number">Exequátur / Licencia médica</Label>
                                            <Input
                                                id="license_number"
                                                value={data.license_number}
                                                onChange={(e) => setData('license_number', e.target.value)}
                                                placeholder="Ej. MED-20491"
                                            />
                                        </div>
                                    </div>

                                    <div className="grid gap-4 sm:grid-cols-2">
                                        {/* Signature upload */}
                                        <div className="space-y-3 rounded-lg border border-border bg-background/60 p-4">
                                            <div className="flex items-center justify-between">
                                                <Label htmlFor="signature" className="flex items-center gap-1.5">
                                                    <ImagePlus className="h-4 w-4 text-primary" />
                                                    Firma digital
                                                </Label>
                                                {doctorProfile.has_signature && !data.remove_signature && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        className="h-7 text-xs text-destructive hover:bg-red-50"
                                                        onClick={() => setData('remove_signature', true)}
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                        Quitar
                                                    </Button>
                                                )}
                                            </div>
                                            {doctorProfile.signature_url && !data.remove_signature && (
                                                <div className="flex h-24 items-center justify-center rounded-md border border-dashed border-border bg-white p-2">
                                                    <img
                                                        src={doctorProfile.signature_url}
                                                        alt="Firma digital actual"
                                                        className="max-h-20 max-w-full object-contain"
                                                    />
                                                </div>
                                            )}
                                            <Input
                                                ref={signatureRef}
                                                id="signature"
                                                type="file"
                                                accept="image/png,image/jpeg,image/webp"
                                                onChange={(e) =>
                                                    setData({
                                                        ...data,
                                                        signature: e.target.files?.[0] ?? null,
                                                        remove_signature: false,
                                                    })
                                                }
                                            />
                                            <p className="text-[11px] text-muted-foreground">
                                                PNG transparente recomendado (máx. 2 MB).
                                            </p>
                                            {errors.signature && (
                                                <p className="text-xs text-destructive">{errors.signature}</p>
                                            )}
                                        </div>

                                        {/* Stamp upload */}
                                        <div className="space-y-3 rounded-lg border border-border bg-background/60 p-4">
                                            <div className="flex items-center justify-between">
                                                <Label htmlFor="stamp" className="flex items-center gap-1.5">
                                                    <ImagePlus className="h-4 w-4 text-primary" />
                                                    Sello médico
                                                </Label>
                                                {doctorProfile.has_stamp && !data.remove_stamp && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        className="h-7 text-xs text-destructive hover:bg-red-50"
                                                        onClick={() => setData('remove_stamp', true)}
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                        Quitar
                                                    </Button>
                                                )}
                                            </div>
                                            {doctorProfile.stamp_url && !data.remove_stamp && (
                                                <div className="flex h-24 items-center justify-center rounded-md border border-dashed border-border bg-white p-2">
                                                    <img
                                                        src={doctorProfile.stamp_url}
                                                        alt="Sello médico actual"
                                                        className="max-h-20 max-w-full object-contain"
                                                    />
                                                </div>
                                            )}
                                            <Input
                                                ref={stampRef}
                                                id="stamp"
                                                type="file"
                                                accept="image/png,image/jpeg,image/webp"
                                                onChange={(e) =>
                                                    setData({
                                                        ...data,
                                                        stamp: e.target.files?.[0] ?? null,
                                                        remove_stamp: false,
                                                    })
                                                }
                                            />
                                            <p className="text-[11px] text-muted-foreground">
                                                PNG transparente recomendado (máx. 2 MB).
                                            </p>
                                            {errors.stamp && (
                                                <p className="text-xs text-destructive">{errors.stamp}</p>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex justify-end">
                                        <Button type="submit" disabled={processing}>
                                            <Save className="h-4 w-4" />
                                            {processing ? 'Guardando...' : 'Guardar configuración'}
                                        </Button>
                                    </div>
                                </form>
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="audit">
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle>Auditoría reciente</CardTitle>
                                    <CardDescription>
                                        Registro de cambios auditados (created, updated, deleted) sobre los modelos del sistema.
                                    </CardDescription>
                                </div>
                                <Badge variant="clinical">Exclusivo médico</Badge>
                            </CardHeader>
                            <CardContent>
                                {recentLogs.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 text-center">
                                        <Shield className="h-8 w-8 text-muted-foreground" />
                                        <p className="mt-3 text-sm font-medium text-foreground">
                                            Sin eventos de auditoría todavía
                                        </p>
                                        <p className="mt-1 text-sm text-muted-foreground">
                                            Cada alta, edición o eliminación quedará registrada en audit_logs.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-sm">
                                            <thead className="border-b border-border text-xs text-muted-foreground">
                                                <tr>
                                                    <th className="py-2.5 pr-4 font-medium">Usuario</th>
                                                    <th className="py-2.5 pr-4 font-medium">Acción</th>
                                                    <th className="py-2.5 pr-4 font-medium">Entidad</th>
                                                    <th className="py-2.5 font-medium">Fecha</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-border">
                                                {recentLogs.map((log) => (
                                                    <tr key={log.id}>
                                                        <td className="py-3 pr-4 font-medium">
                                                            {log.user_name}
                                                        </td>
                                                        <td className="py-3 pr-4">
                                                            <Badge
                                                                variant={
                                                                    log.action === 'deleted'
                                                                        ? 'destructive'
                                                                        : 'outline'
                                                                }
                                                            >
                                                                {ACTION_LABELS[log.action] ?? log.action}
                                                            </Badge>
                                                        </td>
                                                        <td className="py-3 pr-4 text-muted-foreground">
                                                            {log.auditable_type} #{log.auditable_id}
                                                        </td>
                                                        <td className="py-3 text-muted-foreground">
                                                            {log.created_at
                                                                ? new Date(log.created_at).toLocaleString('es-ES')
                                                                : '—'}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            </div>
        </AppLayout>
    );
}
