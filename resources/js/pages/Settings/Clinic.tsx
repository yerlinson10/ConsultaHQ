import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Head, useForm } from '@inertiajs/react';
import { Building2, Globe, ImagePlus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import type { CurrencyOption } from '@/types';

interface DoctorProfile {
    name: string;
    email: string;
    clinic_name: string;
    clinic_address: string;
    clinic_phone: string;
    clinic_rnc?: string;
    clinic_email?: string;
    clinic_website?: string;
    specialty: string;
    default_currency: string;
    timezone?: string;
    license_number: string;
    has_signature: boolean;
    has_stamp: boolean;
    has_clinic_logo?: boolean;
    signature_url: string | null;
    stamp_url: string | null;
    clinic_logo_url?: string | null;
}

interface TimezoneOption {
    value: string;
    label: string;
}

interface ClinicProps {
    doctorProfile: DoctorProfile;
    currencies: CurrencyOption[];
    timezones?: TimezoneOption[];
}

export default function Clinic({
    doctorProfile,
    currencies,
    timezones = [],
}: ClinicProps) {
    const logoRef = useRef<HTMLInputElement>(null);
    const signatureRef = useRef<HTMLInputElement>(null);
    const stampRef = useRef<HTMLInputElement>(null);

    const [logoPreview, setLogoPreview] = useState<string | null>(null);
    const [signaturePreview, setSignaturePreview] = useState<string | null>(null);
    const [stampPreview, setStampPreview] = useState<string | null>(null);

    useEffect(() => {
        return () => {
            if (logoPreview) URL.revokeObjectURL(logoPreview);
            if (signaturePreview) URL.revokeObjectURL(signaturePreview);
            if (stampPreview) URL.revokeObjectURL(stampPreview);
        };
    }, [logoPreview, signaturePreview, stampPreview]);

    const { data, setData, post, processing, errors, isDirty, setDefaults } = useForm<{
        clinic_name: string;
        clinic_address: string;
        clinic_phone: string;
        clinic_rnc: string;
        clinic_email: string;
        clinic_website: string;
        specialty: string;
        default_currency: string;
        timezone: string;
        license_number: string;
        clinic_logo: File | null;
        signature: File | null;
        stamp: File | null;
        remove_clinic_logo: boolean;
        remove_signature: boolean;
        remove_stamp: boolean;
    }>({
        clinic_name: doctorProfile.clinic_name,
        clinic_address: doctorProfile.clinic_address,
        clinic_phone: formatPhone(doctorProfile.clinic_phone),
        clinic_rnc: doctorProfile.clinic_rnc ?? '',
        clinic_email: doctorProfile.clinic_email ?? '',
        clinic_website: doctorProfile.clinic_website ?? '',
        specialty: doctorProfile.specialty,
        default_currency: doctorProfile.default_currency || 'DOP',
        timezone: doctorProfile.timezone || 'America/Santo_Domingo',
        license_number: doctorProfile.license_number,
        clinic_logo: null,
        signature: null,
        stamp: null,
        remove_clinic_logo: false,
        remove_signature: false,
        remove_stamp: false,
    });

    const handleFileSelect = (
        file: File | null,
        field: 'clinic_logo' | 'signature' | 'stamp',
        removeField: 'remove_clinic_logo' | 'remove_signature' | 'remove_stamp',
        prevPreview: string | null,
        setPreview: (url: string | null) => void,
    ) => {
        if (prevPreview) URL.revokeObjectURL(prevPreview);
        setPreview(file ? URL.createObjectURL(file) : null);
        setData((prev) => ({
            ...prev,
            [field]: file,
            [removeField]: false,
        }));
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        post('/settings/clinic', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                if (logoPreview) URL.revokeObjectURL(logoPreview);
                if (signaturePreview) URL.revokeObjectURL(signaturePreview);
                if (stampPreview) URL.revokeObjectURL(stampPreview);
                setLogoPreview(null);
                setSignaturePreview(null);
                setStampPreview(null);
                setData((prev) => ({
                    ...prev,
                    clinic_logo: null,
                    signature: null,
                    stamp: null,
                    remove_clinic_logo: false,
                    remove_signature: false,
                    remove_stamp: false,
                }));
                if (logoRef.current) logoRef.current.value = '';
                if (signatureRef.current) signatureRef.current.value = '';
                if (stampRef.current) stampRef.current.value = '';
                setDefaults();
            },
        });
    };

    const activeLogoSrc = !data.remove_clinic_logo
        ? (logoPreview ?? doctorProfile.clinic_logo_url ?? null)
        : null;
    const activeSignatureSrc = !data.remove_signature
        ? (signaturePreview ?? doctorProfile.signature_url ?? null)
        : null;
    const activeStampSrc = !data.remove_stamp
        ? (stampPreview ?? doctorProfile.stamp_url ?? null)
        : null;

    return (
        <SettingsLayout wide>
            <Head title="Consultorio — Configuración" />

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-primary" />
                        Datos del consultorio, marca y profesional
                    </CardTitle>
                    <CardDescription>
                        Estos datos, junto con tu logotipo, firma digital y sello, aparecerán en recetas, informes, certificados y recibos PDF.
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
                                {errors.clinic_name && (
                                    <p className="text-xs text-destructive">{errors.clinic_name}</p>
                                )}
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
                                {errors.clinic_phone && (
                                    <p className="text-xs text-destructive">{errors.clinic_phone}</p>
                                )}
                            </div>
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label htmlFor="clinic_address">Dirección</Label>
                                <Input
                                    id="clinic_address"
                                    value={data.clinic_address}
                                    onChange={(e) => setData('clinic_address', e.target.value)}
                                    placeholder="Av. Principal, Torre Médica, Suite 402"
                                />
                                {errors.clinic_address && (
                                    <p className="text-xs text-destructive">{errors.clinic_address}</p>
                                )}
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="clinic_rnc">RNC / Identificación fiscal</Label>
                                <Input
                                    id="clinic_rnc"
                                    value={data.clinic_rnc}
                                    onChange={(e) => setData('clinic_rnc', e.target.value)}
                                    placeholder="Ej. 1-31-00000-1"
                                    className="font-mono"
                                />
                                {errors.clinic_rnc && (
                                    <p className="text-xs text-destructive">{errors.clinic_rnc}</p>
                                )}
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="clinic_email">Correo del consultorio</Label>
                                <Input
                                    id="clinic_email"
                                    type="email"
                                    value={data.clinic_email}
                                    onChange={(e) => setData('clinic_email', e.target.value)}
                                    placeholder="recepcion@tumedico.do"
                                />
                                {errors.clinic_email && (
                                    <p className="text-xs text-destructive">{errors.clinic_email}</p>
                                )}
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="clinic_website">Sitio web (opcional)</Label>
                                <Input
                                    id="clinic_website"
                                    type="url"
                                    value={data.clinic_website}
                                    onChange={(e) => setData('clinic_website', e.target.value)}
                                    placeholder="https://tumedico.do"
                                />
                                {errors.clinic_website && (
                                    <p className="text-xs text-destructive">{errors.clinic_website}</p>
                                )}
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="specialty">Especialidad</Label>
                                <Input
                                    id="specialty"
                                    value={data.specialty}
                                    onChange={(e) => setData('specialty', e.target.value)}
                                    placeholder="Ej. Medicina Interna"
                                />
                                {errors.specialty && (
                                    <p className="text-xs text-destructive">{errors.specialty}</p>
                                )}
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="license_number">Exequátur / Licencia médica</Label>
                                <Input
                                    id="license_number"
                                    value={data.license_number}
                                    onChange={(e) => setData('license_number', e.target.value)}
                                    placeholder="Ej. MED-20491"
                                />
                                {errors.license_number && (
                                    <p className="text-xs text-destructive">{errors.license_number}</p>
                                )}
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="default_currency">Moneda predeterminada</Label>
                                <Select
                                    value={data.default_currency}
                                    onValueChange={(value) => setData('default_currency', value)}
                                >
                                    <SelectTrigger id="default_currency">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {currencies.map((c) => (
                                            <SelectItem key={c.value} value={c.value}>
                                                {c.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.default_currency && (
                                    <p className="text-xs text-destructive">
                                        {errors.default_currency}
                                    </p>
                                )}
                            </div>

                            {timezones.length > 0 && (
                                <div className="space-y-1.5 sm:col-span-2">
                                    <Label htmlFor="clinic_timezone" className="flex items-center gap-1.5">
                                        <Globe className="h-3.5 w-3.5 text-primary" />
                                        Zona horaria del consultorio
                                    </Label>
                                    <Select
                                        value={data.timezone}
                                        onValueChange={(value) => setData('timezone', value)}
                                    >
                                        <SelectTrigger id="clinic_timezone" className="max-w-md">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {timezones.map((tz) => (
                                                <SelectItem key={tz.value} value={tz.value}>
                                                    {tz.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <p className="text-xs text-muted-foreground">
                                        Define el cierre del día en Dashboard, Agenda, Caja y fecha impresa en los PDFs.
                                    </p>
                                    {errors.timezone && (
                                        <p className="text-xs text-destructive">{errors.timezone}</p>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Brand & Clinical Assets */}
                        <div className="grid gap-4 lg:grid-cols-3">
                            {/* Clinic Logo upload */}
                            <div className="space-y-3 rounded-lg border border-border bg-muted/40 p-4">
                                <div className="flex items-center justify-between">
                                    <Label htmlFor="clinic_logo" className="flex items-center gap-1.5">
                                        <ImagePlus className="h-4 w-4 text-primary" />
                                        Logotipo del consultorio
                                    </Label>
                                    {(doctorProfile.has_clinic_logo || logoPreview) &&
                                        !data.remove_clinic_logo && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="ghost"
                                                className="h-7 text-xs text-destructive hover:bg-destructive/10"
                                                onClick={() => {
                                                    if (logoPreview) URL.revokeObjectURL(logoPreview);
                                                    setLogoPreview(null);
                                                    if (logoRef.current) logoRef.current.value = '';
                                                    setData((prev) => ({
                                                        ...prev,
                                                        clinic_logo: null,
                                                        remove_clinic_logo: true,
                                                    }));
                                                }}
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                                Quitar
                                            </Button>
                                        )}
                                </div>
                                {activeLogoSrc && (
                                    <div className="flex h-24 items-center justify-center rounded-md border border-dashed border-border bg-white p-2">
                                        <img
                                            src={activeLogoSrc}
                                            alt="Vista previa del logotipo"
                                            className="max-h-20 max-w-full object-contain"
                                        />
                                    </div>
                                )}
                                <Input
                                    ref={logoRef}
                                    id="clinic_logo"
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp"
                                    onChange={(e) =>
                                        handleFileSelect(
                                            e.target.files?.[0] ?? null,
                                            'clinic_logo',
                                            'remove_clinic_logo',
                                            logoPreview,
                                            setLogoPreview,
                                        )
                                    }
                                />
                                <p className="text-[11px] text-muted-foreground">
                                    Aparecerá en el membrete de PDFs (máx. 2 MB).
                                </p>
                                {errors.clinic_logo && (
                                    <p className="text-xs text-destructive">{errors.clinic_logo}</p>
                                )}
                            </div>

                            {/* Signature upload */}
                            <div className="space-y-3 rounded-lg border border-border bg-muted/40 p-4">
                                <div className="flex items-center justify-between">
                                    <Label htmlFor="signature" className="flex items-center gap-1.5">
                                        <ImagePlus className="h-4 w-4 text-primary" />
                                        Firma digital
                                    </Label>
                                    {(doctorProfile.has_signature || signaturePreview) &&
                                        !data.remove_signature && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="ghost"
                                                className="h-7 text-xs text-destructive hover:bg-destructive/10"
                                                onClick={() => {
                                                    if (signaturePreview)
                                                        URL.revokeObjectURL(signaturePreview);
                                                    setSignaturePreview(null);
                                                    if (signatureRef.current)
                                                        signatureRef.current.value = '';
                                                    setData((prev) => ({
                                                        ...prev,
                                                        signature: null,
                                                        remove_signature: true,
                                                    }));
                                                }}
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                                Quitar
                                            </Button>
                                        )}
                                </div>
                                {activeSignatureSrc && (
                                    <div className="flex h-24 items-center justify-center rounded-md border border-dashed border-border bg-white p-2">
                                        <img
                                            src={activeSignatureSrc}
                                            alt="Vista previa de firma digital"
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
                                        handleFileSelect(
                                            e.target.files?.[0] ?? null,
                                            'signature',
                                            'remove_signature',
                                            signaturePreview,
                                            setSignaturePreview,
                                        )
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
                                    {(doctorProfile.has_stamp || stampPreview) &&
                                        !data.remove_stamp && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="ghost"
                                                className="h-7 text-xs text-destructive hover:bg-destructive/10"
                                                onClick={() => {
                                                    if (stampPreview) URL.revokeObjectURL(stampPreview);
                                                    setStampPreview(null);
                                                    if (stampRef.current) stampRef.current.value = '';
                                                    setData((prev) => ({
                                                        ...prev,
                                                        stamp: null,
                                                        remove_stamp: true,
                                                    }));
                                                }}
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                                Quitar
                                            </Button>
                                        )}
                                </div>
                                {activeStampSrc && (
                                    <div className="flex h-24 items-center justify-center rounded-md border border-dashed border-border bg-white p-2">
                                        <img
                                            src={activeStampSrc}
                                            alt="Vista previa de sello médico"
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
                                        handleFileSelect(
                                            e.target.files?.[0] ?? null,
                                            'stamp',
                                            'remove_stamp',
                                            stampPreview,
                                            setStampPreview,
                                        )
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

                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                            <span className="text-xs text-muted-foreground">
                                {isDirty ? 'Tienes cambios sin guardar.' : 'Información al día.'}
                            </span>
                            <Button type="submit" loading={processing}>
                                <Save className="h-4 w-4" />
                                Guardar consultorio
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </SettingsLayout>
    );
}
