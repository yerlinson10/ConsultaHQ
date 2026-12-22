<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Cita confirmada — {{ $clinicName }}</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            background: #f8fafc;
            color: #0f172a;
            display: grid;
            place-items: center;
            min-height: 100vh;
            margin: 0;
            padding: 16px;
        }
        .card {
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 12px;
            max-width: 440px;
            width: 100%;
            padding: 28px;
            text-align: center;
        }
        .badge {
            display: inline-block;
            background: #ecfdf5;
            color: #047857;
            border: 1px solid #a7f3d0;
            border-radius: 9999px;
            padding: 4px 12px;
            font-size: 12px;
            font-weight: 600;
            margin-bottom: 14px;
        }
        h1 { font-size: 20px; margin: 0 0 8px 0; }
        p { font-size: 14px; color: #475569; margin: 0 0 16px 0; line-height: 1.5; }
        .box {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 14px;
            text-align: left;
            font-size: 13px;
            line-height: 1.6;
        }
    </style>
</head>
<body>
    <div class="card">
        <span class="badge">Asistencia confirmada</span>
        <h1>¡Gracias, {{ $appointment->patient?->first_name }}!</h1>
        <p>Tu cita en <strong>{{ $clinicName }}</strong> ha sido confirmada correctamente.</p>
        <div class="box">
            <div><strong>Fecha y hora:</strong> {{ $appointment->scheduled_at?->format('d/m/Y h:i A') }}</div>
            <div><strong>Médico:</strong> {{ $appointment->doctor?->name ?? 'Médico tratante' }}</div>
            @if ($appointment->doctor?->clinic_address)
                <div><strong>Dirección:</strong> {{ $appointment->doctor->clinic_address }}</div>
            @endif
            @if ($appointment->doctor?->clinic_phone)
                <div><strong>Teléfono:</strong> {{ $appointment->doctor->clinic_phone }}</div>
            @endif
        </div>
    </div>
</body>
</html>
