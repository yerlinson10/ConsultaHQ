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
        <div class="body-muted rich-content" style="margin-bottom: 16px;">{!! \App\Support\RichTextSanitizer::toHtml($patient['background_notes']) !!}</div>
    @endif

    @if (!empty($consultation['chief_complaint']))
        <div class="heading">Motivo de consulta</div>
        <div class="body-text rich-content" style="margin-bottom: 16px;">{!! \App\Support\RichTextSanitizer::toHtml($consultation['chief_complaint']) !!}</div>
    @endif

    @if (!empty($consultation['vital_signs']))
        @php
            $vs = $consultation['vital_signs'];
            $vsParts = [];
            if (!empty($vs['bp_systolic']) && !empty($vs['bp_diastolic'])) {
                $vsParts[] = 'PA: '.$vs['bp_systolic'].'/'.$vs['bp_diastolic'].' mmHg';
            }
            if (!empty($vs['heart_rate'])) {
                $vsParts[] = 'FC: '.$vs['heart_rate'].' lpm';
            }
            if (!empty($vs['respiratory_rate'])) {
                $vsParts[] = 'FR: '.$vs['respiratory_rate'].' rpm';
            }
            if (!empty($vs['temperature_c'])) {
                $vsParts[] = 'Temp: '.$vs['temperature_c'].' °C';
            }
            if (!empty($vs['spo2'])) {
                $vsParts[] = 'SpO2: '.$vs['spo2'].'%';
            }
            if (!empty($vs['weight_kg'])) {
                $vsParts[] = 'Peso: '.$vs['weight_kg'].' kg';
            }
            if (!empty($vs['height_cm'])) {
                $vsParts[] = 'Talla: '.$vs['height_cm'].' cm';
            }
            if (!empty($vs['bmi'])) {
                $vsParts[] = 'IMC: '.$vs['bmi'];
            }
        @endphp
        @if (!empty($vsParts))
            <div class="heading">Signos vitales</div>
            <div style="background: var(--surface); border: 0.75px solid #e2e8f0; border-radius: 4px; padding: 8px 12px; margin-bottom: 16px; font-size: 10.5px; font-variant-numeric: tabular-nums; break-inside: avoid;">
                {{ implode('  ·  ', $vsParts) }}
            </div>
        @endif
    @endif

    @if (!empty($consultation['symptoms']))
        <div class="heading">Síntomas y hallazgos clínicos</div>
        <div class="body-text rich-content" style="margin-bottom: 16px;">{!! \App\Support\RichTextSanitizer::toHtml($consultation['symptoms']) !!}</div>
    @endif

    @if (!empty($consultation['diagnosis']) || !empty($consultation['cie10_codes']))
        <div class="heading">Diagnóstico</div>
        @if (!empty($consultation['cie10_codes']))
            <div style="margin-bottom: 8px;">
                @foreach ($consultation['cie10_codes'] as $code)
                    <span style="display: inline-block; background: #f0fdfa; border: 0.75px solid #99f6e4; color: #0f766e; font-size: 9.5px; font-weight: 600; padding: 2px 7px; border-radius: 4px; margin: 0 6px 4px 0;">
                        {{ $code['code'] }}@if (!empty($code['description'])) — {{ $code['description'] }}@endif
                    </span>
                @endforeach
            </div>
        @endif
        @if (!empty($consultation['diagnosis']))
            <div class="rich-content" style="margin: 0 0 16px 0; font-size: 12px; font-weight: 700; color: var(--ink); line-height: 1.5;">
                {!! \App\Support\RichTextSanitizer::toHtml($consultation['diagnosis']) !!}
            </div>
        @endif
    @endif

    @if (!empty($consultation['observations']))
        <div class="heading">Informe y evolución médica</div>
        <div class="body-text rich-content" style="margin-bottom: 16px;">{!! \App\Support\RichTextSanitizer::toHtml($consultation['observations']) !!}</div>
    @endif

    @if (!empty($prescription['items']))
        <div class="heading" style="margin-top: 20px;">Tratamiento indicado</div>
        <div style="background: var(--surface); border: 0.75px solid #e2e8f0; border-radius: 4px; padding: 12px 14px; margin-bottom: 12px; break-inside: avoid;">
            @foreach ($prescription['items'] as $index => $item)
                <p style="margin: {{ $index === 0 ? '0' : '8px' }} 0 0 0; font-size: 10.5px; line-height: 1.55; color: var(--ink); break-inside: avoid;">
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
