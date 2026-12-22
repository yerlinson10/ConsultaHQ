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
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            color: #0f172a;
            background: {{ $printable ? '#f1f5f9' : '#ffffff' }};
            padding: {{ $printable ? '24px 16px' : '0' }};
            font-size: 13px;
            line-height: 1.5;
        }
        .toolbar {
            max-width: 680px;
            margin: 0 auto 16px auto;
            display: flex;
            justify-content: flex-end;
            gap: 8px;
        }
        .btn {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 8px 14px;
            border-radius: 8px;
            font-size: 13px;
            font-weight: 600;
            text-decoration: none;
            cursor: pointer;
            border: 1px solid #cbd5e1;
            background: #ffffff;
            color: #0f172a;
        }
        .btn-primary {
            background: #0f766e;
            border-color: #0f766e;
            color: #ffffff;
        }
        .receipt {
            position: relative;
            max-width: 680px;
            margin: 0 auto;
            background: #ffffff;
            border: {{ $printable ? '1px solid #e2e8f0' : 'none' }};
            border-radius: {{ $printable ? '12px' : '0' }};
            padding: 28px;
            overflow: hidden;
        }
        .void-banner {
            background: #fef2f2;
            border: 1px solid #fecaca;
            color: #991b1b;
            padding: 10px 14px;
            border-radius: 8px;
            margin-bottom: 18px;
            font-size: 12px;
        }
        .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 18px;
            border-bottom: 2px solid #0f766e;
            padding-bottom: 16px;
            margin-bottom: 20px;
        }
        .header-brand {
            display: flex;
            align-items: flex-start;
            gap: 12px;
        }
        .clinic-logo {
            max-height: 44px;
            max-width: 100px;
            object-fit: contain;
        }
        .clinic-name {
            font-size: 18px;
            font-weight: 700;
            color: #0f172a;
            letter-spacing: -0.01em;
        }
        .clinic-meta {
            color: #475569;
            font-size: 11.5px;
            margin-top: 2px;
        }
        .receipt-badge { text-align: right; }
        .receipt-label {
            font-size: 10px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.08em;
            color: #0f766e;
        }
        .receipt-number {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 16px;
            font-weight: 700;
            color: #0f172a;
            margin-top: 2px;
        }
        .receipt-date { font-size: 11px; color: #64748b; margin-top: 2px; }
        .grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 14px;
            margin-bottom: 20px;
            break-inside: avoid;
        }
        .box {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 12px 14px;
        }
        .box-title {
            font-size: 10px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.06em;
            color: #64748b;
            margin-bottom: 5px;
        }
        .box-value { font-weight: 600; color: #0f172a; }
        .box-sub { font-size: 11.5px; color: #475569; margin-top: 2px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
        th {
            text-align: left;
            font-size: 11px;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            color: #64748b;
            border-bottom: 1px solid #cbd5e1;
            padding: 8px 0;
        }
        td { padding: 12px 0; border-bottom: 1px solid #e2e8f0; }
        .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .totals {
            margin-left: auto;
            width: 280px;
            break-inside: avoid;
            page-break-inside: avoid;
        }
        .totals-row {
            display: flex;
            justify-content: space-between;
            padding: 4px 0;
            font-size: 13px;
            color: #334155;
        }
        .totals-row.grand {
            border-top: 2px solid #0f172a;
            margin-top: 6px;
            padding-top: 8px;
            font-size: 16px;
            font-weight: 700;
            color: #0f172a;
        }
        .footer {
            margin-top: 26px;
            padding-top: 12px;
            border-top: 1px dashed #cbd5e1;
            display: flex;
            justify-content: space-between;
            font-size: 11px;
            color: #64748b;
            break-inside: avoid;
            page-break-inside: avoid;
        }
        @media print {
            body { background: #ffffff; padding: 0; }
            .toolbar { display: none !important; }
            .receipt { border: none; border-radius: 0; padding: 10px; max-width: none; }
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

        <div class="header">
            <div class="header-brand">
                @if (!empty($logoDataUri))
                    <img class="clinic-logo" src="{{ $logoDataUri }}" alt="Logo">
                @endif
                <div>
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
                </div>
            </div>
            <div class="receipt-badge">
                <div class="receipt-label">Comprobante de pago</div>
                <div class="receipt-number">{{ $payment->receipt_number ?? sprintf('REC-%04d', $payment->id) }}</div>
                @if ($payment->ncf_number)
                    <div class="receipt-date" style="font-weight: 600; color: #0f172a;">NCF: {{ $payment->ncf_number }}</div>
                @endif
                <div class="receipt-date">
                    {{ ($payment->paid_at ?? $payment->created_at)?->format('d/m/Y h:i A') }}
                </div>
            </div>
        </div>

        <div class="grid">
            <div class="box">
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
            </div>
            <div class="box">
                <div class="box-title">Detalle del pago</div>
                <div class="box-value">{{ $payment->methodLabel() }}</div>
                @if ($payment->reference)
                    <div class="box-sub">Referencia: {{ $payment->reference }}</div>
                @endif
                <div class="box-sub">Estado: {{ $payment->statusLabel() }}</div>
            </div>
        </div>

        <table>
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
                            <div style="font-size: 12px; color: #64748b; margin-top: 2px;">{{ $payment->notes }}</div>
                        @endif
                    </td>
                    <td class="num">
                        {{ \App\Enums\Currency::formatCents($payment->subtotal_cents ?: $payment->amount_cents, $payment->currency ?: 'DOP') }}
                    </td>
                </tr>
            </tbody>
        </table>

        <div class="totals">
            @if ($payment->discount_cents > 0)
                <div class="totals-row">
                    <span>Descuento</span>
                    <span class="num">- {{ \App\Enums\Currency::formatCents($payment->discount_cents, $payment->currency ?: 'DOP') }}</span>
                </div>
            @endif
            @if ($payment->insurance_coverage_cents > 0)
                <div class="totals-row">
                    <span>Cobertura seguro / ARS</span>
                    <span class="num">- {{ \App\Enums\Currency::formatCents($payment->insurance_coverage_cents, $payment->currency ?: 'DOP') }}</span>
                </div>
            @endif
            <div class="totals-row grand">
                <span>Total pagado</span>
                <span class="num">{{ \App\Enums\Currency::formatCents($payment->amount_cents, $payment->currency ?: 'DOP') }}</span>
            </div>
            @if ($payment->method === 'cash' && $payment->amount_received_cents !== null)
                <div class="totals-row" style="margin-top: 6px; font-size: 12px; color: #64748b;">
                    <span>Efectivo recibido</span>
                    <span class="num">{{ \App\Enums\Currency::formatCents($payment->amount_received_cents, $payment->currency ?: 'DOP') }}</span>
                </div>
                <div class="totals-row" style="font-size: 12px; color: #64748b;">
                    <span>Devuelta</span>
                    <span class="num">{{ \App\Enums\Currency::formatCents($payment->change_cents, $payment->currency ?: 'DOP') }}</span>
                </div>
            @endif
        </div>

        <div class="footer">
            <span>Atendido en caja por: {{ $payment->recordedBy?->name ?? '—' }}</span>
            <span>Gracias por su confianza</span>
        </div>
    </div>
</body>
</html>
