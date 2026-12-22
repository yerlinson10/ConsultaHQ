<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>{{ $documentTitle }} — {{ $patient['full_name'] }}</title>
    <style>
        :root {
            --ink: #0f172a;
            --ink-soft: #334155;
            --ink-muted: #64748b;
            --accent: #0f766e;
            --hairline: #cbd5e1;
            --surface: #f8fafc;
            --font-serif: Georgia, "Times New Roman", serif;
            --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        }
        @page {
            size: letter;
            margin: 16mm 18mm 18mm 18mm;
        }
        * {
            box-sizing: border-box;
        }
        body {
            font-family: var(--font-sans);
            color: var(--ink);
            font-size: 11px;
            line-height: 1.55;
            margin: 0;
            padding: 0;
            background: #ffffff;
        }
        .sheet {
            display: flex;
            flex-direction: column;
            min-height: 235mm;
        }
        .letterhead {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 20px;
            padding-bottom: 14px;
            border-bottom: 1.5px solid var(--accent);
            margin-bottom: 20px;
        }
        .letterhead-brand {
            display: flex;
            align-items: flex-start;
            gap: 12px;
        }
        .clinic-logo {
            max-height: 48px;
            max-width: 110px;
            object-fit: contain;
            flex-shrink: 0;
        }
        .brand-clinic {
            font-family: var(--font-serif);
            font-size: 17px;
            font-weight: 700;
            color: var(--accent);
            margin: 0 0 3px 0;
            line-height: 1.2;
        }
        .brand-doctor {
            font-size: 11.5px;
            font-weight: 600;
            color: var(--ink);
            margin: 0;
        }
        .brand-credential {
            font-size: 9.5px;
            color: var(--ink-muted);
            margin: 2px 0 0 0;
        }
        .letterhead-contact {
            text-align: right;
            font-size: 9px;
            line-height: 1.55;
            color: var(--ink-muted);
            max-width: 220px;
        }
        .doc-title-row {
            display: flex;
            justify-content: space-between;
            align-items: baseline;
            margin-bottom: 14px;
        }
        .doc-title {
            font-family: var(--font-serif);
            font-size: 16.5px;
            font-weight: 700;
            color: var(--ink);
            margin: 0;
        }
        .doc-meta-right {
            text-align: right;
            font-size: 9.5px;
            color: var(--ink-soft);
            font-variant-numeric: tabular-nums;
        }
        .doc-folio {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 8.5px;
            color: var(--ink-muted);
            display: block;
        }
        .patient-strip {
            display: table;
            width: 100%;
            background: var(--surface);
            border: 0.75px solid #e2e8f0;
            border-radius: 4px;
            padding: 10px 14px;
            margin-bottom: 20px;
            break-inside: avoid;
        }
        .patient-cell {
            display: table-cell;
            vertical-align: top;
            padding-right: 14px;
        }
        .patient-cell:last-child {
            padding-right: 0;
        }
        .label {
            font-size: 8px;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.08em;
            color: var(--ink-muted);
            margin: 0 0 2px 0;
        }
        .value {
            font-size: 11px;
            font-weight: 600;
            color: var(--ink);
            margin: 0;
            font-variant-numeric: tabular-nums;
        }
        .allergy-note {
            margin: -12px 0 18px 0;
            padding: 6px 10px;
            background: #fef2f2;
            border-left: 2.5px solid #dc2626;
            font-size: 9.5px;
            color: #991b1b;
            break-inside: avoid;
        }
        .content {
            flex: 1;
        }
        .heading {
            font-size: 9px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.09em;
            color: var(--accent);
            margin: 18px 0 7px 0;
            break-after: avoid;
            page-break-after: avoid;
        }
        .heading:first-child {
            margin-top: 0;
        }
        .body-text {
            margin: 0;
            font-size: 11px;
            line-height: 1.6;
            color: var(--ink);
            white-space: pre-wrap;
        }
        .body-muted {
            margin: 0;
            font-size: 10.5px;
            line-height: 1.6;
            color: var(--ink-soft);
            white-space: pre-wrap;
        }
        .rich-content,
        .rich-text {
            white-space: normal;
        }
        .rich-content p,
        .rich-text p {
            margin: 0 0 6px 0;
        }
        .rich-content p:last-child,
        .rich-text p:last-child {
            margin-bottom: 0;
        }
        .rich-content h3,
        .rich-content h4,
        .rich-text h3,
        .rich-text h4 {
            margin: 10px 0 4px 0;
            font-size: 11.5px;
            font-weight: 700;
            color: var(--accent);
            break-after: avoid;
        }
        .rich-content h3:first-child,
        .rich-content h4:first-child,
        .rich-text h3:first-child,
        .rich-text h4:first-child {
            margin-top: 0;
        }
        .rich-content ul,
        .rich-content ol,
        .rich-text ul,
        .rich-text ol {
            margin: 4px 0 8px 0;
            padding-left: 18px;
        }
        .rich-content li,
        .rich-text li {
            margin-bottom: 2.5px;
        }
        .rich-content blockquote,
        .rich-text blockquote {
            margin: 6px 0;
            padding-left: 10px;
            border-left: 2px solid var(--hairline);
            color: var(--ink-soft);
            font-style: italic;
        }
        .rich-content hr,
        .rich-text hr {
            margin: 10px 0;
            border: 0;
            border-top: 1px solid var(--hairline);
        }
        .signature-footer {
            margin-top: 32px;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            gap: 24px;
            break-inside: avoid;
            page-break-inside: avoid;
        }
        .footer-left {
            display: flex;
            align-items: flex-end;
            gap: 14px;
        }
        .qr-verify {
            width: 56px;
            height: 56px;
            padding: 3px;
            border: 0.75px solid #e2e8f0;
            border-radius: 4px;
            background: #ffffff;
            flex-shrink: 0;
        }
        .qr-verify svg {
            width: 100%;
            height: 100%;
            display: block;
        }
        .footer-date {
            width: 150px;
            text-align: center;
        }
        .footer-date-text {
            font-size: 10.5px;
            font-weight: 600;
            font-variant-numeric: tabular-nums;
            padding-bottom: 5px;
        }
        .sig-block {
            width: 245px;
            text-align: center;
        }
        .sig-assets {
            display: flex;
            align-items: flex-end;
            justify-content: center;
            gap: 10px;
            min-height: 52px;
            margin-bottom: 4px;
        }
        .sig-assets img.sig {
            max-height: 50px;
            max-width: 132px;
            object-fit: contain;
        }
        .sig-assets img.stamp {
            max-height: 54px;
            max-width: 82px;
            object-fit: contain;
            opacity: 0.9;
        }
        .sig-line {
            border-top: 0.75px solid var(--ink);
            padding-top: 5px;
            font-size: 9px;
            font-weight: 600;
            color: var(--ink);
        }
        .sig-sub {
            font-size: 8.5px;
            color: var(--ink-muted);
            margin-top: 2px;
        }
        .colophon {
            margin-top: 16px;
            padding-top: 8px;
            border-top: 0.5px solid #e2e8f0;
            display: flex;
            justify-content: space-between;
            font-size: 8px;
            color: var(--ink-muted);
            break-inside: avoid;
        }
    </style>
</head>
<body>
    <div class="sheet">
        <header class="letterhead">
            <div class="letterhead-brand">
                @if (!empty($doctor['logo_data_uri']))
                    <img class="clinic-logo" src="{{ $doctor['logo_data_uri'] }}" alt="Logo">
                @endif
                <div>
                    <h1 class="brand-clinic">{{ $doctor['clinic_name'] ?: 'Consultorio Médico' }}</h1>
                    <p class="brand-doctor">{{ $doctor['name'] }}</p>
                    <p class="brand-credential">
                        @if (!empty($doctor['specialty'])){{ $doctor['specialty'] }}@endif
                        @if (!empty($doctor['specialty']) && !empty($doctor['license_number'])) · @endif
                        @if (!empty($doctor['license_number']))Exequátur {{ $doctor['license_number'] }}@endif
                        @if (!empty($doctor['clinic_rnc'])) · RNC {{ $doctor['clinic_rnc'] }}@endif
                    </p>
                </div>
            </div>
            <div class="letterhead-contact">
                @if (!empty($doctor['clinic_address']))<div>{{ $doctor['clinic_address'] }}</div>@endif
                @if (!empty($doctor['clinic_phone']))<div>Tel. {{ $doctor['clinic_phone'] }}</div>@endif
                @if (!empty($doctor['clinic_email']) || !empty($doctor['email']))
                    <div>{{ $doctor['clinic_email'] ?: $doctor['email'] }}</div>
                @endif
            </div>
        </header>

        <div class="doc-title-row">
            <h2 class="doc-title">{{ $documentTitle }}</h2>
            <div class="doc-meta-right">
                <span>{{ $issuedAt }}</span>
                @if (!empty($documentFolio))
                    <span class="doc-folio">Folio: {{ $documentFolio }}</span>
                @endif
            </div>
        </div>

        <section class="patient-strip">
            <div class="patient-cell" style="width: 42%;">
                <p class="label">Paciente</p>
                <p class="value">{{ $patient['full_name'] }}</p>
            </div>
            <div class="patient-cell" style="width: 14%;">
                <p class="label">Edad</p>
                <p class="value">{{ $patient['age'] ?? '—' }}</p>
            </div>
            <div class="patient-cell" style="width: 24%;">
                <p class="label">Cédula / ID</p>
                <p class="value">{{ $patient['document_id'] ?: '—' }}</p>
            </div>
            <div class="patient-cell" style="width: 20%;">
                <p class="label">Teléfono</p>
                <p class="value">{{ $patient['phone'] ?: '—' }}</p>
            </div>
        </section>

        @yield('allergy_strip')

        <main class="content">
            @yield('content')
        </main>

        <footer class="signature-footer">
            <div class="footer-left">
                @if (!empty($verificationQrSvg))
                    <div class="qr-verify" title="Código de verificación">
                        {!! $verificationQrSvg !!}
                    </div>
                @endif
                <div class="footer-date">
                    <div class="footer-date-text">{{ $issuedAt }}</div>
                    <div class="sig-line">{{ $issuedAtLabel ?? 'Fecha de emisión' }}</div>
                </div>
            </div>
            <div class="sig-block">
                <div class="sig-assets">
                    @if (!empty($doctor['signature_data_uri']))
                        <img class="sig" src="{{ $doctor['signature_data_uri'] }}" alt="Firma del médico">
                    @endif
                    @if (!empty($doctor['stamp_data_uri']))
                        <img class="stamp" src="{{ $doctor['stamp_data_uri'] }}" alt="Sello del médico">
                    @endif
                </div>
                <div class="sig-line">Firma y sello del médico</div>
                <div class="sig-sub">
                    {{ $doctor['name'] }}@if (!empty($doctor['license_number'])) · Exeq. {{ $doctor['license_number'] }}@endif
                </div>
            </div>
        </footer>

        <div class="colophon">
            <span>@yield('validity_note', 'Documento médico confidencial')</span>
            <span>Válido con firma y sello del profesional tratante</span>
        </div>
    </div>
</body>
</html>
