<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>{{ $documentTitle }} — {{ $patient['full_name'] }}</title>
    <style>
        @page {
            size: letter;
            margin: 12mm 14mm 14mm 14mm;
        }
        * {
            box-sizing: border-box;
        }
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            color: #0f172a;
            font-size: 11.5px;
            line-height: 1.45;
            margin: 0;
            padding: 0;
            background: #ffffff;
        }
        .page {
            display: flex;
            flex-direction: column;
            min-height: 248mm;
        }
        .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            border-bottom: 2.5px solid #0f766e;
            padding-bottom: 10px;
            margin-bottom: 14px;
        }
        .clinic-name {
            font-size: 18px;
            font-weight: 700;
            color: #0f766e;
            margin: 0 0 2px 0;
        }
        .doctor-meta {
            font-size: 11px;
            color: #334155;
            margin: 0;
        }
        .header-right {
            text-align: right;
            font-size: 10.5px;
            color: #475569;
            max-width: 240px;
        }
        .doc-badge {
            display: inline-block;
            background: #f0fdfa;
            border: 1px solid #99f6e4;
            color: #0f766e;
            font-size: 10px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.06em;
            padding: 4px 10px;
            border-radius: 4px;
            margin-bottom: 10px;
        }
        .patient-box {
            display: flex;
            flex-wrap: wrap;
            gap: 8px 20px;
            background: #f8fafc;
            border: 1px solid #cbd5e1;
            border-radius: 6px;
            padding: 10px 14px;
            margin-bottom: 16px;
        }
        .patient-field {
            min-width: 140px;
        }
        .patient-label {
            font-size: 9px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            color: #64748b;
            margin: 0 0 1px 0;
        }
        .patient-value {
            font-size: 11.5px;
            font-weight: 600;
            color: #0f172a;
            margin: 0;
        }
        .content {
            flex: 1;
        }
        .section-title {
            font-size: 11px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            color: #0f766e;
            border-bottom: 1px solid #e2e8f0;
            padding-bottom: 4px;
            margin: 14px 0 8px 0;
        }
        table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 6px;
        }
        th {
            background: #f1f5f9;
            color: #334155;
            font-size: 10px;
            text-transform: uppercase;
            letter-spacing: 0.04em;
            text-align: left;
            padding: 7px 8px;
            border-bottom: 1.5px solid #cbd5e1;
        }
        td {
            padding: 8px;
            border-bottom: 1px solid #e2e8f0;
            vertical-align: top;
            font-size: 11px;
        }
        .notes-box {
            margin-top: 14px;
            padding: 10px 12px;
            border-left: 3px solid #0f766e;
            background: #f8fafc;
            border-radius: 0 4px 4px 0;
            white-space: pre-wrap;
        }
        .footer {
            margin-top: 24px;
            padding-top: 12px;
            border-top: 1px solid #cbd5e1;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            page-break-inside: avoid;
        }
        .footer-left {
            font-size: 9.5px;
            color: #64748b;
            max-width: 280px;
        }
        .signature-block {
            text-align: center;
            min-width: 240px;
        }
        .signature-assets {
            display: flex;
            align-items: flex-end;
            justify-content: center;
            gap: 12px;
            min-height: 62px;
            margin-bottom: 4px;
        }
        .signature-assets img.sig {
            max-height: 58px;
            max-width: 150px;
            object-fit: contain;
        }
        .signature-assets img.stamp {
            max-height: 62px;
            max-width: 90px;
            object-fit: contain;
            opacity: 0.9;
        }
        .signature-line {
            border-top: 1px solid #334155;
            padding-top: 4px;
            font-size: 10.5px;
            font-weight: 600;
            color: #0f172a;
        }
        .signature-sub {
            font-size: 9.5px;
            color: #475569;
        }
    </style>
</head>
<body>
    <div class="page">
        <header class="header">
            <div>
                <h1 class="clinic-name">{{ $doctor['clinic_name'] ?: 'ConsultaHQ — Consultorio Médico' }}</h1>
                <p class="doctor-meta">
                    <strong>{{ $doctor['name'] }}</strong>
                    @if (!empty($doctor['specialty']))
                        · {{ $doctor['specialty'] }}
                    @endif
                </p>
                @if (!empty($doctor['license_number']))
                    <p class="doctor-meta">Exequátur / Licencia: <strong>{{ $doctor['license_number'] }}</strong></p>
                @endif
            </div>
            <div class="header-right">
                @if (!empty($doctor['clinic_address']))
                    <div>{{ $doctor['clinic_address'] }}</div>
                @endif
                @if (!empty($doctor['clinic_phone']))
                    <div>Tel: {{ $doctor['clinic_phone'] }}</div>
                @endif
                @if (!empty($doctor['email']))
                    <div>{{ $doctor['email'] }}</div>
                @endif
            </div>
        </header>

        <div>
            <span class="doc-badge">{{ $documentTitle }}</span>
        </div>

        <section class="patient-box">
            <div class="patient-field" style="flex: 1.5;">
                <p class="patient-label">Paciente</p>
                <p class="patient-value">{{ $patient['full_name'] }}</p>
            </div>
            <div class="patient-field">
                <p class="patient-label">Cédula / ID</p>
                <p class="patient-value">{{ $patient['document_id'] ?: '—' }}</p>
            </div>
            <div class="patient-field">
                <p class="patient-label">Teléfono</p>
                <p class="patient-value">{{ $patient['phone'] ?: '—' }}</p>
            </div>
            <div class="patient-field">
                <p class="patient-label">Fecha de emisión</p>
                <p class="patient-value">{{ $issuedAt }}</p>
            </div>
            @if (!empty($patient['allergies']))
                <div class="patient-field" style="flex-basis: 100%; border-top: 1px solid #fecaca; padding-top: 6px; margin-top: 2px;">
                    <p class="patient-label" style="color: #b91c1c;">Alergias críticas</p>
                    <p class="patient-value" style="color: #991b1b;">{{ implode(', ', $patient['allergies']) }}</p>
                </div>
            @endif
        </section>

        <main class="content">
            @yield('content')
        </main>

        <footer class="footer">
            <div class="footer-left">
                Documento médico confidencial generado el {{ $issuedAt }}.<br>
                Válido únicamente con firma y sello del profesional tratante.
            </div>
            <div class="signature-block">
                <div class="signature-assets">
                    @if (!empty($doctor['signature_data_uri']))
                        <img class="sig" src="{{ $doctor['signature_data_uri'] }}" alt="Firma digital">
                    @endif
                    @if (!empty($doctor['stamp_data_uri']))
                        <img class="stamp" src="{{ $doctor['stamp_data_uri'] }}" alt="Sello médico">
                    @endif
                </div>
                <div class="signature-line">{{ $doctor['name'] }}</div>
                <div class="signature-sub">
                    @if (!empty($doctor['specialty']))
                        {{ $doctor['specialty'] }}
                    @endif
                    @if (!empty($doctor['license_number']))
                        · Exeq. {{ $doctor['license_number'] }}
                    @endif
                </div>
            </div>
        </footer>
    </div>
</body>
</html>
