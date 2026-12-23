<?php

namespace App\Contracts;

interface PdfRendererInterface
{
    /**
     * Render a Blade view to raw PDF bytes.
     *
     * @param  array<string, mixed>  $data
     * @param  array<string, string|int|float|bool>  $options
     */
    public function renderView(string $view, array $data = [], array $options = []): string;

    /**
     * Render an HTML string to raw PDF bytes.
     *
     * @param  array<string, string|int|float|bool>  $options
     */
    public function renderHtml(string $html, array $options = []): string;
}
