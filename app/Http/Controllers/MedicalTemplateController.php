<?php

namespace App\Http\Controllers;

use App\Enums\MedicalTemplateType;
use App\Http\Requests\StoreMedicalTemplateRequest;
use App\Models\MedicalTemplate;
use App\Support\RichTextSanitizer;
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
            'content' => $this->sanitizeContent(
                $request->string('type')->toString(),
                $request->input('content', []),
            ),
        ]);

        return back()->with('success', 'Plantilla médica creada.');
    }

    public function update(StoreMedicalTemplateRequest $request, MedicalTemplate $medicalTemplate): RedirectResponse
    {
        Gate::authorize('update', $medicalTemplate);

        $medicalTemplate->update([
            'type' => $request->string('type')->toString(),
            'name' => $request->string('name')->trim()->toString(),
            'content' => $this->sanitizeContent(
                $request->string('type')->toString(),
                $request->input('content', []),
            ),
        ]);

        return back()->with('success', 'Plantilla médica actualizada.');
    }

    public function duplicate(Request $request, MedicalTemplate $medicalTemplate): RedirectResponse
    {
        Gate::authorize('view', $medicalTemplate);
        Gate::authorize('create', MedicalTemplate::class);

        MedicalTemplate::query()->create([
            'doctor_id' => $request->user()->id,
            'type' => $medicalTemplate->type->value,
            'name' => $medicalTemplate->name.' (copia)',
            'content' => $medicalTemplate->content ?? [],
        ]);

        return back()->with('success', 'Plantilla duplicada correctamente.');
    }

    public function destroy(MedicalTemplate $medicalTemplate): RedirectResponse
    {
        Gate::authorize('delete', $medicalTemplate);

        $medicalTemplate->delete();

        return back()->with('success', 'Plantilla eliminada.');
    }

    /**
     * @param  array<string, mixed>  $content
     * @return array<string, mixed>
     */
    private function sanitizeContent(string $type, array $content): array
    {
        if ($type === MedicalTemplateType::PrescriptionCombo->value) {
            $rawItems = is_array($content['items'] ?? null) ? $content['items'] : [];
            $items = [];
            foreach ($rawItems as $item) {
                if (! is_array($item)) {
                    continue;
                }
                $med = trim((string) ($item['medication'] ?? ''));
                if ($med === '') {
                    continue;
                }
                $items[] = [
                    'medication' => mb_substr($med, 0, 200),
                    'dosage' => mb_substr(trim((string) ($item['dosage'] ?? '')), 0, 120),
                    'frequency' => mb_substr(trim((string) ($item['frequency'] ?? '')), 0, 120),
                    'duration' => mb_substr(trim((string) ($item['duration'] ?? '')), 0, 120),
                    'instructions' => mb_substr(trim((string) ($item['instructions'] ?? '')), 0, 500),
                ];
            }

            return [
                'notes' => trim((string) ($content['notes'] ?? '')),
                'items' => $items,
            ];
        }

        if ($type === MedicalTemplateType::LabOrder->value) {
            return [
                'body' => RichTextSanitizer::sanitize(is_string($content['body'] ?? null) ? $content['body'] : null) ?? '',
            ];
        }

        return [
            'chief_complaint' => trim((string) ($content['chief_complaint'] ?? '')),
            'symptoms' => trim((string) ($content['symptoms'] ?? '')),
            'diagnosis' => RichTextSanitizer::sanitize(is_string($content['diagnosis'] ?? null) ? $content['diagnosis'] : null) ?? '',
            'observations' => RichTextSanitizer::sanitize(is_string($content['observations'] ?? null) ? $content['observations'] : null) ?? '',
        ];
    }
}
