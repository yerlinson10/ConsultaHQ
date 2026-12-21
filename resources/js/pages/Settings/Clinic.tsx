import { useRef, type FormEvent } from 'react';
import { Head, useForm } from '@inertiajs/react';
import { Building2, ImagePlus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SettingsLayout } from '@/layouts/SettingsLayout';
import { PHONE_MAX_LENGTH, formatPhone } from '@/lib/formatters';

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

interface ClinicProps {
    doctorProfile: DoctorProfile;
}

export default function Clinic({ doctorProfile }: ClinicProps) {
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
        clinic_phone: formatPhone(doctorProfile.clinic_phone),
        specialty: doctorProfile.specialty,
        license_number: doctorProfile.license_number,
        signature: null,
        stamp: null,
        remove_signature: false,
        remove_stamp: false,
    });

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        post('/settings/clinic', {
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
        <SettingsLayout wide>
            <Head title="Consultorio — Configuración" />

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-primary" />
                        Datos del consultorio y profesional
                    </CardTitle>
                    <CardDescription>
                        Estos datos, junto con tu firma digital y sello, aparecerán en todos los documentos PDF generados.
                    </CardDescription>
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
                                    type="tel"
                                    inputMode="numeric"
                                    maxLength={PHONE_MAX_LENGTH}
                                    value={data.clinic_phone}
                                    onChange={(e) =>
                                        setData('clinic_phone', formatPhone(e.target.value))
                                    }
                                    placeholder="809-555-0100"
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
                            <div className="space-y-3 rounded-lg border border-border bg-muted/40 p-4">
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
                                            className="h-7 text-xs text-destructive hover:bg-destructive/10"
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
                            <div className="space-y-3 rounded-lg border border-border bg-muted/40 p-4">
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
                                            className="h-7 text-xs text-destructive hover:bg-destructive/10"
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
                                {processing ? 'Guardando...' : 'Guardar consultorio'}
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </SettingsLayout>
    );
}
