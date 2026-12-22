<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Cierre de Caja {{ $dateLabel }} — {{ $clinicName }}</title>
    <style>
        @page { size: letter; margin: 16mm 16mm 18mm 16mm; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            font-size: 11px;
            color: #0f172a;
            line-height: 1.45;
        }
        .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            border-bottom: 2px solid #0f766e;
            padding-bottom: 12px;
            margin-bottom: 18px;
        }
        .brand { display: flex; gap: 12px; align-items: flex-start; }
        .logo { max-height: 40px; max-width: 96px; object-fit: contain; }
        h1 { font-size: 16px; color: #0f766e; }
        .meta { font-size: 10px; color: #64748b; margin-top: 2px; }
        .title-right { text-align: right; }
        .title-right h2 { font-size: 14px; color: #0f172a; }
        .summary-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
            gap: 12px;
            margin-bottom: 18px;
        }
        .card {
            border: 1px solid #cbd5e1;
            border-radius: 6px;
            padding: 12px;
            background: #f8fafc;
            break-inside: avoid;
        }
        .card-title { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #0f766e; margin-bottom: 4px; }
        .big-num { font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums; }
        .method-row { display: flex; justify-content: space-between; font-size: 10.5px; margin-top: 4px; color: #334155; font-variant-numeric: tabular-nums; }
        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        th {
            text-align: left;
            font-size: 9.5px;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            color: #64748b;
            border-bottom: 1px solid #cbd5e1;
            padding: 6px 4px;
        }
        td { padding: 6px 4px; border-bottom: 1px solid #e2e8f0; font-size: 10px; }
        .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .footer {
            margin-top: 24px;
            padding-top: 10px;
            border-top: 1px dashed #cbd5e1;
            display: flex;
            justify-content: space-between;
            font-size: 9.5px;
            color: #64748b;
            break-inside: avoid;
        }
    </style>
</head>
<body>
    <div class="header">
        <div class="brand">
            @if (!empty($logoDataUri))
                <img class="logo" src="{{ $logoDataUri }}" alt="Logo">
            @endif
            <div>
                <h1>{{ $clinicName }}</h1>
                @if ($clinicAddress || $clinicPhone || !empty($clinicRnc))
                    <p class="meta">{{ collect([$clinicAddress, $clinicPhone, !empty($clinicRnc) ? "RNC: {$clinicRnc}" : null])->filter()->implode(' · ') }}</p>
                @endif
            </div>
        </div>
        <div class="title-right">
            <h2>Cierre / Cuadre de Caja</h2>
            <p class="meta">Fecha contable: <strong>{{ $dateLabel }}</strong></p>
            <p class="meta">Emitido: {{ $generatedAt }} · {{ $generatedBy }}</p>
        </div>
    </div>

    @if (empty($totalsByCurrency))
        <div class="card">
            <div class="card-title">Sin movimientos</div>
            <p class="meta">No se registraron cobros pagados en la fecha {{ $dateLabel }}.</p>
        </div>
    @else
        <div class="summary-grid">
            @foreach ($totalsByCurrency as $group)
                <div class="card">
                    <div class="card-title">Total Cobrado ({{ $group['currency'] }}) · {{ $group['count'] }} recibo(s)</div>
                    <div class="big-num">{{ \App\Enums\Currency::formatCents($group['total_cents'], $group['currency']) }}</div>
                    @if ($group['insurance_cents'] > 0)
                        <div class="method-row">
                            <span>Cobertura ARS (CxC):</span>
                            <strong>{{ \App\Enums\Currency::formatCents($group['insurance_cents'], $group['currency']) }}</strong>
                        </div>
                    @endif
                    <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 8px 0;">
                    @foreach ($group['by_method'] as $m)
                        <div class="method-row">
                            <span>{{ $m['label'] }} ({{ $m['count'] }})</span>
                            <span>{{ \App\Enums\Currency::formatCents($m['total_cents'], $group['currency']) }}</span>
                        </div>
                    @endforeach
                </div>
            @endforeach
        </div>

        <table>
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
                        <td style="font-family: monospace;">{{ $p->receipt_number ?? sprintf('REC-%04d', $p->id) }}</td>
                        <td class="num" style="text-align: left;">{{ $p->paid_at ? \Carbon\Carbon::instance($p->paid_at)->setTimezone($timezone)->format('H:i') : '—' }}</td>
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

    <div class="footer">
        <span>Recibos anulados en la jornada: {{ $voidedCount }}</span>
        <span>Firma responsable de caja: ___________________________</span>
    </div>
</body>
</html>
