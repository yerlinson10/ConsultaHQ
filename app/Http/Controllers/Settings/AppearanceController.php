<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AppearanceController extends Controller
{
    public function edit(Request $request): Response
    {
        return Inertia::render('Settings/Appearance', [
            'appearance' => $request->user()->appearance ?? 'system',
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'appearance' => ['required', 'string', Rule::in(['light', 'dark', 'system'])],
        ]);

        $appearance = $validated['appearance'];

        $request->user()->update([
            'appearance' => $appearance,
        ]);

        Cookie::queue(cookie('appearance', $appearance, 60 * 24 * 365, '/', null, null, false));

        return back()->with('success', 'Apariencia actualizada correctamente.');
    }
}
