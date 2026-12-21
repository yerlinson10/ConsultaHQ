@extends('pdf.layout')

@section('allergy_strip')
    @if (!empty($patient['allergies']))
        <div class="allergy-note">
            <strong>Alergias:</strong> {{ implode(', ', $patient['allergies']) }}
        </div>
    @endif
@endsection

@section('validity_note')Válido por 30 días desde su emisión (vence: {{ $validUntil }})@endsection

@section('content')
    @if (!empty($consultation['diagnosis']))
        <div class="heading">Diagnóstico</div>
        <p class="body-text" style="margin-bottom: 24px;">{{ $consultation['diagnosis'] }}</p>
    @endif

    <div style="display: flex; align-items: baseline; gap: 10px; margin-bottom: 16px;">
        <span style="font-family: var(--font-serif); font-size: 28px; font-weight: 700; color: var(--accent); line-height: 1;">&#8478;</span>
        <span class="heading" style="margin: 0; color: var(--ink-muted);">Prescripción médica</span>
    </div>

    @if (empty($prescription['items']))
        <p class="body-muted">Sin medicamentos registrados en esta consulta.</p>
    @else
        <div style="padding-left: 4px;">
            @foreach ($prescription['items'] as $index => $item)
                <div style="margin-bottom: 18px; page-break-inside: avoid;">
                    <div style="display: flex; justify-content: space-between; align-items: baseline; gap: 16px;">
                        <p style="margin: 0; font-size: 13px; font-weight: 700; color: var(--ink);">
                            {{ $index + 1 }}. {{ $item['medication'] }}
                        </p>
                        @if (!empty($item['duration']))
                            <span style="font-size: 11px; font-weight: 600; color: var(--accent); font-variant-numeric: tabular-nums; white-space: nowrap;">
                                {{ $item['duration'] }}
                            </span>
                        @endif
                    </div>

                    <p style="margin: 3px 0 0 18px; font-size: 11px; color: var(--ink-soft);">
                        @php
                            $scheduleParts = array_filter([
                                $item['dosage'] ?? null,
                                $item['frequency'] ?? null,
                            ]);
                        @endphp
                        {{ $scheduleParts ? implode(' · ', $scheduleParts) : 'Según indicación médica' }}
                    </p>

                    @if (!empty($item['instructions']))
                        <p style="margin: 2px 0 0 18px; font-size: 10.5px; color: var(--ink-muted);">
                            {{ $item['instructions'] }}
                        </p>
                    @endif
                </div>
            @endforeach
        </div>
    @endif

    @if (!empty($prescription['notes']))
        <div class="heading" style="margin-top: 28px;">Indicaciones generales</div>
        <p class="body-muted">{{ $prescription['notes'] }}</p>
    @endif
@endsection
