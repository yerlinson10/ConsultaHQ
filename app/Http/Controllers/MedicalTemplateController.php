<?php

namespace App\Http\Controllers;

use App\Enums\MedicalTemplateType;
use App\Http\Requests\StoreMedicalTemplateRequest;
use App\Models\MedicalTemplate;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class MedicalTemplateController extends Controller
{
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', MedicalTemplate::class);

        $templates = MedicalTemplate::query()
            ->where('doctor_id', $request->user()->id)
            ->orderBy('type')
            ->orderBy('name')
            ->get()
            ->map(fn (MedicalTemplate $template) => [
                'id' => $template->id,
                'type' => $template->type->value,
                'type_label' => $template->type->label(),
                'name' => $template->name,
                'content' => $template->content ?? [],
                'updated_at' => $template->updated_at?->toIso8601String(),
            ]);

        return Inertia::render('Templates/Index', [
            'templates' => $templates,
            'templateTypes' => MedicalTemplateType::options(),
        ]);
    }

    public function store(StoreMedicalTemplateRequest $request): RedirectResponse
    {
        Gate::authorize('create', MedicalTemplate::class);

        MedicalTemplate::query()->create([
            'doctor_id' => $request->user()->id,
            'type' => $request->string('type')->toString(),
            'name' => $request->string('name')->trim()->toString(),
            'content' => $request->input('content', []),
        ]);

        return back()->with('success', 'Plantilla médica creada.');
    }

    public function update(StoreMedicalTemplateRequest $request, MedicalTemplate $medicalTemplate): RedirectResponse
    {
        Gate::authorize('update', $medicalTemplate);

        $medicalTemplate->update([
            'type' => $request->string('type')->toString(),
            'name' => $request->string('name')->trim()->toString(),
            'content' => $request->input('content', []),
        ]);

        return back()->with('success', 'Plantilla médica actualizada.');
    }

    public function destroy(MedicalTemplate $medicalTemplate): RedirectResponse
    {
        Gate::authorize('delete', $medicalTemplate);

        $medicalTemplate->delete();

        return back()->with('success', 'Plantilla eliminada.');
    }
}
