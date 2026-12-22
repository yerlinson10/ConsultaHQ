<?php

namespace App\Support;

class RichText
{
    /**
     * Sanitizes rich-text HTML using the unified strict DOM/XPath sanitizer.
     */
    public static function clean(?string $value): string
    {
        return RichTextSanitizer::toHtml($value);
    }

    /**
     * Converts HTML or plain text into clean readable plain text (preserving line breaks).
     * Never pass the output of plainText() to dangerouslySetInnerHTML.
     */
    public static function plainText(?string $value): string
    {
        $raw = trim((string) $value);
        if ($raw === '') {
            return '';
        }

        $sanitized = str_contains($raw, '<') ? RichTextSanitizer::toHtml($raw) : $raw;
        $withBreaks = preg_replace('/<br\s*\/?>/i', "\n", $sanitized) ?? $sanitized;
        $withBreaks = preg_replace('/<\/(p|div|li|h[1-6]|blockquote)>/i', "\n", $withBreaks) ?? $withBreaks;
        $stripped = html_entity_decode(strip_tags($withBreaks), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $normalized = preg_replace("/\n{3,}/", "\n\n", $stripped) ?? $stripped;

        return trim($normalized);
    }
}
