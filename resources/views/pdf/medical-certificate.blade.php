@extends('pdf.layout')

@section('content')
    <div class="section-title">Constancia y licencia médica</div>

    <div style="margin-top: 14px; font-size: 12.5px; line-height: 1.8; text-align: justify;">
        <p>
            Quien suscribe, <strong>{{ $doctor['name'] }}</strong>
            @if (!empty($doctor['specialty']))
                , especialista en <strong>{{ $doctor['specialty'] }}</strong>
            @endif
            @if (!empty($doctor['license_number']))
                , con exequátur/licencia médica N.º <strong>{{ $doctor['license_number'] }}</strong>
            @endif
            , hace constar que el/la paciente <strong>{{ $patient['full_name'] }}</strong>
            @if (!empty($patient['document_id']))
                , portador(a) de cédula/ID <strong>{{ $patient['document_id'] }}</strong>
            @endif
            , fue evaluado(a) médicamente en este consultorio el día <strong>{{ $issuedAt }}</strong>.
        </p>

        @if (!empty($consultation['diagnosis']))
            <p>
                <strong>Impresión diagnóstica:</strong> {{ $consultation['diagnosis'] }}.
            </p>
        @endif

        <div style="margin: 18px 0; padding: 14px 18px; border: 1.5px solid #0f766e; background: #f0fdfa; border-radius: 6px; text-align: center;">
            <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #0f766e;">
                Indicación de reposo médico
            </div>
            <div style="font-size: 20px; font-weight: 700; color: #0f172a; margin-top: 4px;">
                {{ $extra['rest_days'] }} {{ $extra['rest_days'] === 1 ? 'día' : 'días' }} de reposo
            </div>
            <div style="font-size: 11px; color: #334155; margin-top: 2px;">
                Desde el <strong>{{ $extra['start_date'] }}</strong> hasta el <strong>{{ $extra['end_date'] }}</strong> (inclusive)
            </div>
        </div>

        @if (!empty($extra['certificate_notes']) || !empty($consultation['observations']))
            <div class="notes-box" style="text-align: left;">
                <strong>Observaciones:</strong><br>
                {{ $extra['certificate_notes'] ?: $consultation['observations'] }}
            </div>
        @endif

        <p style="margin-top: 20px;">
            Se expide la presente certificación a solicitud de la parte interesada para los fines laborales, académicos o administrativos que estime convenientes.
        </p>
    </div>
@endsection
