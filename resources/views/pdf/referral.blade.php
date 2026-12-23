@extends('pdf.layout')

@section('allergy_strip')
    @if (!empty($patient['allergies']))
        <div class="allergy-note">
            <strong>Alergias:</strong> {{ implode(', ', $patient['allergies']) }}
        </div>
    @endif
@endsection

@section('validity_note')Referencia médica válida por 30 días desde su emisión (vence: {{ $validUntil }})@endsection

@section('content')
    <table style="width: 100%; margin-bottom: 18px;">
        <tr>
            <td style="width: 70%; vertical-align: top;">
                <p class="label">Dirigido a</p>
                <p style="margin: 0; font-size: 12.5px; font-weight: 700; color: #0f172a;">
                    {{ $extra['referred_to'] ?: 'Especialista correspondiente' }}
                </p>
            </td>
            <td style="width: 30%; vertical-align: top; text-align: right;">
                <p class="label">Prioridad</p>
                <p style="margin: 0; font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: {{ $extra['urgency'] === 'urgente' ? '#991b1b' : '#0f766e' }};">
                    {{ $extra['urgency'] }}
                </p>
            </td>
        </tr>
    </table>

    <div style="font-family: 'DejaVu Serif', Georgia, serif; font-size: 11.5px; line-height: 1.8; color: #0f172a; margin-bottom: 16px;">
        <p style="margin: 0 0 10px 0;">Estimado(a) colega:</p>
        <p style="margin: 0; text-align: justify;">
            Por medio de la presente refiero al/la paciente <strong>{{ $patient['full_name'] }}</strong>@if (!empty($patient['age'])) ({{ $patient['age'] }})@endif para evaluación y manejo especializado.
        </p>
    </div>

    <div class="heading">Motivo de referencia</div>
    <div class="body-text rich-text">{!! \App\Support\RichTextSanitizer::toHtml($extra['referral_reason'] ?: ($consultation['chief_complaint'] ?: 'Evaluación por especialidad.')) !!}</div>

    @if (!empty($consultation['diagnosis']))
        <div class="heading">Diagnóstico actual</div>
        <div class="body-text rich-text">{!! \App\Support\RichTextSanitizer::toHtml($consultation['diagnosis']) !!}</div>
    @endif

    @if (!empty($consultation['symptoms']) || !empty($consultation['observations']))
        <div class="heading">Resumen clínico</div>
        @if (!empty($consultation['symptoms']))
            <div class="body-muted rich-text" style="margin-bottom: {{ !empty($consultation['observations']) ? '10px' : '0' }};">{!! \App\Support\RichTextSanitizer::toHtml($consultation['symptoms']) !!}</div>
        @endif
        @if (!empty($consultation['observations']))
            <div class="body-muted rich-text">{!! \App\Support\RichTextSanitizer::toHtml($consultation['observations']) !!}</div>
        @endif
    @endif

    <p style="margin-top: 20px; font-family: 'DejaVu Serif', Georgia, serif; font-size: 11px; color: #334155;">
        Agradeciendo de antemano su atención, quedo a su disposición para cualquier información adicional.
    </p>
@endsection
