<?php

namespace App\Http\Controllers;

use App\Http\Requests\SaveInsurerRequest;
use App\Models\Insurer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;

class InsurerController extends Controller
{
    public function store(SaveInsurerRequest $request): RedirectResponse
    {
        Gate::authorize('create', Insurer::class);

        Insurer::query()->create([
            'name' => $request->string('name')->trim()->toString(),
            'code' => $request->filled('code') ? strtoupper($request->string('code')->trim()->toString()) : null,
            'phone' => $request->filled('phone') ? $request->string('phone')->trim()->toString() : null,
            'email' => $request->filled('email') ? $request->string('email')->trim()->toString() : null,
            'notes' => $request->filled('notes') ? $request->string('notes')->trim()->toString() : null,
            'is_active' => $request->boolean('is_active', true),
        ]);

        return back()->with('success', 'Aseguradora registrada correctamente.');
    }

    public function quickStore(SaveInsurerRequest $request): JsonResponse
    {
        Gate::authorize('create', Insurer::class);

        $name = $request->string('name')->trim()->toString();

        $existing = Insurer::query()
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])
            ->first();

        if ($existing) {
            if (! $existing->is_active) {
                Gate::authorize('update', $existing);
                $existing->update(['is_active' => true]);
            }

            return response()->json([
                'id' => $existing->id,
                'name' => $existing->name,
                'code' => $existing->code,
                'phone' => $existing->phone,
                'email' => $existing->email,
                'notes' => $existing->notes,
                'is_active' => $existing->is_active,
            ], 200);
        }

        $insurer = Insurer::query()->create([
            'name' => $name,
            'code' => $request->filled('code') ? strtoupper($request->string('code')->trim()->toString()) : null,
            'phone' => $request->filled('phone') ? $request->string('phone')->trim()->toString() : null,
            'email' => $request->filled('email') ? $request->string('email')->trim()->toString() : null,
            'notes' => $request->filled('notes') ? $request->string('notes')->trim()->toString() : null,
            'is_active' => true,
        ]);

        return response()->json([
            'id' => $insurer->id,
            'name' => $insurer->name,
            'code' => $insurer->code,
            'phone' => $insurer->phone,
            'email' => $insurer->email,
            'notes' => $insurer->notes,
            'is_active' => $insurer->is_active,
        ], 201);
    }

    public function update(SaveInsurerRequest $request, Insurer $insurer): RedirectResponse
    {
        Gate::authorize('update', $insurer);

        $insurer->update([
            'name' => $request->string('name')->trim()->toString(),
            'code' => $request->filled('code') ? strtoupper($request->string('code')->trim()->toString()) : null,
            'phone' => $request->filled('phone') ? $request->string('phone')->trim()->toString() : null,
            'email' => $request->filled('email') ? $request->string('email')->trim()->toString() : null,
            'notes' => $request->filled('notes') ? $request->string('notes')->trim()->toString() : null,
            'is_active' => $request->boolean('is_active', true),
        ]);

        return back()->with('success', 'Aseguradora actualizada correctamente.');
    }

    public function destroy(Insurer $insurer): RedirectResponse
    {
        Gate::authorize('delete', $insurer);

        $insurer->delete();

        return back()->with('success', 'Aseguradora eliminada.');
    }
}
