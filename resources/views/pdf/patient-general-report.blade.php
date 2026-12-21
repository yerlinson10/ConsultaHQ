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
        <div class="body-muted rich-content" style="margin-bottom: 20px;">{!! \App\Support\RichText::clean($patient['background_notes']) !!}</div>
    @endif

    <div class="heading">Historia e informe médico general</div>
    @if (!empty($generalReport))
        <div class="body-text rich-content">{!! \App\Support\RichText::clean($generalReport) !!}</div>
    @else
        <p class="body-muted">No hay notas registradas en el informe médico general de este paciente.</p>
    @endif
@endsection
