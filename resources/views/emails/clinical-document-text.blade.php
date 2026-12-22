{{ $clinicName }} — {{ $documentLabel }}

Estimado/a {{ $patientName }},

Adjunto encontrará su documento médico: {{ $documentLabel }}, emitido por {{ $doctorName }}.
@if (!empty($customMessage))

Nota del médico:
{{ $customMessage }}
@endif

@if (!empty($clinicAddress) || !empty($clinicPhone))
{{ collect([$clinicAddress, !empty($clinicPhone) ? "Tel. {$clinicPhone}" : null])->filter()->implode(' · ') }}
@endif

Este correo contiene información médica confidencial. Si lo recibió por error, por favor elimínelo.
