@extends('pdf.layout')

@section('allergy_strip')
    @if (!empty($patient['allergies']))
        <div class="allergy-note" style="font-size: 11px; margin-top: -10px; margin-bottom: 20px;">
            <strong>Importante — Alergias:</strong> {{ implode(', ', $patient['allergies']) }}
        </div>
    @endif
@endsection

@section('validity_note')Válido por 30 días desde su emisión (vence: {{ $validUntil }})@endsection

@section('content')
    @if (!empty($consultation['diagnosis']))
        <div class="heading" style="font-size: 9.5px; margin-bottom: 4px;">Motivo / Diagnóstico</div>
        <div class="rich-text" style="margin: 0 0 22px 0; font-size: 12.5px; line-height: 1.5; color: var(--ink);">
            {!! \App\Support\RichTextSanitizer::toHtml($consultation['diagnosis']) !!}
        </div>
    @endif

    <div style="display: flex; align-items: baseline; gap: 10px; margin-bottom: 16px;">
        <span style="font-family: var(--font-serif); font-size: 28px; font-weight: 700; color: var(--accent); line-height: 1;">&#8478;</span>
        <span style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent);">
            Cómo tomar sus medicamentos
        </span>
    </div>

    @if (empty($prescription['items']))
        <p class="body-muted" style="font-size: 12px;">Sin medicamentos registrados en esta consulta.</p>
    @else
        <div>
            @foreach ($prescription['items'] as $index => $item)
                <div style="background: var(--surface); padding: 14px 18px; margin-bottom: 14px; page-break-inside: avoid;">
                    <p style="margin: 0 0 8px 0; font-size: 15px; font-weight: 700; color: var(--ink); line-height: 1.3;">
                        {{ $index + 1 }}. {{ $item['medication'] }}
                    </p>

                    <table style="width: 100%; border-collapse: collapse; margin: 0;">
                        <tr>
                            <td style="width: 33%; padding: 0 12px 0 0; vertical-align: top;">
                                <p class="label" style="font-size: 8.5px; margin-bottom: 2px;">¿Cuánto tomar?</p>
                                <p style="margin: 0; font-size: 12.5px; font-weight: 600; color: var(--ink);">
                                    {{ $item['dosage'] ?: 'Según indicación' }}
                                </p>
                            </td>
                            <td style="width: 34%; padding: 0 12px 0 0; vertical-align: top;">
                                <p class="label" style="font-size: 8.5px; margin-bottom: 2px;">¿Cada cuánto?</p>
                                <p style="margin: 0; font-size: 12.5px; font-weight: 600; color: var(--ink);">
                                    {{ $item['frequency'] ?: 'Según indicación' }}
                                </p>
                            </td>
                            <td style="width: 33%; padding: 0; vertical-align: top;">
                                <p class="label" style="font-size: 8.5px; margin-bottom: 2px;">¿Por cuánto tiempo?</p>
                                <p style="margin: 0; font-size: 12.5px; font-weight: 600; color: var(--accent); font-variant-numeric: tabular-nums;">
                                    {{ $item['duration'] ?: 'Hasta nuevo aviso' }}
                                </p>
                            </td>
                        </tr>
                    </table>

                    @if (!empty($item['instructions']))
                        <p style="margin: 10px 0 0 0; font-size: 12px; line-height: 1.5; color: var(--ink);">
                            <strong>Indicaciones:</strong> {{ $item['instructions'] }}
                        </p>
                    @endif
                </div>
            @endforeach
        </div>
    @endif

    @if (!empty($prescription['notes']))
        <div style="margin-top: 22px;">
            <p class="heading" style="font-size: 9.5px; margin: 0 0 6px 0;">Recomendaciones importantes</p>
            <p style="margin: 0; font-size: 12px; line-height: 1.65; color: var(--ink); white-space: pre-wrap;">{{ $prescription['notes'] }}</p>
        </div>
    @endif

    <p style="margin-top: 18px; font-size: 10.5px; line-height: 1.5; color: var(--ink-soft);">
        Si presenta alguna molestia o duda con un medicamento, no lo suspenda ni cambie la dosis por su cuenta; comuníquese con su médico.
    </p>
@endsection
