<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Recordatorio de cita médica</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #0f172a;">
    @php
        $clinicName = $appointment->doctor?->clinic_name ?: config('app.name', 'ConsultaHQ');
    @endphp
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f8fafc; padding: 24px 12px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
                    <tr>
                        <td style="background-color: #0f766e; padding: 20px 24px;">
                            <h1 style="margin: 0; font-size: 18px; color: #ffffff;">{{ $clinicName }}</h1>
                            <p style="margin: 4px 0 0 0; font-size: 12px; color: #ccfbf1;">Recordatorio de cita médica ({{ $windowLabel }})</p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 24px; font-size: 14px; line-height: 1.6;">
                            <p style="margin: 0 0 12px 0;">Hola <strong>{{ $appointment->patient?->full_name }}</strong>,</p>
                            <p style="margin: 0 0 16px 0;">Te recordamos tu próxima cita médica:</p>
                            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; margin-bottom: 20px;">
                                <p style="margin: 0 0 4px 0;"><strong>Fecha y hora:</strong> {{ $appointment->scheduled_at?->format('d/m/Y h:i A') }}</p>
                                <p style="margin: 0 0 4px 0;"><strong>Médico:</strong> {{ $appointment->doctor?->name ?? 'Médico tratante' }}</p>
                                @if ($appointment->doctor?->clinic_address)
                                    <p style="margin: 0;"><strong>Dirección:</strong> {{ $appointment->doctor->clinic_address }}</p>
                                @endif
                            </div>
                            <p style="margin: 0 0 20px 0; text-align: center;">
                                <a href="{{ $confirmUrl }}" style="display: inline-block; background-color: #0f766e; color: #ffffff; text-decoration: none; font-weight: 600; padding: 12px 24px; border-radius: 8px;">
                                    Confirmar asistencia
                                </a>
                            </p>
                            <p style="margin: 0; font-size: 12px; color: #64748b;">
                                Si necesitas reprogramar tu cita, comunícate directamente con el consultorio.
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
