<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Services\LocalBackupService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class BackupController extends Controller
{
    public function index(LocalBackupService $service): Response
    {
        return Inertia::render('Settings/Backups', [
            'backup' => $service->getStatus(),
        ]);
    }

    public function store(Request $request, LocalBackupService $service): JsonResponse|RedirectResponse
    {
        try {
            $result = $service->createBackup();
        } catch (RuntimeException $exception) {
            if ($request->expectsJson()) {
                return response()->json(['message' => $exception->getMessage()], 500);
            }

            return back()->with('error', $exception->getMessage());
        }

        $downloadUrl = route('settings.backups.download', ['filename' => $result['filename']]);

        if ($request->expectsJson()) {
            return response()->json([
                'message' => 'Respaldo creado correctamente.',
                'filename' => $result['filename'],
                'download_url' => $downloadUrl,
                'backup' => $service->getStatus(),
            ], 201);
        }

        return back()
            ->with('success', "Respaldo creado: {$result['filename']}.")
            ->with('download_url', $downloadUrl);
    }

    public function updateSettings(Request $request, LocalBackupService $service): RedirectResponse
    {
        $validated = $request->validate([
            'backup_dir' => ['nullable', 'string', 'max:500'],
        ]);

        try {
            $resolved = $service->setBackupDirectory($validated['backup_dir'] ?? null);
        } catch (RuntimeException $exception) {
            return back()->withErrors([
                'backup_dir' => $exception->getMessage(),
            ]);
        }

        return back()->with('success', "Carpeta de respaldos actualizada: {$resolved}");
    }

    public function download(string $filename, LocalBackupService $service): BinaryFileResponse
    {
        $path = $service->resolveBackupPath($filename);
        abort_if($path === null, 404);

        return response()->download($path, basename($path), [
            'Content-Type' => 'application/zip',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
