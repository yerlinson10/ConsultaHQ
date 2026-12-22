<?php

namespace App\Http\Controllers;

use App\Http\Requests\SaveMedicalServiceRequest;
use App\Models\MedicalService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class MedicalServiceController extends Controller
{
    public function store(SaveMedicalServiceRequest $request): RedirectResponse
    {
        Gate::authorize('create', MedicalService::class);

        DB::transaction(function () use ($request): void {
            $service = MedicalService::query()->create([
                'doctor_id' => $request->user()->id,
                'name' => $request->string('name')->trim()->toString(),
                'code' => $request->filled('code') ? strtoupper($request->string('code')->trim()->toString()) : null,
                'description' => $request->filled('description') ? $request->string('description')->trim()->toString() : null,
                'default_price_cents' => (int) $request->input('default_price_cents'),
                'currency' => $request->string('currency')->toString(),
                'default_duration_minutes' => (int) $request->input('default_duration_minutes', 30),
                'is_active' => $request->boolean('is_active', true),
            ]);

            $this->syncCoverages($service, $request);
        });

        return back()->with('success', 'Tarifa agregada al tarifario de consultas.');
    }

    public function update(SaveMedicalServiceRequest $request, MedicalService $medicalService): RedirectResponse
    {
        Gate::authorize('update', $medicalService);

        DB::transaction(function () use ($request, $medicalService): void {
            $medicalService->update([
                'name' => $request->string('name')->trim()->toString(),
                'code' => $request->filled('code') ? strtoupper($request->string('code')->trim()->toString()) : null,
                'description' => $request->filled('description') ? $request->string('description')->trim()->toString() : null,
                'default_price_cents' => (int) $request->input('default_price_cents'),
                'currency' => $request->string('currency')->toString(),
                'default_duration_minutes' => (int) $request->input('default_duration_minutes', 30),
                'is_active' => $request->boolean('is_active', true),
            ]);

            $this->syncCoverages($medicalService, $request);
        });

        return back()->with('success', 'Tarifa actualizada correctamente.');
    }

    public function destroy(MedicalService $medicalService): RedirectResponse
    {
        Gate::authorize('delete', $medicalService);

        $medicalService->delete();

        return back()->with('success', 'Servicio eliminado del tarifario.');
    }

    private function syncCoverages(MedicalService $service, SaveMedicalServiceRequest $request): void
    {
        if (! $request->has('coverages')) {
            return;
        }

        $coverages = $request->input('coverages', []);
        $keepInsurerIds = [];

        foreach ($coverages as $row) {
            if (! is_array($row) || ! isset($row['insurer_id'])) {
                continue;
            }
            $insurerId = (int) $row['insurer_id'];
            $coverageCents = max(0, (int) ($row['coverage_cents'] ?? 0));
            $keepInsurerIds[] = $insurerId;

            $service->insurerCoverages()->updateOrCreate(
                ['insurer_id' => $insurerId],
                ['coverage_cents' => $coverageCents],
            );
        }

        if ($keepInsurerIds === []) {
            $service->insurerCoverages()->delete();
        } else {
            $service->insurerCoverages()->whereNotIn('insurer_id', $keepInsurerIds)->delete();
        }
    }
}
