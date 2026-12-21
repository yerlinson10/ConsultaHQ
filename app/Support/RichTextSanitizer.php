<?php

namespace App\Support;

use DOMDocument;
use DOMElement;
use DOMNode;
use DOMXPath;

class RichTextSanitizer
{
    /**
     * Strict allowlist of HTML tags permitted in clinical rich text fields.
     *
     * @var list<string>
     */
    private const ALLOWED_TAGS = [
        'p',
        'br',
        'strong',
        'b',
        'em',
        'i',
        'u',
        's',
        'ul',
        'ol',
        'li',
        'h1',
        'h2',
        'h3',
        'h4',
        'blockquote',
        'hr',
    ];

    /**
     * Tags whose contents should be dropped completely when removed.
     *
     * @var list<string>
     */
    private const DROP_WITH_CONTENT = [
        'script',
        'style',
        'iframe',
        'object',
        'embed',
        'noscript',
        'svg',
        'math',
    ];

    /**
     * Sanitize rich text HTML for safe storage. Returns null if visually empty.
     */
    public static function sanitize(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $trimmed = trim($value);
        if ($trimmed === '') {
            return null;
        }

        // Legacy plain text (no HTML tags at all): keep as trimmed plain text.
        if (! str_contains($trimmed, '<')) {
            return $trimmed;
        }

        $cleaned = self::cleanHtmlFragment($trimmed);
        $plainText = trim(html_entity_decode(strip_tags($cleaned), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
        $plainText = preg_replace('/\x{00A0}+/u', '', $plainText) ?? $plainText;

        if ($plainText === '') {
            return null;
        }

        return $cleaned;
    }

    /**
     * Render stored clinical text (HTML or legacy plain text) safely as HTML.
     */
    public static function toHtml(?string $value): string
    {
        if ($value === null) {
            return '';
        }

        $trimmed = trim($value);
        if ($trimmed === '') {
            return '';
        }

        if (! str_contains($trimmed, '<')) {
            return nl2br(e($trimmed));
        }

        return self::cleanHtmlFragment($trimmed);
    }

    /**
     * Strip dangerous tags/attributes from an HTML fragment using DOMDocument.
     */
    private static function cleanHtmlFragment(string $html): string
    {
        $dom = new DOMDocument('1.0', 'UTF-8');
        $previous = libxml_use_internal_errors(true);

        $wrapped = '<?xml encoding="utf-8" ?><div id="__rich_text_root__">'.$html.'</div>';
        $dom->loadHTML($wrapped, LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD);

        libxml_clear_errors();
        libxml_use_internal_errors($previous);

        $xpath = new DOMXPath($dom);
        $root = $xpath->query('//*[@id="__rich_text_root__"]')->item(0);
        if (! $root instanceof DOMElement) {
            return e(strip_tags($html));
        }

        self::sanitizeChildren($root);

        $output = '';
        foreach ($root->childNodes as $child) {
            $output .= $dom->saveHTML($child);
        }

        return trim($output);
    }

    private static function sanitizeChildren(DOMNode $parent): void
    {
        $children = [];
        foreach ($parent->childNodes as $child) {
            $children[] = $child;
        }

        foreach ($children as $child) {
            if ($child->nodeType === XML_COMMENT_NODE) {
                $parent->removeChild($child);

                continue;
            }

            if (! $child instanceof DOMElement) {
                continue;
            }

            $tag = strtolower($child->tagName);

            if (in_array($tag, self::DROP_WITH_CONTENT, true)) {
                $parent->removeChild($child);

                continue;
            }

            // Recurse first so nested disallowed elements are already cleaned.
            self::sanitizeChildren($child);

            if (! in_array($tag, self::ALLOWED_TAGS, true)) {
                // Unwrap element: keep its sanitized children, remove the tag itself.
                while ($child->firstChild !== null) {
                    $parent->insertBefore($child->firstChild, $child);
                }
                $parent->removeChild($child);

                continue;
            }

            // Remove all attributes (prevents on*, style, javascript: URLs, etc.).
            while ($child->attributes->length > 0) {
                $attr = $child->attributes->item(0);
                if ($attr !== null) {
                    $child->removeAttributeNode($attr);
                }
            }
        }
    }
}
