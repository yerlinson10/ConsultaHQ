<?php

namespace App\Support;

use DOMDocument;
use DOMElement;
use DOMNode;

class RichText
{
    /**
     * @var list<string>
     */
    private const ALLOWED_TAGS = [
        'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's',
        'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'blockquote', 'hr', 'div', 'span',
    ];

    /**
     * Sanitizes rich-text HTML keeping only safe formatting tags and stripping all scripts/attributes.
     */
    public static function clean(?string $value): string
    {
        $raw = trim((string) $value);
        if ($raw === '') {
            return '';
        }

        // Plain text without HTML tags: escape and preserve line breaks.
        if (! str_contains($raw, '<') && ! str_contains($raw, '>')) {
            return nl2br(e($raw));
        }

        $dom = new DOMDocument('1.0', 'UTF-8');
        $previousErrors = libxml_use_internal_errors(true);

        $dom->loadHTML(
            '<?xml encoding="UTF-8"><div id="rt-root">'.$raw.'</div>',
            LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD,
        );

        libxml_clear_errors();
        libxml_use_internal_errors($previousErrors);

        $root = $dom->getElementById('rt-root');
        if (! $root) {
            return nl2br(e(strip_tags($raw)));
        }

        self::sanitizeNode($root);

        $output = '';
        foreach ($root->childNodes as $child) {
            $output .= $dom->saveHTML($child);
        }

        return trim($output);
    }

    /**
     * Converts HTML or plain text into clean readable plain text (preserving line breaks).
     */
    public static function plainText(?string $value): string
    {
        $raw = trim((string) $value);
        if ($raw === '') {
            return '';
        }

        $withBreaks = preg_replace('/<br\s*\/?>/i', "\n", $raw) ?? $raw;
        $withBreaks = preg_replace('/<\/(p|div|li|h[1-6]|blockquote)>/i', "\n", $withBreaks) ?? $withBreaks;
        $stripped = html_entity_decode(strip_tags($withBreaks), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $normalized = preg_replace("/\n{3,}/", "\n\n", $stripped) ?? $stripped;

        return trim($normalized);
    }

    private static function sanitizeNode(DOMNode $parent): void
    {
        $children = [];
        foreach ($parent->childNodes as $child) {
            $children[] = $child;
        }

        foreach ($children as $child) {
            if (! $child instanceof DOMElement) {
                continue;
            }

            $tag = strtolower($child->tagName);

            if (in_array($tag, ['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math'], true)) {
                $parent->removeChild($child);
                continue;
            }

            if (! in_array($tag, self::ALLOWED_TAGS, true)) {
                // Unwrap disallowed tags while keeping their text/safe children.
                self::sanitizeNode($child);
                while ($child->firstChild) {
                    $parent->insertBefore($child->firstChild, $child);
                }
                $parent->removeChild($child);
                continue;
            }

            // Strip all attributes to block inline handlers (onclick, style, href=javascript:, etc.).
            while ($child->attributes && $child->attributes->length > 0) {
                $child->removeAttributeNode($child->attributes->item(0));
            }

            self::sanitizeNode($child);
        }
    }
}
