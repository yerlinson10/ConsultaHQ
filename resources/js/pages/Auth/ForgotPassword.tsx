import { type FormEvent } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Mail, Stethoscope } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface ForgotPasswordProps {
    status?: string | null;
}

export default function ForgotPassword({ status }: ForgotPasswordProps) {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
    });

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        post('/forgot-password');
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-background p-4">
            <Head title="Recuperar contraseña" />

            <div className="w-full max-w-sm space-y-6">
                <div className="flex flex-col items-center text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                        <Stethoscope className="h-5 w-5" />
                    </div>
                    <h1 className="mt-4 text-xl font-semibold tracking-tight text-foreground">
                        ConsultaHQ
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Recuperación segura de acceso
                    </p>
                </div>

                {status && (
                    <div
                        role="status"
                        className="rounded-lg border px-3.5 py-2.5 text-xs font-medium"
                        style={{
                            borderColor: 'var(--status-paid-border)',
                            backgroundColor: 'var(--status-paid-bg)',
                            color: 'var(--status-paid-fg)',
                        }}
                    >
                        {status}
                    </div>
                )}

                <Card>
                    <CardHeader>
                        <CardTitle>¿Olvidaste tu contraseña?</CardTitle>
                        <CardDescription>
                            Ingresa tu correo registrado y te enviaremos un enlace temporal para definir una nueva contraseña.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="forgot_email">Correo electrónico</Label>
                                <Input
                                    id="forgot_email"
                                    type="email"
                                    autoComplete="email"
                                    autoFocus
                                    required
                                    value={data.email}
                                    aria-invalid={Boolean(errors.email)}
                                    onChange={(e) => setData('email', e.target.value)}
                                    placeholder="doctor@consultahq.do"
                                />
                                {errors.email && (
                                    <p className="text-xs text-destructive">{errors.email}</p>
                                )}
                            </div>

                            <Button type="submit" className="w-full" loading={processing}>
                                <Mail className="h-4 w-4" />
                                Enviar enlace de recuperación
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
