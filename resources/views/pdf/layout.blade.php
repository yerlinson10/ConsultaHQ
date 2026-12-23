<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>{{ $documentTitle }} — {{ $patient['full_name'] }}</title>
    <style>
        @page {
            size: letter;
            margin: 16mm 18mm 18mm 18mm;
        }
        * {
            box-sizing: border-box;
        }
        body {
            font-family: "DejaVu Sans", Helvetica, Arial, sans-serif;
            color: #0f172a;
            font-size: 11px;
            line-height: 1.5;
            margin: 0;
            padding: 0;
            background: #ffffff;
        }
        table {
            border-collapse: collapse;
        }
        .sheet {
            width: 100%;
        }
        .letterhead {
            width: 100%;
            border-bottom: 1.5px solid #0f766e;
            margin-bottom: 18px;
        }
        .letterhead td {
            vertical-align: top;
            padding-bottom: 12px;
        }
        .clinic-logo {
            max-height: 48px;
            max-width: 110px;
            display: block;
        }
        .brand-clinic {
            font-family: "DejaVu Serif", Georgia, "Times New Roman", serif;
            font-size: 16px;
            font-weight: 700;
            color: #0f766e;
            margin: 0 0 3px 0;
            line-height: 1.2;
        }
        .brand-doctor {
            font-size: 11px;
            font-weight: 700;
            color: #0f172a;
            margin: 0;
        }
        .brand-credential {
            font-size: 9px;
            color: #64748b;
            margin: 2px 0 0 0;
        }
        .letterhead-contact {
            text-align: right;
            font-size: 9px;
            line-height: 1.5;
            color: #64748b;
        }
        .doc-title-table {
            width: 100%;
            margin-bottom: 12px;
        }
        .doc-title-table td {
            vertical-align: bottom;
        }
        .doc-title {
            font-family: "DejaVu Serif", Georgia, "Times New Roman", serif;
            font-size: 16px;
            font-weight: 700;
            color: #0f172a;
            margin: 0;
        }
        .doc-meta-right {
            text-align: right;
            font-size: 9.5px;
            color: #334155;
        }
        .doc-folio {
            font-family: "DejaVu Sans Mono", monospace;
            font-size: 8px;
            color: #64748b;
            display: block;
        }
        .patient-strip {
            width: 100%;
            background: #f8fafc;
            border: 0.75px solid #e2e8f0;
            margin-bottom: 18px;
            page-break-inside: avoid;
        }
        .patient-cell {
            vertical-align: top;
            padding: 9px 12px;
        }
        .label {
            font-size: 8px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.06em;
            color: #64748b;
            margin: 0 0 2px 0;
        }
        .value {
            font-size: 10.5px;
            font-weight: 700;
            color: #0f172a;
            margin: 0;
        }
        .allergy-note {
            margin: -10px 0 16px 0;
            padding: 6px 10px;
            background: #fef2f2;
            border-left: 2.5px solid #dc2626;
            font-size: 9.5px;
            color: #991b1b;
            page-break-inside: avoid;
        }
        .content {
            width: 100%;
            min-height: 115mm;
        }
        .heading {
            font-size: 8.5px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.08em;
            color: #0f766e;
            margin: 16px 0 6px 0;
            page-break-after: avoid;
        }
        .heading-first {
            margin-top: 0;
        }
        .body-text {
            margin: 0;
            font-size: 10.5px;
            line-height: 1.55;
            color: #0f172a;
            white-space: pre-wrap;
        }
        .body-muted {
            margin: 0;
            font-size: 10px;
            line-height: 1.55;
            color: #334155;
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
            font-size: 11px;
            font-weight: 700;
            color: #0f766e;
            page-break-after: avoid;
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
            margin-bottom: 2px;
        }
        .rich-content blockquote,
        .rich-text blockquote {
            margin: 6px 0;
            padding-left: 10px;
            border-left: 2px solid #cbd5e1;
            color: #334155;
            font-style: italic;
        }
        .rich-content hr,
        .rich-text hr {
            margin: 10px 0;
            border: 0;
            border-top: 1px solid #cbd5e1;
        }
        .signature-footer {
            width: 100%;
            margin-top: 28px;
            page-break-inside: avoid;
        }
        .signature-footer td {
            vertical-align: bottom;
        }
        .qr-verify-box {
            width: 56px;
            height: 56px;
            padding: 3px;
            border: 0.75px solid #e2e8f0;
            background: #ffffff;
        }
        .qr-verify-img {
            width: 50px;
            height: 50px;
            display: block;
        }
        .footer-date-text {
            font-size: 10px;
            font-weight: 700;
            padding-bottom: 5px;
            text-align: center;
        }
        .sig-assets-table {
            width: 100%;
            margin-bottom: 4px;
        }
        .sig-assets-table td {
            vertical-align: bottom;
            text-align: center;
            height: 52px;
        }
        .sig-img {
            max-height: 48px;
            max-width: 128px;
        }
        .stamp-img {
            max-height: 52px;
            max-width: 80px;
        }
        .sig-line {
            border-top: 0.75px solid #0f172a;
            padding-top: 4px;
            font-size: 8.5px;
            font-weight: 700;
            color: #0f172a;
            text-align: center;
        }
        .sig-sub {
            font-size: 8px;
            color: #64748b;
            margin-top: 2px;
            text-align: center;
        }
        .colophon {
            width: 100%;
            margin-top: 14px;
            border-top: 0.5px solid #e2e8f0;
            font-size: 7.5px;
            color: #64748b;
            page-break-inside: avoid;
        }
        .colophon td {
            padding-top: 7px;
        }
    </style>
</head>
<body>
    <div class="sheet">
        <table class="letterhead">
            <tr>
                <td style="width: 65%;">
                    <table>
                        <tr>
                            @if (!empty($doctor['logo_data_uri']))
                                <td style="padding-right: 10px; vertical-align: top; width: 1%; white-space: nowrap;">
                                    <img class="clinic-logo" src="{{ $doctor['logo_data_uri'] }}" alt="Logo">
                                </td>
                            @endif
                            <td style="vertical-align: top;">
                                <h1 class="brand-clinic">{{ $doctor['clinic_name'] ?: 'Consultorio Médico' }}</h1>
                                <p class="brand-doctor">{{ $doctor['name'] }}</p>
                                <p class="brand-credential">
                                    @if (!empty($doctor['specialty'])){{ $doctor['specialty'] }}@endif
                                    @if (!empty($doctor['specialty']) && !empty($doctor['license_number'])) · @endif
                                    @if (!empty($doctor['license_number']))Exequátur {{ $doctor['license_number'] }}@endif
                                    @if (!empty($doctor['clinic_rnc'])) · RNC {{ $doctor['clinic_rnc'] }}@endif
                                </p>
                            </td>
                        </tr>
                    </table>
                </td>
                <td class="letterhead-contact" style="width: 35%;">
                    @if (!empty($doctor['clinic_address']))<div>{{ $doctor['clinic_address'] }}</div>@endif
                    @if (!empty($doctor['clinic_phone']))<div>Tel. {{ $doctor['clinic_phone'] }}</div>@endif
                    @if (!empty($doctor['clinic_email']) || !empty($doctor['email']))
                        <div>{{ $doctor['clinic_email'] ?: $doctor['email'] }}</div>
                    @endif
                </td>
            </tr>
        </table>

        <table class="doc-title-table">
            <tr>
                <td style="width: 65%;">
                    <h2 class="doc-title">{{ $documentTitle }}</h2>
                </td>
                <td class="doc-meta-right" style="width: 35%;">
                    <span>{{ $issuedAt }}</span>
                    @if (!empty($documentFolio))
                        <span class="doc-folio">Folio: {{ $documentFolio }}</span>
                    @endif
                </td>
            </tr>
        </table>

        <table class="patient-strip">
            <tr>
                <td class="patient-cell" style="width: 42%;">
                    <p class="label">Paciente</p>
                    <p class="value">{{ $patient['full_name'] }}</p>
                </td>
                <td class="patient-cell" style="width: 14%;">
                    <p class="label">Edad</p>
                    <p class="value">{{ $patient['age'] ?? '—' }}</p>
                </td>
                <td class="patient-cell" style="width: 24%;">
                    <p class="label">Cédula / ID</p>
                    <p class="value">{{ $patient['document_id'] ?: '—' }}</p>
                </td>
                <td class="patient-cell" style="width: 20%;">
                    <p class="label">Teléfono</p>
                    <p class="value">{{ $patient['phone'] ?: '—' }}</p>
                </td>
            </tr>
        </table>

        @yield('allergy_strip')

        <div class="content">
            @yield('content')
        </div>

        <table class="signature-footer">
            <tr>
                <td style="width: 56%;">
                    <table>
                        <tr>
                            @if (!empty($verificationQrDataUri))
                                <td style="padding-right: 12px; width: 68px;">
                                    <div class="qr-verify-box">
                                        <img class="qr-verify-img" src="{{ $verificationQrDataUri }}" alt="QR">
                                    </div>
                                </td>
                            @elseif (!empty($verificationQrSvg))
                                <td style="padding-right: 12px; width: 68px;">
                                    <div class="qr-verify-box">{!! $verificationQrSvg !!}</div>
                                </td>
                            @endif
                            <td style="width: 145px;">
                                <div class="footer-date-text">{{ $issuedAt }}</div>
                                <div class="sig-line">{{ $issuedAtLabel ?? 'Fecha de emisión' }}</div>
                            </td>
                        </tr>
                    </table>
                </td>
                <td style="width: 44%; text-align: center;">
                    <table class="sig-assets-table">
                        <tr>
                            @if (!empty($doctor['signature_data_uri']))
                                <td style="padding-right: 6px;">
                                    <img class="sig-img" src="{{ $doctor['signature_data_uri'] }}" alt="Firma del médico">
                                </td>
                            @endif
                            @if (!empty($doctor['stamp_data_uri']))
                                <td>
                                    <img class="stamp-img" src="{{ $doctor['stamp_data_uri'] }}" alt="Sello del médico">
                                </td>
                            @endif
                            @if (empty($doctor['signature_data_uri']) && empty($doctor['stamp_data_uri']))
                                <td>&nbsp;</td>
                            @endif
                        </tr>
                    </table>
                    <div class="sig-line">Firma y sello del médico</div>
                    <div class="sig-sub">
                        {{ $doctor['name'] }}@if (!empty($doctor['license_number'])) · Exeq. {{ $doctor['license_number'] }}@endif
                    </div>
                </td>
            </tr>
        </table>

        <table class="colophon">
            <tr>
                <td style="text-align: left;">@yield('validity_note', 'Documento médico confidencial')</td>
                <td style="text-align: right;">Válido con firma y sello del profesional tratante</td>
            </tr>
        </table>
    </div>
</body>
</html>
