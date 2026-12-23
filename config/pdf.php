<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Default PDF Rendering Driver
    |--------------------------------------------------------------------------
    |
    | Supported drivers: "gotenberg", "dompdf".
    | Use "gotenberg" in Docker/server environments and "dompdf" for the
    | portable Windows desktop build (pure PHP, zero external services).
    |
    */

    'driver' => env('PDF_DRIVER', 'gotenberg'),

    /*
    |--------------------------------------------------------------------------
    | DomPDF Options
    |--------------------------------------------------------------------------
    */

    'dompdf' => [
        'paper' => env('DOMPDF_PAPER', 'letter'),
        'orientation' => env('DOMPDF_ORIENTATION', 'portrait'),
        'default_font' => env('DOMPDF_DEFAULT_FONT', 'DejaVu Sans'),
        'dpi' => (int) env('DOMPDF_DPI', 96),
        'is_remote_enabled' => (bool) env('DOMPDF_ENABLE_REMOTE', false),
        'is_html5_parser_enabled' => true,
    ],

];
