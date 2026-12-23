<?php

namespace App\Services;

use App\Contracts\PdfRendererInterface;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Facades\View;

class DompdfService implements PdfRendererInterface
{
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
     * Render HTML to raw PDF bytes using DomPDF (pure PHP, suitable for offline desktop).
     *
     * @param  array<string, string|int|float|bool>  $options
     */
    public function renderHtml(string $html, array $options = []): string
    {
        $paper = (string) ($options['paper'] ?? config('pdf.dompdf.paper', 'letter'));
        $orientation = (string) ($options['orientation'] ?? config('pdf.dompdf.orientation', 'portrait'));

        $dompdfOptions = [
            'defaultFont' => (string) config('pdf.dompdf.default_font', 'DejaVu Sans'),
            'dpi' => (int) config('pdf.dompdf.dpi', 96),
            'isRemoteEnabled' => (bool) config('pdf.dompdf.is_remote_enabled', false),
            'isHtml5ParserEnabled' => (bool) config('pdf.dompdf.is_html5_parser_enabled', true),
            'isPhpEnabled' => false,
            'isJavascriptEnabled' => false,
            'chroot' => [
                base_path(),
                storage_path(),
            ],
        ];

        $pdf = Pdf::loadHTML($html, 'UTF-8')
            ->setPaper($paper, $orientation)
            ->setOptions($dompdfOptions);

        return $pdf->output();
    }
}
