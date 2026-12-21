@extends('pdf.layout')

{{-- Privacy discipline: work/academic certificates intentionally omit private allergy notes. --}}

@section('content')
    <div style="margin-top: 12px; font-family: var(--font-serif); font-size: 12.5px; line-height: 1.9; text-align: justify; color: var(--ink);">
        <p style="margin: 0 0 18px 0;">A quien pueda interesar:</p>

        <p style="margin: 0 0 16px 0;">
            El suscrito, <strong>{{ $doctor['name'] }}</strong>@if (!empty($doctor['specialty'])), especialista en <strong>{{ $doctor['specialty'] }}</strong>@endif @if (!empty($doctor['license_number'])), con exequátur/licencia médica N.º <strong>{{ $doctor['license_number'] }}</strong>@endif, certifica que el/la paciente <strong>{{ $patient['full_name'] }}</strong>@if (!empty($patient['document_id'])), cédula/ID N.º <strong>{{ $patient['document_id'] }}</strong>@endif, fue evaluado(a) médicamente en este consultorio el día <strong>{{ $issuedAt }}</strong>.
        </p>

        @if (!empty($consultation['diagnosis']))
            <div style="margin: 0 0 16px 0;">
                <strong>Impresión diagnóstica:</strong>
                <div class="rich-text" style="display: block; margin-top: 4px;">
                    {!! \App\Support\RichTextSanitizer::toHtml($consultation['diagnosis']) !!}
                </div>
            </div>
        @endif

        <div style="margin: 26px 0; padding: 18px 20px; background: var(--surface); text-align: center; font-family: var(--font-sans);">
            <div class="label" style="margin-bottom: 6px;">Indicación de reposo médico</div>
            <div style="font-family: var(--font-serif); font-size: 22px; font-weight: 700; color: var(--accent); font-variant-numeric: tabular-nums;">
                {{ $extra['rest_days'] }} {{ $extra['rest_days'] === 1 ? 'día' : 'días' }} de reposo
            </div>
            <div style="font-size: 11px; color: var(--ink-soft); margin-top: 4px; font-variant-numeric: tabular-nums;">
                Del {{ $extra['start_date'] }} al {{ $extra['end_date'] }} inclusive
            </div>
        </div>

        @if (!empty($extra['certificate_notes']) || !empty($consultation['observations']))
            <div class="heading" style="font-family: var(--font-sans);">Observaciones</div>
            <div class="body-muted rich-text" style="font-family: var(--font-sans); margin-bottom: 18px;">
                {!! \App\Support\RichTextSanitizer::toHtml($extra['certificate_notes'] ?: $consultation['observations']) !!}
            </div>
        @endif

        <p style="margin: 20px 0 0 0;">
            Se expide la presente certificación a solicitud de la parte interesada para los fines laborales, académicos o administrativos correspondientes.
        </p>
    </div>
@endsection
