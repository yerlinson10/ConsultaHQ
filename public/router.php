<?php

declare(strict_types=1);

$uri = urldecode(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');

// Serve existing static assets directly (e.g. /build/*, /favicon.ico, /robots.txt).
if ($uri !== '/') {
    $filePath = __DIR__.DIRECTORY_SEPARATOR.ltrim(str_replace('/', DIRECTORY_SEPARATOR, $uri), DIRECTORY_SEPARATOR);
    $realPublic = realpath(__DIR__);
    $realTarget = realpath($filePath);

    if (
        $realPublic !== false
        && $realTarget !== false
        && str_starts_with($realTarget, $realPublic.DIRECTORY_SEPARATOR)
        && is_file($realTarget)
    ) {
        return false;
    }
}

require_once __DIR__.'/index.php';
