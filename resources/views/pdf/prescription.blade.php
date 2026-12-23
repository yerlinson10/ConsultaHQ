@extends('pdf.layout')

@section('allergy_strip')
    @if (!empty($patient['allergies']))
        <div class="allergy-note" style="font-size: 10.5px; margin-top: -8px; margin-bottom: 18px;">
            <strong>Importante — Alergias:</strong> {{ implode(', ', $patient['allergies']) }}
        </div>
    @endif
@endsection

@section('validity_note')Válido por 30 días desde su emisión (vence: {{ $validUntil }})@endsection

@section('content')
    @if (!empty($consultation['diagnosis']))
        <div class="heading heading-first" style="font-size: 9px; margin-bottom: 4px;">Motivo / Diagnóstico</div>
        <div class="rich-text" style="margin: 0 0 18px 0; font-size: 12px; line-height: 1.5; color: #0f172a;">
            {!! \App\Support\RichTextSanitizer::toHtml($consultation['diagnosis']) !!}
        </div>
    @endif

    <table style="width: 100%; margin-bottom: 14px;">
        <tr>
            <td style="width: 28px; vertical-align: middle; font-family: 'DejaVu Serif', Georgia, serif; font-size: 24px; font-weight: 700; color: #0f766e; line-height: 1;">
                Rx
            </td>
            <td style="vertical-align: middle; font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #0f766e;">
                Cómo tomar sus medicamentos
            </td>
        </tr>
    </table>

    @if (empty($prescription['items']))
        <p class="body-muted" style="font-size: 11.5px;">Sin medicamentos registrados en esta consulta.</p>
    @else
        @foreach ($prescription['items'] as $index => $item)
            <div style="background: #f8fafc; border: 0.75px solid #e2e8f0; padding: 12px 16px; margin-bottom: 12px; page-break-inside: avoid;">
                <p style="margin: 0 0 8px 0; font-size: 14px; font-weight: 700; color: #0f172a; line-height: 1.3;">
                    {{ $index + 1 }}. {{ $item['medication'] }}
                </p>

                <table style="width: 100%; border-collapse: collapse; margin: 0;">
                    <tr>
                        <td style="width: 33%; padding: 0 10px 0 0; vertical-align: top;">
                            <p class="label" style="font-size: 8px; margin-bottom: 2px;">¿Cuánto tomar?</p>
                            <p style="margin: 0; font-size: 11.5px; font-weight: 700; color: #0f172a;">
                                {{ $item['dosage'] ?: 'Según indicación' }}
                            </p>
                        </td>
                        <td style="width: 34%; padding: 0 10px 0 0; vertical-align: top;">
                            <p class="label" style="font-size: 8px; margin-bottom: 2px;">¿Cada cuánto?</p>
                            <p style="margin: 0; font-size: 11.5px; font-weight: 700; color: #0f172a;">
                                {{ $item['frequency'] ?: 'Según indicación' }}
                            </p>
                        </td>
                        <td style="width: 33%; padding: 0; vertical-align: top;">
                            <p class="label" style="font-size: 8px; margin-bottom: 2px;">¿Por cuánto tiempo?</p>
                            <p style="margin: 0; font-size: 11.5px; font-weight: 700; color: #0f766e;">
                                {{ $item['duration'] ?: 'Hasta nuevo aviso' }}
                            </p>
                        </td>
                    </tr>
                </table>

                @if (!empty($item['instructions']))
                    <p style="margin: 9px 0 0 0; font-size: 11px; line-height: 1.45; color: #0f172a;">
                        <strong>Indicaciones:</strong> {{ $item['instructions'] }}
                    </p>
                @endif
            </div>
        @endforeach
    @endif

    @if (!empty($prescription['notes']))
        <div style="margin-top: 18px;">
            <p class="heading" style="font-size: 9px; margin: 0 0 6px 0;">Recomendaciones importantes</p>
            <p style="margin: 0; font-size: 11px; line-height: 1.6; color: #0f172a; white-space: pre-wrap;">{{ $prescription['notes'] }}</p>
        </div>
    @endif

    <p style="margin-top: 16px; font-size: 10px; line-height: 1.5; color: #334155;">
        Si presenta alguna molestia o duda con un medicamento, no lo suspenda ni cambie la dosis por su cuenta; comuníquese con su médico.
    </p>
@endsection
