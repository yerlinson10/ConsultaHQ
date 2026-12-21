@extends('pdf.layout')

@section('content')
    @if (!empty($consultation['diagnosis']))
        <div class="section-title">Impresión diagnóstica</div>
        <p style="margin: 0 0 10px 0;">{{ $consultation['diagnosis'] }}</p>
    @endif

    <div class="section-title">Exámenes y estudios solicitados</div>

    @php
        $selected = array_map('mb_strtolower', $extra['selected_studies'] ?? []);
    @endphp

    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 8px;">
        @foreach ($extra['study_groups'] as $groupName => $tests)
            <div style="border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 12px; page-break-inside: avoid;">
                <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; color: #0f766e; margin-bottom: 6px;">
                    {{ $groupName }}
                </div>
                @foreach ($tests as $test)
                    @php
                        $isChecked = in_array(mb_strtolower($test), $selected, true);
                    @endphp
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 4px; font-size: 11px;">
                        <span style="display: inline-block; width: 13px; height: 13px; line-height: 11px; text-align: center; border: 1.5px solid {{ $isChecked ? '#0f766e' : '#64748b' }}; background: {{ $isChecked ? '#0f766e' : '#ffffff' }}; color: #ffffff; font-size: 9px; font-weight: 700; border-radius: 2px;">
                            {!! $isChecked ? '&#10003;' : '&nbsp;' !!}
                        </span>
                        <span style="{{ $isChecked ? 'font-weight: 600;' : '' }}">{{ $test }}</span>
                    </div>
                @endforeach
            </div>
        @endforeach
    </div>

    <div class="section-title" style="margin-top: 16px;">Otros estudios / Pruebas adicionales</div>
    <div style="border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 12px; min-height: 54px; white-space: pre-wrap;">{{ !empty($extra['other_studies']) ? $extra['other_studies'] : '_______________________________________________________________' }}</div>

    @if (!empty($extra['instructions']))
        <div class="notes-box">
            <strong>Indicaciones de preparación:</strong><br>
            {{ $extra['instructions'] }}
        </div>
    @endif
@endsection
