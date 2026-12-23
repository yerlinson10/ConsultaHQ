<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Cierre de Caja {{ $dateLabel }} — {{ $clinicName }}</title>
    <style>
        @page { size: letter; margin: 16mm 16mm 18mm 16mm; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: "DejaVu Sans", Helvetica, Arial, sans-serif;
            font-size: 10.5px;
            color: #0f172a;
            line-height: 1.45;
        }
        table { width: 100%; border-collapse: collapse; }
        .header-table {
            border-bottom: 2px solid #0f766e;
            margin-bottom: 16px;
        }
        .header-table td {
            vertical-align: top;
            padding-bottom: 10px;
        }
        .logo { max-height: 40px; max-width: 96px; display: block; }
        h1 { font-size: 15px; color: #0f766e; }
        .meta { font-size: 9.5px; color: #64748b; margin-top: 2px; }
        .title-right { text-align: right; }
        .title-right h2 { font-size: 13px; color: #0f172a; }
        .card {
            border: 1px solid #cbd5e1;
            padding: 10px 12px;
            background: #f8fafc;
            vertical-align: top;
            page-break-inside: avoid;
        }
        .card-title { font-size: 9.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #0f766e; margin-bottom: 4px; }
        .big-num { font-size: 17px; font-weight: 700; color: #0f172a; }
        .method-table td { font-size: 9.5px; padding: 2px 0; color: #334155; }
        .data-table { margin-top: 10px; }
        .data-table th {
            text-align: left;
            font-size: 8.5px;
            text-transform: uppercase;
            letter-spacing: 0.04em;
            color: #64748b;
            border-bottom: 1px solid #cbd5e1;
            padding: 6px 4px;
        }
        .data-table td { padding: 6px 4px; border-bottom: 1px solid #e2e8f0; font-size: 9.5px; }
        .num { text-align: right; white-space: nowrap; }
        .footer-table {
            margin-top: 22px;
            border-top: 1px dashed #cbd5e1;
            font-size: 9px;
            color: #64748b;
            page-break-inside: avoid;
        }
        .footer-table td { padding-top: 9px; }
    </style>
</head>
<body>
    <table class="header-table">
        <tr>
            <td style="width: 60%;">
                <table>
                    <tr>
                        @if (!empty($logoDataUri))
                            <td style="padding-right: 10px; width: 1%; white-space: nowrap; vertical-align: top;">
                                <img class="logo" src="{{ $logoDataUri }}" alt="Logo">
                            </td>
                        @endif
                        <td style="vertical-align: top;">
                            <h1>{{ $clinicName }}</h1>
                            @if ($clinicAddress || $clinicPhone || !empty($clinicRnc))
                                <p class="meta">{{ collect([$clinicAddress, $clinicPhone, !empty($clinicRnc) ? "RNC: {$clinicRnc}" : null])->filter()->implode(' · ') }}</p>
                            @endif
                        </td>
                    </tr>
                </table>
            </td>
            <td class="title-right" style="width: 40%;">
                <h2>Cierre / Cuadre de Caja</h2>
                <p class="meta">Fecha contable: <strong>{{ $dateLabel }}</strong></p>
                <p class="meta">Emitido: {{ $generatedAt }} · {{ $generatedBy }}</p>
            </td>
        </tr>
    </table>

    @if (empty($totalsByCurrency))
        <div class="card">
            <div class="card-title">Sin movimientos</div>
            <p class="meta">No se registraron cobros pagados en la fecha {{ $dateLabel }}.</p>
        </div>
    @else
        @foreach (array_chunk($totalsByCurrency, 2) as $pair)
            <table style="width: 100%; margin-bottom: 14px;">
                <tr>
                    @foreach ($pair as $idx => $group)
                        <td class="card" style="width: {{ count($pair) === 1 ? '100%' : '49%' }};">
                            <div class="card-title">Total Cobrado ({{ $group['currency'] }}) · {{ $group['count'] }} recibo(s)</div>
                            <div class="big-num">{{ \App\Enums\Currency::formatCents($group['total_cents'], $group['currency']) }}</div>
                            @if ($group['insurance_cents'] > 0)
                                <table class="method-table" style="margin-top: 4px;">
                                    <tr>
                                        <td>Cobertura ARS (CxC):</td>
                                        <td class="num"><strong>{{ \App\Enums\Currency::formatCents($group['insurance_cents'], $group['currency']) }}</strong></td>
                                    </tr>
                                </table>
                            @endif
                            <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 7px 0;">
                            <table class="method-table">
                                @foreach ($group['by_method'] as $m)
                                    <tr>
                                        <td>{{ $m['label'] }} ({{ $m['count'] }})</td>
                                        <td class="num">{{ \App\Enums\Currency::formatCents($m['total_cents'], $group['currency']) }}</td>
                                    </tr>
                                @endforeach
                            </table>
                        </td>
                        @if (count($pair) === 2 && $idx === 0)
                            <td style="width: 2%;"></td>
                        @endif
                    @endforeach
                </tr>
            </table>
        @endforeach

        <table class="data-table">
            <thead>
                <tr>
                    <th>Recibo</th>
                    <th>Hora</th>
                    <th>Paciente</th>
                    <th>Concepto</th>
                    <th>Método</th>
                    <th>Caja</th>
                    <th class="num">ARS</th>
                    <th class="num">Cobrado</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($payments as $p)
                    <tr>
                        <td style="font-family: 'DejaVu Sans Mono', monospace;">{{ $p->receipt_number ?? sprintf('REC-%04d', $p->id) }}</td>
                        <td>{{ $p->paid_at ? \Carbon\Carbon::instance($p->paid_at)->setTimezone($timezone)->format('H:i') : '—' }}</td>
                        <td>{{ $p->patient?->full_name ?? '—' }}</td>
                        <td>{{ $p->concept ?? 'Consulta médica' }}</td>
                        <td>{{ $p->methodLabel() }}</td>
                        <td>{{ $p->recordedBy?->name ?? '—' }}</td>
                        <td class="num">{{ $p->insurance_coverage_cents > 0 ? \App\Enums\Currency::formatCents($p->insurance_coverage_cents, $p->currency ?: 'DOP') : '—' }}</td>
                        <td class="num"><strong>{{ \App\Enums\Currency::formatCents($p->amount_cents, $p->currency ?: 'DOP') }}</strong></td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

    <table class="footer-table">
        <tr>
            <td style="text-align: left;">Recibos anulados en la jornada: {{ $voidedCount }}</td>
            <td style="text-align: right;">Firma responsable de caja: ___________________________</td>
        </tr>
    </table>
</body>
</html>
