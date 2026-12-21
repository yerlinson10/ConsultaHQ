import { Head } from '@inertiajs/react';
import { FileText } from 'lucide-react';
import { AppLayout } from '@/layouts/AppLayout';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface TemplateItem {
    id: number;
    name: string;
    category: string;
    is_active: boolean;
    updated_at: string | null;
}

interface TemplatesProps {
    templates: TemplateItem[];
}

export default function Templates({ templates }: TemplatesProps) {
    return (
        <AppLayout
            title="Plantillas"
            subtitle="Plantillas de informes médicos y recetas (solo médico)"
        >
            <Head title="Plantillas" />
            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle>Plantillas clínicas</CardTitle>
                        <CardDescription>
                            Documentos base listos para exportar a PDF con Gotenberg.
                        </CardDescription>
                    </div>
                    <Badge variant="clinical">Exclusivo médico</Badge>
                </CardHeader>
                <CardContent>
                    {templates.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 text-center">
                            <FileText className="h-8 w-8 text-muted-foreground" />
                            <p className="mt-3 text-sm font-medium text-foreground">
                                Aún no hay plantillas creadas
                            </p>
                            <p className="mt-1 text-sm text-muted-foreground">
                                En las siguientes fases podrás editar y generar PDFs vía Gotenberg.
                            </p>
                        </div>
                    ) : (
                        <div className="divide-y divide-border">
                            {templates.map((template) => (
                                <div
                                    key={template.id}
                                    className="flex items-center justify-between py-3"
                                >
                                    <div>
                                        <p className="text-sm font-medium">{template.name}</p>
                                        <p className="text-xs text-muted-foreground">
                                            Categoría: {template.category}
                                        </p>
                                    </div>
                                    <Badge variant={template.is_active ? 'clinical' : 'secondary'}>
                                        {template.is_active ? 'Activa' : 'Inactiva'}
                                    </Badge>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>
        </AppLayout>
    );
}
