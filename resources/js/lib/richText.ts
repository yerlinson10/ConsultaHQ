const HTML_TAG_PATTERN = /<\/?[a-z][\s\S]*>/i;

export function hasHtmlTags(value: string): boolean {
    return HTML_TAG_PATTERN.test(value);
}

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Normalizes plain text or HTML into safe HTML suitable for TipTap and display.
 */
export function toEditorHtml(value: string | null | undefined): string {
    const trimmed = (value ?? '').trim();
    if (!trimmed) {
        return '';
    }

    if (hasHtmlTags(trimmed)) {
        return trimmed;
    }

    return trimmed
        .split(/\n{2,}/)
        .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br>')}</p>`)
        .join('');
}

/**
 * Appends a template snippet (plain text or HTML) onto existing editor content.
 */
export function appendRichText(existing: string, addition: string): string {
    const additionHtml = toEditorHtml(addition);
    if (!additionHtml) {
        return existing;
    }

    const existingHtml = toEditorHtml(existing);
    if (!existingHtml) {
        return additionHtml;
    }

    return `${existingHtml}${additionHtml}`;
}

/**
 * Strips HTML tags for compact single-line previews (e.g., template cards).
 */
export function stripHtml(value: string | null | undefined): string {
    if (!value) {
        return '';
    }

    return value
        .replace(/<br\s*\/?>/gi, ' ')
        .replace(/<\/(p|li|h[1-6]|blockquote)>/gi, ' ')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/\s+/g, ' ')
        .trim();
}
