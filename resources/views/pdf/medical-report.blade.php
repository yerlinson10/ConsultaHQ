@extends('pdf.layout')

@section('allergy_strip')
    @if (!empty($patient['allergies']))
        <div class="allergy-note">
            <strong>Alergias conocidas:</strong> {{ implode(', ', $patient['allergies']) }}
        </div>
    @endif
@endsection

@section('content')
    @if (!empty($patient['background_notes']))
        <div class="heading">Antecedentes médicos</div>
        <p class="body-muted" style="margin-bottom: 18px;">{{ $patient['background_notes'] }}</p>
    @endif

    @if (!empty($consultation['chief_complaint']))
        <div class="heading">Motivo de consulta</div>
        <div class="body-text rich-content" style="margin-bottom: 18px;">{!! \App\Support\RichText::clean($consultation['chief_complaint']) !!}</div>
    @endif

    @if (!empty($consultation['symptoms']))
        <div class="heading">Síntomas y hallazgos clínicos</div>
        <div class="body-text rich-content" style="margin-bottom: 18px;">{!! \App\Support\RichText::clean($consultation['symptoms']) !!}</div>
    @endif

    @if (!empty($consultation['diagnosis']))
        <div class="heading">Diagnóstico</div>
        <div class="rich-content" style="margin: 0 0 18px 0; font-size: 12.5px; font-weight: 700; color: var(--ink); line-height: 1.5;">
            {!! \App\Support\RichText::clean($consultation['diagnosis']) !!}
        </div>
    @endif

    @if (!empty($consultation['observations']))
        <div class="heading">Informe y evolución médica</div>
        <div class="body-text rich-content" style="margin-bottom: 18px;">{!! \App\Support\RichText::clean($consultation['observations']) !!}</div>
    @endif

    @if (!empty($prescription['items']))
        <div class="heading" style="margin-top: 22px;">Tratamiento indicado</div>
        <div style="background: var(--surface); padding: 12px 16px; margin-bottom: 12px;">
            @foreach ($prescription['items'] as $index => $item)
                <p style="margin: {{ $index === 0 ? '0' : '8px' }} 0 0 0; font-size: 11px; line-height: 1.55; color: var(--ink);">
                    <strong>{{ $index + 1 }}. {{ $item['medication'] }}</strong>
                    @php
                        $details = array_filter([
                            $item['dosage'] ?? null,
                            $item['frequency'] ?? null,
                            $item['duration'] ?? null,
                        ]);
                    @endphp
                    @if ($details)
                        — {{ implode(' · ', $details) }}
                    @endif
                    @if (!empty($item['instructions']))
                        <br><span style="color: var(--ink-soft);">{{ $item['instructions'] }}</span>
                    @endif
                </p>
            @endforeach
        </div>
    @endif

    @if (!empty($prescription['notes']))
        <div class="heading">Recomendaciones</div>
        <p class="body-muted">{{ $prescription['notes'] }}</p>
    @endif
@endsection
