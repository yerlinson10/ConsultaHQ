import { useRef, useState, type FormEvent } from 'react';
import { Head, useForm } from '@inertiajs/react';
import { Eye, EyeOff, KeyRound, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SettingsLayout } from '@/layouts/SettingsLayout';

export default function Password() {
    const currentPasswordInput = useRef<HTMLInputElement>(null);
    const passwordInput = useRef<HTMLInputElement>(null);
    const [showPasswords, setShowPasswords] = useState(false);

    const { data, setData, put, processing, errors, reset } = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        put('/settings/password', {
            preserveScroll: true,
            onSuccess: () => reset(),
            onError: (formErrors) => {
                if (formErrors.password) {
                    reset('password', 'password_confirmation');
                    passwordInput.current?.focus();
                } else if (formErrors.current_password) {
                    reset('current_password');
                    currentPasswordInput.current?.focus();
                }
            },
        });
    };

    const inputType = showPasswords ? 'text' : 'password';

    return (
        <SettingsLayout>
            <Head title="Contraseña — Configuración" />

            <Card>
                <CardHeader>
                    <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1">
                            <CardTitle className="flex items-center gap-2">
                                <KeyRound className="h-4 w-4 text-primary" />
                                Actualizar contraseña
                            </CardTitle>
                            <CardDescription>
                                Usa una contraseña larga y única de al menos 8 caracteres para mantener segura tu cuenta.
                            </CardDescription>
                        </div>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setShowPasswords((prev) => !prev)}
                            aria-pressed={showPasswords}
                            className="shrink-0 text-xs text-muted-foreground"
                        >
                            {showPasswords ? (
                                <>
                                    <EyeOff className="h-3.5 w-3.5" />
                                    Ocultar
                                </>
                            ) : (
                                <>
                                    <Eye className="h-3.5 w-3.5" />
                                    Mostrar
                                </>
                            )}
                        </Button>
                    </div>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div className="space-y-1.5">
                            <Label htmlFor="current_password">Contraseña actual</Label>
                            <Input
                                ref={currentPasswordInput}
                                id="current_password"
                                type={inputType}
                                autoComplete="current-password"
                                required
                                value={data.current_password}
                                aria-invalid={Boolean(errors.current_password)}
                                onChange={(e) => setData('current_password', e.target.value)}
                            />
                            {errors.current_password && (
                                <p className="text-xs text-destructive">{errors.current_password}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="password">Nueva contraseña</Label>
                            <Input
                                ref={passwordInput}
                                id="password"
                                type={inputType}
                                autoComplete="new-password"
                                required
                                value={data.password}
                                aria-invalid={Boolean(errors.password)}
                                onChange={(e) => setData('password', e.target.value)}
                            />
                            {errors.password && (
                                <p className="text-xs text-destructive">{errors.password}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="password_confirmation">Confirmar nueva contraseña</Label>
                            <Input
                                id="password_confirmation"
                                type={inputType}
                                autoComplete="new-password"
                                required
                                value={data.password_confirmation}
                                aria-invalid={Boolean(errors.password_confirmation)}
                                onChange={(e) => setData('password_confirmation', e.target.value)}
                            />
                            {errors.password_confirmation && (
                                <p className="text-xs text-destructive">
                                    {errors.password_confirmation}
                                </p>
                            )}
                        </div>

                        <div className="flex justify-end pt-2">
                            <Button type="submit" disabled={processing}>
                                <Save className="h-4 w-4" />
                                {processing ? 'Actualizando...' : 'Actualizar contraseña'}
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </SettingsLayout>
    );
}
