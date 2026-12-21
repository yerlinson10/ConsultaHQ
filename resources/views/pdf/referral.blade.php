@extends('pdf.layout')

@section('content')
    <div class="section-title">Referencia médica / Interconsulta</div>

    <div style="display: flex; gap: 16px; margin-bottom: 14px; border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 14px; background: #f8fafc;">
        <div style="flex: 2;">
            <p class="patient-label">Dirigido a (Especialidad / Servicio / Centro)</p>
            <p class="patient-value">{{ $extra['referred_to'] ?: 'Especialista correspondiente' }}</p>
        </div>
        <div style="flex: 1;">
            <p class="patient-label">Prioridad</p>
            <p class="patient-value" style="color: {{ $extra['urgency'] === 'urgente' ? '#b91c1c' : '#0f766e' }}; text-transform: uppercase;">
                {{ $extra['urgency'] }}
            </p>
        </div>
    </div>

    <p style="font-size: 12px; margin-bottom: 10px;">
        Estimado(a) colega, por medio de la presente refiero al/la paciente <strong>{{ $patient['full_name'] }}</strong> para evaluación y manejo especializado.
    </p>

    <div class="section-title">Motivo de referencia</div>
    <p style="white-space: pre-wrap; margin: 0 0 10px 0;">{{ $extra['referral_reason'] ?: ($consultation['chief_complaint'] ?: 'Evaluación por especialidad.') }}</p>

    @if (!empty($consultation['diagnosis']))
        <div class="section-title">Diagnóstico actual</div>
        <p style="white-space: pre-wrap; margin: 0 0 10px 0;">{{ $consultation['diagnosis'] }}</p>
    @endif

    @if (!empty($consultation['symptoms']) || !empty($consultation['observations']))
        <div class="section-title">Resumen clínico y hallazgos</div>
        <div class="notes-box">{{ trim(($consultation['symptoms'] ? $consultation['symptoms']."\n\n" : '').($consultation['observations'] ?? '')) }}</div>
    @endif

    <p style="margin-top: 22px; font-size: 11.5px; color: #334155;">
        Agradeciendo de antemano su atención y colaboración, quedo a su disposición para cualquier información adicional.
    </p>
@endsection
