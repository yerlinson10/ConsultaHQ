import { useState, type FormEvent } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Eye, EyeOff, KeyRound, Stethoscope } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface ResetPasswordProps {
    email: string;
    token: string;
}

export default function ResetPassword({ email, token }: ResetPasswordProps) {
    const [showPassword, setShowPassword] = useState(false);

    const { data, setData, post, processing, errors } = useForm({
        token,
        email,
        password: '',
        password_confirmation: '',
    });

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        post('/reset-password');
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-background p-4">
            <Head title="Restablecer contraseña" />

            <div className="w-full max-w-sm space-y-6">
                <div className="flex flex-col items-center text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                        <Stethoscope className="h-5 w-5" />
                    </div>
                    <h1 className="mt-4 text-xl font-semibold tracking-tight text-foreground">
                        ConsultaHQ
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Define una nueva contraseña para tu cuenta
                    </p>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>Nueva contraseña</CardTitle>
                        <CardDescription>
                            Usa al menos 8 caracteres combinando letras y números.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="reset_email">Correo electrónico</Label>
                                <Input
                                    id="reset_email"
                                    type="email"
                                    autoComplete="email"
                                    required
                                    value={data.email}
                                    aria-invalid={Boolean(errors.email)}
                                    onChange={(e) => setData('email', e.target.value)}
                                />
                                {errors.email && (
                                    <p className="text-xs text-destructive">{errors.email}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="reset_password">Nueva contraseña</Label>
                                <div className="relative">
                                    <Input
                                        id="reset_password"
                                        type={showPassword ? 'text' : 'password'}
                                        autoComplete="new-password"
                                        autoFocus
                                        required
                                        minLength={8}
                                        value={data.password}
                                        aria-invalid={Boolean(errors.password)}
                                        onChange={(e) => setData('password', e.target.value)}
                                        className="pr-9"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                        aria-label={
                                            showPassword
                                                ? 'Ocultar contraseña'
                                                : 'Mostrar contraseña'
                                        }
                                    >
                                        {showPassword ? (
                                            <EyeOff className="h-4 w-4" />
                                        ) : (
                                            <Eye className="h-4 w-4" />
                                        )}
                                    </button>
                                </div>
                                {errors.password && (
                                    <p className="text-xs text-destructive">{errors.password}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="reset_password_confirmation">
                                    Confirmar nueva contraseña
                                </Label>
                                <Input
                                    id="reset_password_confirmation"
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="new-password"
                                    required
                                    minLength={8}
                                    value={data.password_confirmation}
                                    onChange={(e) =>
                                        setData('password_confirmation', e.target.value)
                                    }
                                />
                            </div>

                            <Button type="submit" className="w-full" loading={processing}>
                                <KeyRound className="h-4 w-4" />
                                Restablecer contraseña
                            </Button>

                            <div className="text-center">
                                <Link
                                    href="/login"
                                    className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-primary"
                                >
                                    <ArrowLeft className="h-3.5 w-3.5" />
                                    Volver a iniciar sesión
                                </Link>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
