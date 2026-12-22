<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="color-scheme" content="light dark">
    <title>{{ $documentLabel }} — {{ $clinicName }}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #0f172a;">
    <div style="display: none; max-height: 0; overflow: hidden; opacity: 0;">
        {{ $documentLabel }} emitido por {{ $doctorName }} en {{ $clinicName }}.
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f8fafc; padding: 24px 12px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
                    <tr>
                        <td style="background-color: #0f766e; padding: 20px 24px;">
                            <h1 style="margin: 0; font-size: 18px; line-height: 1.3; color: #ffffff; font-weight: 700;">
                                {{ $clinicName }}
                            </h1>
                            <p style="margin: 4px 0 0 0; font-size: 12px; color: #ccfbf1;">
                                {{ $documentLabel }}
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 24px; font-size: 14px; line-height: 1.6; color: #0f172a;">
                            <p style="margin: 0 0 12px 0;">Estimado/a <strong>{{ $patientName }}</strong>,</p>
                            <p style="margin: 0 0 16px 0;">
                                Adjunto encontrará su documento médico: <strong>{{ $documentLabel }}</strong>, emitido por <strong>{{ $doctorName }}</strong>.
                            </p>
                            @if (!empty($customMessage))
                                <div style="background-color: #f0fdfa; border-left: 3px solid #0f766e; padding: 12px 14px; margin: 16px 0; font-size: 13.5px; color: #134e4a;">
                                    {!! nl2br(e($customMessage)) !!}
                                </div>
                            @endif
                            <p style="margin: 18px 0 0 0; font-size: 12px; color: #64748b;">
                                Este correo contiene información médica confidencial. Si lo recibió por error, por favor notifíquenos y elimínelo de inmediato.
                            </p>
                        </td>
                    </tr>
                    @if (!empty($clinicAddress) || !empty($clinicPhone))
                        <tr>
                            <td style="padding: 14px 24px; background-color: #f8fafc; border-top: 1px solid #e2e8f0; font-size: 11.5px; color: #64748b;">
                                {{ collect([$clinicAddress, !empty($clinicPhone) ? "Tel. {$clinicPhone}" : null])->filter()->implode(' · ') }}
                            </td>
                        </tr>
                    @endif
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
