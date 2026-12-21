@extends('pdf.layout')

@section('allergy_strip')
    @if (!empty($patient['allergies']))
        <div class="allergy-note">
            <strong>Alergias:</strong> {{ implode(', ', $patient['allergies']) }}
        </div>
    @endif
@endsection

@section('content')
    <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 24px;">
        <div>
            <p class="label">Dirigido a</p>
            <p style="margin: 0; font-size: 13px; font-weight: 700; color: var(--ink);">
                {{ $extra['referred_to'] ?: 'Especialista correspondiente' }}
            </p>
        </div>
        <div style="text-align: right;">
            <p class="label">Prioridad</p>
            <p style="margin: 0; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: {{ $extra['urgency'] === 'urgente' ? '#991b1b' : 'var(--accent)' }};">
                {{ $extra['urgency'] }}
            </p>
        </div>
    </div>

    <div style="font-family: var(--font-serif); font-size: 12px; line-height: 1.85; color: var(--ink); margin-bottom: 20px;">
        <p style="margin: 0 0 12px 0;">Estimado(a) colega:</p>
        <p style="margin: 0; text-align: justify;">
            Por medio de la presente refiero al/la paciente <strong>{{ $patient['full_name'] }}</strong>@if (!empty($patient['age'])) ({{ $patient['age'] }})@endif para evaluación y manejo especializado.
        </p>
    </div>

    <div class="heading">Motivo de referencia</div>
    <p class="body-text">{{ $extra['referral_reason'] ?: ($consultation['chief_complaint'] ?: 'Evaluación por especialidad.') }}</p>

    @if (!empty($consultation['diagnosis']))
        <div class="heading">Diagnóstico actual</div>
        <p class="body-text">{{ $consultation['diagnosis'] }}</p>
    @endif

    @if (!empty($consultation['symptoms']) || !empty($consultation['observations']))
        <div class="heading">Resumen clínico</div>
        <p class="body-muted">{{ trim(($consultation['symptoms'] ? $consultation['symptoms']."\n\n" : '').($consultation['observations'] ?? '')) }}</p>
    @endif

    <p style="margin-top: 24px; font-family: var(--font-serif); font-size: 11.5px; color: var(--ink-soft);">
        Agradeciendo de antemano su atención, quedo a su disposición para cualquier información adicional.
    </p>
@endsection
