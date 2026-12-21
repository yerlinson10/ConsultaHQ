<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>{{ $documentTitle }} — {{ $patient['full_name'] }}</title>
    <style>
        :root {
            --ink: #111827;
            --ink-soft: #4b5563;
            --ink-muted: #6b7280;
            --accent: #0f3d56;
            --hairline: #d1d5db;
            --surface: #f8fafc;
            --font-serif: Georgia, "Times New Roman", serif;
            --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        }
        @page {
            size: letter;
            margin: 18mm 20mm 16mm 20mm;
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
            min-height: 242mm;
        }
        /* Single calm divider under the letterhead */
        .letterhead {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 24px;
            padding-bottom: 14px;
            border-bottom: 1px solid var(--hairline);
            margin-bottom: 24px;
        }
        .brand-clinic {
            font-family: var(--font-serif);
            font-size: 18px;
            font-weight: 700;
            color: var(--accent);
            margin: 0 0 4px 0;
            line-height: 1.2;
        }
        .brand-doctor {
            font-size: 11.5px;
            font-weight: 600;
            color: var(--ink);
            margin: 0;
        }
        .brand-credential {
            font-size: 10px;
            color: var(--ink-muted);
            margin: 2px 0 0 0;
        }
        .letterhead-contact {
            text-align: right;
            font-size: 9.5px;
            line-height: 1.55;
            color: var(--ink-muted);
            max-width: 220px;
        }
        .doc-title-row {
            display: flex;
            justify-content: space-between;
            align-items: baseline;
            margin-bottom: 16px;
        }
        .doc-title {
            font-family: var(--font-serif);
            font-size: 17px;
            font-weight: 700;
            color: var(--ink);
            margin: 0;
        }
        .doc-date {
            font-size: 10.5px;
            color: var(--ink-soft);
            font-variant-numeric: tabular-nums;
        }
        /* Airy patient strip — whitespace instead of borders */
        .patient-strip {
            display: table;
            width: 100%;
            background: var(--surface);
            padding: 12px 16px;
            margin-bottom: 24px;
        }
        .patient-cell {
            display: table-cell;
            vertical-align: top;
            padding-right: 16px;
        }
        .patient-cell:last-child {
            padding-right: 0;
        }
        .label {
            font-size: 8.5px;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.08em;
            color: var(--ink-muted);
            margin: 0 0 3px 0;
        }
        .value {
            font-size: 11.5px;
            font-weight: 600;
            color: var(--ink);
            margin: 0;
            font-variant-numeric: tabular-nums;
        }
        .allergy-note {
            margin: -14px 0 22px 0;
            padding: 0 2px;
            font-size: 10px;
            color: #991b1b;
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
            margin: 22px 0 8px 0;
        }
        .heading:first-child {
            margin-top: 0;
        }
        .body-text {
            margin: 0;
            font-size: 11.5px;
            line-height: 1.6;
            color: var(--ink);
            white-space: pre-wrap;
        }
        .body-muted {
            margin: 0;
            font-size: 11px;
            line-height: 1.6;
            color: var(--ink-soft);
            white-space: pre-wrap;
        }
        .rich-content {
            white-space: normal;
        }
        .rich-content p {
            margin: 0 0 6px 0;
        }
        .rich-content p:last-child {
            margin-bottom: 0;
        }
        .rich-content ul,
        .rich-content ol {
            margin: 4px 0 8px 18px;
            padding: 0;
        }
        .rich-content h3,
        .rich-content h4 {
            margin: 12px 0 4px 0;
            font-size: 11.5px;
            font-weight: 700;
            color: var(--accent);
        }
        .rich-content h3:first-child,
        .rich-content h4:first-child {
            margin-top: 0;
        }
        .rich-content blockquote {
            margin: 6px 0;
            padding-left: 10px;
            border-left: 2px solid var(--hairline);
            color: var(--ink-soft);
            font-style: italic;
        }
        .rich-content hr {
            margin: 12px 0;
            border: 0;
            border-top: 1px solid var(--hairline);
        }
        .rich-text {
            white-space: normal;
        }
        .rich-text p {
            margin: 0 0 8px 0;
        }
        .rich-text p:last-child {
            margin-bottom: 0;
        }
        .rich-text h3,
        .rich-text h4 {
            margin: 10px 0 4px 0;
            font-size: 12px;
            font-weight: 700;
            color: var(--ink);
        }
        .rich-text h3:first-child,
        .rich-text h4:first-child {
            margin-top: 0;
        }
        .rich-text ul,
        .rich-text ol {
            margin: 4px 0 8px 0;
            padding-left: 18px;
        }
        .rich-text li {
            margin-bottom: 3px;
        }
        .rich-text blockquote {
            margin: 6px 0;
            padding-left: 10px;
            border-left: 2px solid var(--hairline);
            color: var(--ink-soft);
            font-style: italic;
        }
        /* Footer — only the two traditional signature lines */
        .signature-footer {
            margin-top: 36px;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            gap: 32px;
            page-break-inside: avoid;
        }
        .footer-date {
            width: 170px;
            text-align: center;
        }
        .footer-date-text {
            font-size: 11px;
            font-weight: 600;
            font-variant-numeric: tabular-nums;
            padding-bottom: 6px;
        }
        .sig-block {
            width: 240px;
            text-align: center;
        }
        .sig-assets {
            display: flex;
            align-items: flex-end;
            justify-content: center;
            gap: 14px;
            min-height: 54px;
            margin-bottom: 4px;
        }
        .sig-assets img.sig {
            max-height: 52px;
            max-width: 140px;
            object-fit: contain;
        }
        .sig-assets img.stamp {
            max-height: 56px;
            max-width: 88px;
            object-fit: contain;
            opacity: 0.9;
        }
        .sig-line {
            border-top: 0.75px solid var(--ink);
            padding-top: 5px;
            font-size: 9.5px;
            font-weight: 600;
            color: var(--ink);
        }
        .sig-sub {
            font-size: 8.5px;
            color: var(--ink-muted);
            margin-top: 2px;
        }
        .colophon {
            margin-top: 20px;
            display: flex;
            justify-content: space-between;
            font-size: 8.5px;
            color: var(--ink-muted);
        }
    </style>
</head>
<body>
    <div class="sheet">
        <header class="letterhead">
            <div>
                <h1 class="brand-clinic">{{ $doctor['clinic_name'] ?: 'Consultorio Médico' }}</h1>
                <p class="brand-doctor">{{ $doctor['name'] }}</p>
                <p class="brand-credential">
                    @if (!empty($doctor['specialty'])){{ $doctor['specialty'] }}@endif
                    @if (!empty($doctor['specialty']) && !empty($doctor['license_number'])) · @endif
                    @if (!empty($doctor['license_number']))Exequátur {{ $doctor['license_number'] }}@endif
                </p>
            </div>
            <div class="letterhead-contact">
                @if (!empty($doctor['clinic_address']))<div>{{ $doctor['clinic_address'] }}</div>@endif
                @if (!empty($doctor['clinic_phone']))<div>Tel. {{ $doctor['clinic_phone'] }}</div>@endif
                @if (!empty($doctor['email']))<div>{{ $doctor['email'] }}</div>@endif
            </div>
        </header>

        <div class="doc-title-row">
            <h2 class="doc-title">{{ $documentTitle }}</h2>
            <span class="doc-date">{{ $issuedAt }}</span>
        </div>

        <section class="patient-strip">
            <div class="patient-cell" style="width: 44%;">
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
            <div class="patient-cell" style="width: 18%;">
                <p class="label">Teléfono</p>
                <p class="value">{{ $patient['phone'] ?: '—' }}</p>
            </div>
        </section>

        @yield('allergy_strip')

        <main class="content">
            @yield('content')
        </main>

        <footer class="signature-footer">
            <div class="footer-date">
                <div class="footer-date-text">{{ $issuedAt }}</div>
                <div class="sig-line">Fecha de la indicación</div>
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
