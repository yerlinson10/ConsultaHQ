<?php

use App\Http\Middleware\EnsureUserIsActive;
use App\Http\Middleware\EnsureUserIsDoctor;
use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

$app = Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->web(append: [
            HandleInertiaRequests::class,
        ]);

        $middleware->alias([
            'active' => EnsureUserIsActive::class,
            'role.doctor' => EnsureUserIsDoctor::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        $exceptions->respond(function (Response $response, Throwable $exception, Request $request) {
            if (
                ! $request->expectsJson()
                && ! app()->environment(['local', 'testing'])
                && in_array($response->getStatusCode(), [500, 503, 404, 403], true)
            ) {
                return Inertia::render('Error', ['status' => $response->getStatusCode()])
                    ->toResponse($request)
                    ->setStatusCode($response->getStatusCode());
            }

            if (! $request->expectsJson() && $response->getStatusCode() === 419) {
                return Inertia::render('Error', ['status' => 419])
                    ->toResponse($request)
                    ->setStatusCode(419);
            }

            return $response;
        });
    })->create();

$appDataDir = $_ENV['APP_DATA_DIR'] ?? $_SERVER['APP_DATA_DIR'] ?? getenv('APP_DATA_DIR');
if (is_string($appDataDir) && trim($appDataDir) !== '') {
    $baseDataDir = rtrim(trim($appDataDir), '/\\');
    $storagePath = $baseDataDir.DIRECTORY_SEPARATOR.'storage';

    $requiredDirs = [
        $baseDataDir.DIRECTORY_SEPARATOR.'data',
        $baseDataDir.DIRECTORY_SEPARATOR.'backups',
        $storagePath.DIRECTORY_SEPARATOR.'app'.DIRECTORY_SEPARATOR.'private',
        $storagePath.DIRECTORY_SEPARATOR.'app'.DIRECTORY_SEPARATOR.'public',
        $storagePath.DIRECTORY_SEPARATOR.'framework'.DIRECTORY_SEPARATOR.'cache'.DIRECTORY_SEPARATOR.'data',
        $storagePath.DIRECTORY_SEPARATOR.'framework'.DIRECTORY_SEPARATOR.'cache'.DIRECTORY_SEPARATOR.'locks',
        $storagePath.DIRECTORY_SEPARATOR.'framework'.DIRECTORY_SEPARATOR.'sessions',
        $storagePath.DIRECTORY_SEPARATOR.'framework'.DIRECTORY_SEPARATOR.'views',
        $storagePath.DIRECTORY_SEPARATOR.'logs',
    ];

    foreach ($requiredDirs as $directory) {
        if (! is_dir($directory)) {
            @mkdir($directory, 0755, true);
        }
    }

    $app->useStoragePath($storagePath);
}

return $app;
