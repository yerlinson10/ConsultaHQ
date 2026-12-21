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
        <div class="heading">Impresión diagnóstica</div>
        <div class="body-text rich-text" style="margin-bottom: 24px;">{!! \App\Support\RichTextSanitizer::toHtml($consultation['diagnosis']) !!}</div>
    @endif

    @php
        $selected = array_map('mb_strtolower', $extra['selected_studies'] ?? []);
    @endphp

    <table style="width: 100%; border-collapse: collapse;">
        <tr>
            @foreach ($extra['study_groups'] as $groupName => $tests)
                <td style="width: 50%; vertical-align: top; padding: 0 {{ $loop->first ? '24px' : '0' }} 0 0;">
                    <div class="heading" style="margin-top: 0; margin-bottom: 12px;">{{ $groupName }}</div>
                    @foreach ($tests as $test)
                        @php
                            $isChecked = in_array(mb_strtolower($test), $selected, true);
                        @endphp
                        <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 9px; font-size: 11px;">
                            <span style="display: inline-block; width: 12px; height: 12px; line-height: 10px; text-align: center; border: 1px solid {{ $isChecked ? 'var(--accent)' : '#9ca3af' }}; background: {{ $isChecked ? 'var(--accent)' : '#ffffff' }}; color: #ffffff; font-size: 8.5px; font-weight: 700; flex-shrink: 0;">
                                {!! $isChecked ? '&#10003;' : '&nbsp;' !!}
                            </span>
                            <span style="color: {{ $isChecked ? 'var(--ink)' : 'var(--ink-soft)' }}; font-weight: {{ $isChecked ? '600' : '400' }};">
                                {{ $test }}
                            </span>
                        </div>
                    @endforeach
                </td>
            @endforeach
        </tr>
    </table>

    @if (!empty($extra['other_studies']))
        <div class="heading" style="margin-top: 28px;">Otros estudios solicitados</div>
        <p class="body-text">{{ $extra['other_studies'] }}</p>
    @endif

    @if (!empty($extra['instructions']))
        <div class="heading" style="margin-top: 24px;">Indicaciones de preparación</div>
        <p class="body-muted">{{ $extra['instructions'] }}</p>
    @endif
@endsection
