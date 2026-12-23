@extends('pdf.layout')

{{-- Privacy discipline: work/academic certificates intentionally omit private allergy notes. --}}

@section('content')
    <div style="margin-top: 10px; font-family: 'DejaVu Serif', Georgia, serif; font-size: 12px; line-height: 1.85; text-align: justify; color: #0f172a;">
        <p style="margin: 0 0 16px 0;">A quien pueda interesar:</p>

        <p style="margin: 0 0 14px 0;">
            El suscrito, <strong>{{ $doctor['name'] }}</strong>@if (!empty($doctor['specialty'])), especialista en <strong>{{ $doctor['specialty'] }}</strong>@endif @if (!empty($doctor['license_number'])), con exequátur/licencia médica N.º <strong>{{ $doctor['license_number'] }}</strong>@endif, certifica que el/la paciente <strong>{{ $patient['full_name'] }}</strong>@if (!empty($patient['document_id'])), cédula/ID N.º <strong>{{ $patient['document_id'] }}</strong>@endif, fue evaluado(a) médicamente en este consultorio el día <strong>{{ $issuedAt }}</strong>.
        </p>

        @if (!empty($consultation['diagnosis']))
            <div style="margin: 0 0 14px 0;">
                <strong>Impresión diagnóstica:</strong>
                <div class="rich-text" style="display: block; margin-top: 4px;">
                    {!! \App\Support\RichTextSanitizer::toHtml($consultation['diagnosis']) !!}
                </div>
            </div>
        @endif

        <div style="margin: 22px 0; padding: 16px 18px; background: #f8fafc; border: 0.75px solid #e2e8f0; text-align: center; font-family: 'DejaVu Sans', Helvetica, Arial, sans-serif; page-break-inside: avoid;">
            <div class="label" style="margin-bottom: 5px;">Indicación de reposo médico</div>
            <div style="font-family: 'DejaVu Serif', Georgia, serif; font-size: 20px; font-weight: 700; color: #0f766e;">
                {{ $extra['rest_days'] }} {{ $extra['rest_days'] === 1 ? 'día' : 'días' }} de reposo
            </div>
            <div style="font-size: 10.5px; color: #334155; margin-top: 4px;">
                Del {{ $extra['start_date'] }} al {{ $extra['end_date'] }} inclusive
            </div>
        </div>

        @if (!empty($extra['certificate_notes']) || !empty($consultation['observations']))
            <div class="heading" style="font-family: 'DejaVu Sans', Helvetica, Arial, sans-serif;">Observaciones</div>
            <div class="body-muted rich-text" style="font-family: 'DejaVu Sans', Helvetica, Arial, sans-serif; margin-bottom: 16px;">
                {!! \App\Support\RichTextSanitizer::toHtml($extra['certificate_notes'] ?: $consultation['observations']) !!}
            </div>
        @endif

        <p style="margin: 18px 0 0 0;">
            Se expide la presente certificación a solicitud de la parte interesada para los fines laborales, académicos o administrativos correspondientes.
        </p>
    </div>
@endsection
