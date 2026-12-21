@extends('pdf.layout')

@section('content')
    @if (!empty($consultation['diagnosis']))
        <div class="section-title">Diagnóstico</div>
        <p style="margin: 0 0 10px 0;">{{ $consultation['diagnosis'] }}</p>
    @endif

    <div class="section-title">Rp / Prescripción médica</div>

    @if (empty($prescription['items']))
        <p style="color: #64748b; font-style: italic;">No se registraron medicamentos en esta consulta.</p>
    @else
        <table>
            <thead>
                <tr>
                    <th style="width: 30%;">Medicamento</th>
                    <th style="width: 16%;">Dosis</th>
                    <th style="width: 18%;">Frecuencia</th>
                    <th style="width: 14%;">Duración</th>
                    <th style="width: 22%;">Indicaciones</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($prescription['items'] as $item)
                    <tr>
                        <td><strong>{{ $item['medication'] }}</strong></td>
                        <td>{{ $item['dosage'] ?: '—' }}</td>
                        <td>{{ $item['frequency'] ?: '—' }}</td>
                        <td>{{ $item['duration'] ?: '—' }}</td>
                        <td>{{ $item['instructions'] ?: '—' }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

    @if (!empty($prescription['notes']))
        <div class="notes-box">
            <strong>Indicaciones generales:</strong><br>
            {{ $prescription['notes'] }}
        </div>
    @endif
@endsection
