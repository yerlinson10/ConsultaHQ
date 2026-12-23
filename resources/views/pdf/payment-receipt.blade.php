<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Recibo {{ $payment->receipt_number ?? ('REC-' . $payment->id) }} — {{ $clinicName }}</title>
    <style>
        @page {
            size: letter;
            margin: 14mm 16mm;
        }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: "DejaVu Sans", Helvetica, Arial, sans-serif;
            color: #0f172a;
            background: {{ $printable ? '#f1f5f9' : '#ffffff' }};
            padding: {{ $printable ? '24px 16px' : '0' }};
            font-size: 12px;
            line-height: 1.45;
        }
        table { width: 100%; border-collapse: collapse; }
        .toolbar {
            max-width: 680px;
            margin: 0 auto 16px auto;
            text-align: right;
        }
        .btn {
            display: inline-block;
            padding: 8px 14px;
            border-radius: 6px;
            font-size: 12px;
            font-weight: 700;
            text-decoration: none;
            cursor: pointer;
            border: 1px solid #cbd5e1;
            background: #ffffff;
            color: #0f172a;
            margin-left: 6px;
        }
        .btn-primary {
            background: #0f766e;
            border-color: #0f766e;
            color: #ffffff;
        }
        .receipt {
            max-width: 680px;
            margin: 0 auto;
            background: #ffffff;
            border: {{ $printable ? '1px solid #e2e8f0' : 'none' }};
            padding: 24px;
        }
        .void-banner {
            background: #fef2f2;
            border: 1px solid #fecaca;
            color: #991b1b;
            padding: 10px 14px;
            margin-bottom: 16px;
            font-size: 11px;
        }
        .header-table {
            border-bottom: 2px solid #0f766e;
            margin-bottom: 18px;
        }
        .header-table td {
            vertical-align: top;
            padding-bottom: 14px;
        }
        .clinic-logo {
            max-height: 44px;
            max-width: 100px;
            display: block;
        }
        .clinic-name {
            font-size: 17px;
            font-weight: 700;
            color: #0f172a;
        }
        .clinic-meta {
            color: #475569;
            font-size: 10.5px;
            margin-top: 2px;
        }
        .receipt-label {
            font-size: 9.5px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.08em;
            color: #0f766e;
        }
        .receipt-number {
            font-family: "DejaVu Sans Mono", monospace;
            font-size: 15px;
            font-weight: 700;
            color: #0f172a;
            margin-top: 2px;
        }
        .receipt-date { font-size: 10.5px; color: #64748b; margin-top: 2px; }
        .info-grid {
            width: 100%;
            margin-bottom: 18px;
            page-break-inside: avoid;
        }
        .box {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            padding: 11px 13px;
            vertical-align: top;
        }
        .box-title {
            font-size: 9.5px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.06em;
            color: #64748b;
            margin-bottom: 4px;
        }
        .box-value { font-weight: 700; color: #0f172a; }
        .box-sub { font-size: 10.5px; color: #475569; margin-top: 2px; }
        .items-table { margin-bottom: 16px; }
        .items-table th {
            text-align: left;
            font-size: 10px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            color: #64748b;
            border-bottom: 1px solid #cbd5e1;
            padding: 8px 0;
        }
        .items-table td { padding: 11px 0; border-bottom: 1px solid #e2e8f0; }
        .num { text-align: right; white-space: nowrap; }
        .totals-table {
            width: 280px;
            margin-left: auto;
            page-break-inside: avoid;
        }
        .totals-table td {
            padding: 4px 0;
            font-size: 11.5px;
            color: #334155;
        }
        .totals-grand td {
            border-top: 2px solid #0f172a;
            padding-top: 8px;
            font-size: 14px;
            font-weight: 700;
            color: #0f172a;
        }
        .footer-table {
            margin-top: 24px;
            border-top: 1px dashed #cbd5e1;
            font-size: 10px;
            color: #64748b;
            page-break-inside: avoid;
        }
        .footer-table td {
            padding-top: 10px;
        }
        @media print {
            body { background: #ffffff; padding: 0; }
            .toolbar { display: none !important; }
            .receipt { border: none; padding: 10px; max-width: none; }
        }
    </style>
</head>
<body>
    @if ($printable)
        <div class="toolbar">
            <a href="{{ $pdfUrl }}" class="btn">Descargar PDF</a>
            <button type="button" class="btn btn-primary" onclick="window.print()">Imprimir recibo</button>
        </div>
    @endif

    <div class="receipt">
        @if ($payment->status === 'void')
            <div class="void-banner">
                <strong>COMPROBANTE ANULADO</strong>
                @if ($payment->voided_at)
                    · {{ $payment->voided_at->format('d/m/Y H:i') }}
                @endif
                @if ($payment->voidedBy)
                    por {{ $payment->voidedBy->name }}
                @endif
                @if ($payment->void_reason)
                    — Motivo: {{ $payment->void_reason }}
                @endif
            </div>
        @endif

        <table class="header-table">
            <tr>
                <td style="width: 64%;">
                    <table>
                        <tr>
                            @if (!empty($logoDataUri))
                                <td style="padding-right: 10px; width: 1%; white-space: nowrap; vertical-align: top;">
                                    <img class="clinic-logo" src="{{ $logoDataUri }}" alt="Logo">
                                </td>
                            @endif
                            <td style="vertical-align: top;">
                                <div class="clinic-name">{{ $clinicName }}</div>
                                @if ($doctor)
                                    <div class="clinic-meta">
                                        {{ $doctor->name }}@if ($specialty) · {{ $specialty }}@endif
                                        @if ($licenseNumber) · Exeq. {{ $licenseNumber }}@endif
                                    </div>
                                @endif
                                @if ($clinicAddress || $clinicPhone || !empty($clinicRnc))
                                    <div class="clinic-meta">
                                        {{ collect([$clinicAddress, $clinicPhone, !empty($clinicRnc) ? "RNC: {$clinicRnc}" : null])->filter()->implode(' · ') }}
                                    </div>
                                @endif
                            </td>
                        </tr>
                    </table>
                </td>
                <td style="width: 36%; text-align: right;">
                    <div class="receipt-label">Comprobante de pago</div>
                    <div class="receipt-number">{{ $payment->receipt_number ?? sprintf('REC-%04d', $payment->id) }}</div>
                    @if ($payment->ncf_number)
                        <div class="receipt-date" style="font-weight: 700; color: #0f172a;">NCF: {{ $payment->ncf_number }}</div>
                    @endif
                    <div class="receipt-date">
                        {{ ($payment->paid_at ?? $payment->created_at)?->format('d/m/Y h:i A') }}
                    </div>
                </td>
            </tr>
        </table>

        <table class="info-grid">
            <tr>
                <td class="box" style="width: 49%;">
                    <div class="box-title">Paciente</div>
                    <div class="box-value">{{ $patient?->full_name ?? '—' }}</div>
                    @if ($patient?->document_id)
                        <div class="box-sub">ID / Cédula: {{ $patient->document_id }}</div>
                    @endif
                    @if ($payment->insurance_provider || $patient?->insurance_provider)
                        <div class="box-sub">Seguro / ARS: {{ $payment->insurance_provider ?: $patient->insurance_provider }}</div>
                    @endif
                    @if ($payment->authorization_number)
                        <div class="box-sub">Autorización: {{ $payment->authorization_number }}</div>
                    @endif
                </td>
                <td style="width: 2%;"></td>
                <td class="box" style="width: 49%;">
                    <div class="box-title">Detalle del pago</div>
                    <div class="box-value">{{ $payment->methodLabel() }}</div>
                    @if ($payment->reference)
                        <div class="box-sub">Referencia: {{ $payment->reference }}</div>
                    @endif
                    <div class="box-sub">Estado: {{ $payment->statusLabel() }}</div>
                </td>
            </tr>
        </table>

        <table class="items-table">
            <thead>
                <tr>
                    <th>Concepto / Servicio</th>
                    <th class="num">Monto</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td>
                        <strong>{{ $payment->concept ?? $payment->medicalService?->name ?? 'Consulta médica' }}</strong>
                        @if ($payment->notes)
                            <div style="font-size: 11px; color: #64748b; margin-top: 2px;">{{ $payment->notes }}</div>
                        @endif
                    </td>
                    <td class="num">
                        {{ \App\Enums\Currency::formatCents($payment->subtotal_cents ?: $payment->amount_cents, $payment->currency ?: 'DOP') }}
                    </td>
                </tr>
            </tbody>
        </table>

        <table class="totals-table">
            @if ($payment->discount_cents > 0)
                <tr>
                    <td>Descuento</td>
                    <td class="num">- {{ \App\Enums\Currency::formatCents($payment->discount_cents, $payment->currency ?: 'DOP') }}</td>
                </tr>
            @endif
            @if ($payment->insurance_coverage_cents > 0)
                <tr>
                    <td>Cobertura seguro / ARS</td>
                    <td class="num">- {{ \App\Enums\Currency::formatCents($payment->insurance_coverage_cents, $payment->currency ?: 'DOP') }}</td>
                </tr>
            @endif
            <tr class="totals-grand">
                <td>Total pagado</td>
                <td class="num">{{ \App\Enums\Currency::formatCents($payment->amount_cents, $payment->currency ?: 'DOP') }}</td>
            </tr>
            @if ($payment->method === 'cash' && $payment->amount_received_cents !== null)
                <tr>
                    <td style="font-size: 11px; color: #64748b; padding-top: 6px;">Efectivo recibido</td>
                    <td class="num" style="font-size: 11px; color: #64748b; padding-top: 6px;">{{ \App\Enums\Currency::formatCents($payment->amount_received_cents, $payment->currency ?: 'DOP') }}</td>
                </tr>
                <tr>
                    <td style="font-size: 11px; color: #64748b;">Devuelta</td>
                    <td class="num" style="font-size: 11px; color: #64748b;">{{ \App\Enums\Currency::formatCents($payment->change_cents, $payment->currency ?: 'DOP') }}</td>
                </tr>
            @endif
        </table>

        <table class="footer-table">
            <tr>
                <td style="text-align: left;">Atendido en caja por: {{ $payment->recordedBy?->name ?? '—' }}</td>
                <td style="text-align: right;">Gracias por su confianza</td>
            </tr>
        </table>
    </div>
</body>
</html>
