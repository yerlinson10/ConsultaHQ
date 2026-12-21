import { useState, type FormEvent } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, KeyRound, ShieldCheck, Stethoscope } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function TwoFactorChallenge() {
    const [useRecovery, setUseRecovery] = useState(false);

    const { data, setData, post, processing, errors, clearErrors } = useForm({
        code: '',
        recovery_code: '',
    });

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        post('/two-factor-challenge');
    };

    const toggleMode = () => {
        clearErrors();
        setData({ code: '', recovery_code: '' });
        setUseRecovery((prev) => !prev);
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-background p-4">
            <Head title="Verificación en dos pasos" />

            <div className="w-full max-w-sm space-y-6">
                <div className="flex flex-col items-center text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                        <Stethoscope className="h-5 w-5" />
                    </div>
                    <h1 className="mt-4 text-xl font-semibold tracking-tight text-foreground">
                        ConsultaHQ
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Verificación de seguridad de tu cuenta
                    </p>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            {useRecovery ? (
                                <KeyRound className="h-4 w-4 text-primary" />
                            ) : (
                                <ShieldCheck className="h-4 w-4 text-primary" />
                            )}
                            {useRecovery ? 'Código de recuperación' : 'Código de autenticación'}
                        </CardTitle>
                        <CardDescription>
                            {useRecovery
                                ? 'Ingresa uno de tus códigos de recuperación de emergencia.'
                                : 'Ingresa el código de 6 dígitos generado por tu app autenticadora.'}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            {!useRecovery ? (
                                <div className="space-y-1.5">
                                    <Label htmlFor="code">Código de 6 dígitos</Label>
                                    <Input
                                        id="code"
                                        type="text"
                                        inputMode="numeric"
                                        autoComplete="one-time-code"
                                        autoFocus
                                        maxLength={6}
                                        required
                                        placeholder="000000"
                                        value={data.code}
                                        aria-invalid={Boolean(errors.code)}
                                        onChange={(e) =>
                                            setData(
                                                'code',
                                                e.target.value.replace(/\D/g, '').slice(0, 6),
                                            )
                                        }
                                        className="font-mono text-center text-lg tracking-[0.4em]"
                                    />
                                    {errors.code && (
                                        <p className="text-xs text-destructive">{errors.code}</p>
                                    )}
                                </div>
                            ) : (
                                <div className="space-y-1.5">
                                    <Label htmlFor="recovery_code">Código de recuperación</Label>
                                    <Input
                                        id="recovery_code"
                                        type="text"
                                        autoComplete="off"
                                        autoFocus
                                        required
                                        placeholder="XXXXX-XXXXX"
                                        value={data.recovery_code}
                                        aria-invalid={Boolean(errors.recovery_code)}
                                        onChange={(e) =>
                                            setData('recovery_code', e.target.value.toUpperCase())
                                        }
                                        className="font-mono text-center tracking-wider"
                                    />
                                    {errors.recovery_code && (
                                        <p className="text-xs text-destructive">
                                            {errors.recovery_code}
                                        </p>
                                    )}
                                </div>
                            )}

                            <Button type="submit" className="w-full" disabled={processing}>
                                {processing ? 'Verificando...' : 'Verificar e ingresar'}
                            </Button>

                            <div className="flex items-center justify-between pt-1 text-xs">
                                <button
                                    type="button"
                                    onClick={toggleMode}
                                    className="font-medium text-primary underline-offset-4 hover:underline cursor-pointer"
                                >
                                    {useRecovery
                                        ? 'Usar código de la app'
                                        : 'Usar código de recuperación'}
                                </button>
                                <Link
                                    href="/login"
                                    className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                                >
                                    <ArrowLeft className="h-3.5 w-3.5" />
                                    Volver
                                </Link>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
