<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\View;
use Illuminate\Support\Str;
use RuntimeException;

class GotenbergPdfService
{
    private readonly string $baseUrl;

    private readonly int $timeout;

    public function __construct(?string $baseUrl = null, ?int $timeout = null)
    {
        $this->baseUrl = rtrim($baseUrl ?? (string) config('services.gotenberg.url', 'http://gotenberg:3000'), '/');
        $this->timeout = $timeout ?? (int) config('services.gotenberg.timeout', 30);
    }

    /**
     * @param  array<string, mixed>  $data
     * @param  array<string, string|int|float|bool>  $options
     */
    public function renderView(string $view, array $data = [], array $options = []): string
    {
        $html = View::make($view, $data)->render();

        return $this->renderHtml($html, $options);
    }

    /**
     * Sends HTML to Gotenberg Chromium HTML-to-PDF endpoint and returns raw PDF bytes.
     * Falls back to a local headless Chromium binary when Gotenberg is unreachable in local dev.
     *
     * @param  array<string, string|int|float|bool>  $options
     */
    public function renderHtml(string $html, array $options = []): string
    {
        $endpoint = "{$this->baseUrl}/forms/chromium/convert/html";

        $defaults = [
            'paperWidth' => '8.5',
            'paperHeight' => '11',
            'marginTop' => '0.45',
            'marginBottom' => '0.45',
            'marginLeft' => '0.5',
            'marginRight' => '0.5',
            'printBackground' => 'true',
            'preferCssPageSize' => 'true',
        ];

        $formFields = array_map(
            fn ($value) => is_bool($value) ? ($value ? 'true' : 'false') : (string) $value,
            array_merge($defaults, $options),
        );

        try {
            $response = Http::timeout($this->timeout)
                ->attach('files', $html, 'index.html', ['Content-Type' => 'text/html; charset=UTF-8'])
                ->post($endpoint, $formFields);
        } catch (ConnectionException $exception) {
            $localPdf = $this->renderWithLocalChromium($html);
            if ($localPdf !== null) {
                return $localPdf;
            }

            throw new RuntimeException(
                'No se pudo conectar al servicio de generación de PDF ni se encontró un navegador Chromium local.',
                previous: $exception,
            );
        }

        if ($response->failed()) {
            throw new RuntimeException(
                "Error al generar el PDF con Gotenberg (HTTP {$response->status()}): {$response->body()}",
            );
        }

        return $response->body();
    }

    private function renderWithLocalChromium(string $html): ?string
    {
        $binary = $this->findChromiumBinary();
        if ($binary === null) {
            return null;
        }

        $tmpDir = storage_path('app/private/tmp-pdf');
        if (! is_dir($tmpDir)) {
            @mkdir($tmpDir, 0775, true);
        }

        $tmpId = Str::uuid()->toString();
        $htmlPath = "{$tmpDir}/consultahq-pdf-{$tmpId}.html";
        $pdfPath = "{$tmpDir}/consultahq-pdf-{$tmpId}.pdf";

        file_put_contents($htmlPath, $html);

        try {
            $result = Process::timeout($this->timeout)->run([
                $binary,
                '--headless=new',
                '--disable-gpu',
                '--no-sandbox',
                '--disable-dev-shm-usage',
                '--no-pdf-header-footer',
                "--print-to-pdf={$pdfPath}",
                "file://{$htmlPath}",
            ]);

            if (! $result->successful() || ! file_exists($pdfPath)) {
                return null;
            }

            $bytes = file_get_contents($pdfPath);

            return is_string($bytes) && $bytes !== '' ? $bytes : null;
        } finally {
            @unlink($htmlPath);
            @unlink($pdfPath);
        }
    }

    private function findChromiumBinary(): ?string
    {
        foreach (['/usr/bin/chromium-browser', '/usr/bin/chromium', '/usr/bin/google-chrome', '/snap/bin/chromium'] as $path) {
            if (is_file($path) && is_executable($path)) {
                return $path;
            }
        }

        return null;
    }
}
