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
        <div class="heading heading-first">Impresión diagnóstica</div>
        <div class="body-text rich-text" style="margin-bottom: 18px;">{!! \App\Support\RichTextSanitizer::toHtml($consultation['diagnosis']) !!}</div>
    @endif

    @php
        $selected = array_map('mb_strtolower', $extra['selected_studies'] ?? []);
        $groupEntries = array_chunk($extra['study_groups'] ?? [], 2, true);
    @endphp

    @foreach ($groupEntries as $pair)
        <table style="width: 100%; margin-bottom: 14px; page-break-inside: avoid;">
            <tr>
                @foreach ($pair as $groupName => $tests)
                    <td style="width: 50%; vertical-align: top; padding-right: 16px;">
                        <div class="heading heading-first" style="margin-bottom: 8px;">{{ $groupName }}</div>
                        <table style="width: 100%;">
                            @foreach ($tests as $test)
                                @php
                                    $isChecked = in_array(mb_strtolower($test), $selected, true);
                                @endphp
                                <tr>
                                    <td style="width: 18px; vertical-align: top; padding-bottom: 7px;">
                                        <span style="display: inline-block; width: 11px; height: 11px; line-height: 11px; text-align: center; border: 1px solid {{ $isChecked ? '#0f766e' : '#94a3b8' }}; background: {{ $isChecked ? '#0f766e' : '#ffffff' }}; color: #ffffff; font-size: 8px; font-weight: 700;">
                                            {{ $isChecked ? 'X' : ' ' }}
                                        </span>
                                    </td>
                                    <td style="vertical-align: top; padding-bottom: 7px; font-size: 10px; color: {{ $isChecked ? '#0f172a' : '#334155' }}; font-weight: {{ $isChecked ? '700' : '400' }};">
                                        {{ $test }}
                                    </td>
                                </tr>
                            @endforeach
                        </table>
                    </td>
                @endforeach
                @if (count($pair) === 1)
                    <td style="width: 50%;"></td>
                @endif
            </tr>
        </table>
    @endforeach

    @if (!empty($extra['other_studies']))
        <div class="heading" style="margin-top: 18px;">Otros estudios solicitados</div>
        <p class="body-text">{{ $extra['other_studies'] }}</p>
    @endif

    @if (!empty($extra['instructions']))
        <div class="heading" style="margin-top: 16px;">Indicaciones de preparación</div>
        <p class="body-muted">{{ $extra['instructions'] }}</p>
    @endif
@endsection
