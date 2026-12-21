<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\View;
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

        $response = Http::timeout($this->timeout)
            ->attach('files', $html, 'index.html', ['Content-Type' => 'text/html; charset=UTF-8'])
            ->post($endpoint, $formFields);

        if ($response->failed()) {
            throw new RuntimeException(
                "Error al generar el PDF con Gotenberg (HTTP {$response->status()}): {$response->body()}",
            );
        }

        return $response->body();
    }
}
