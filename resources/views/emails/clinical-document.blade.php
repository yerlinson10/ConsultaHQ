<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>{{ $documentLabel }}</title>
</head>
<body style="font-family: Arial, sans-serif; color: #0f172a; line-height: 1.5; max-width: 600px; margin: 0 auto; padding: 20px;">
    <h2 style="color: #0f766e; margin-top: 0;">{{ $clinicName }}</h2>
    <p>Estimado/a <strong>{{ $patientName }}</strong>,</p>
    <p>
        Adjunto encontrará su documento médico: <strong>{{ $documentLabel }}</strong>, emitido por <strong>{{ $doctorName }}</strong>.
    </p>
    @if (!empty($customMessage))
        <div style="background: #f8fafc; border-left: 3px solid #0f766e; padding: 12px 14px; margin: 16px 0;">
            {{ $customMessage }}
        </div>
    @endif
    <p style="font-size: 12px; color: #64748b; margin-top: 24px;">
        Este correo contiene información médica confidencial. Si lo recibió por error, por favor elimínelo.
    </p>
</body>
</html>
