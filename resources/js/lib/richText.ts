const HTML_TAG_PATTERN = /<\/?[a-z][\s\S]*>/i;

const ALLOWED_TAGS = new Set([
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
]);

const DROP_WITH_CONTENT = new Set([
    'script',
    'style',
    'iframe',
    'object',
    'embed',
    'noscript',
    'svg',
    'math',
]);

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
 * Client-side defense-in-depth HTML allowlist sanitizer using DOMParser.
 * Strips all attributes and disallowed elements before any dangerouslySetInnerHTML usage.
 */
export function sanitizeHtml(rawHtml: string | null | undefined): string {
    const trimmed = (rawHtml ?? '').trim();
    if (!trimmed) {
        return '';
    }

    if (!hasHtmlTags(trimmed)) {
        return trimmed
            .split(/\n{2,}/)
            .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br>')}</p>`)
            .join('');
    }

    if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
        return `<p>${escapeHtml(stripHtml(trimmed))}</p>`;
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div>${trimmed}</div>`, 'text/html');
    const root = doc.body.firstElementChild;
    if (!root) {
        return '';
    }

    const cleanNode = (parent: Element) => {
        const children = Array.from(parent.childNodes);
        for (const node of children) {
            if (node.nodeType === Node.COMMENT_NODE) {
                parent.removeChild(node);
                continue;
            }
            if (node.nodeType !== Node.ELEMENT_NODE) {
                continue;
            }

            const el = node as Element;
            const tag = el.tagName.toLowerCase();

            if (DROP_WITH_CONTENT.has(tag)) {
                parent.removeChild(el);
                continue;
            }

            cleanNode(el);

            if (!ALLOWED_TAGS.has(tag)) {
                while (el.firstChild) {
                    parent.insertBefore(el.firstChild, el);
                }
                parent.removeChild(el);
                continue;
            }

            for (const attr of Array.from(el.attributes)) {
                el.removeAttribute(attr.name);
            }
        }
    };

    cleanNode(root);
    return root.innerHTML.trim();
}

/**
 * Normalizes plain text or HTML into safe HTML suitable for TipTap and display.
 */
export function toEditorHtml(value: string | null | undefined): string {
    return sanitizeHtml(value);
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
 * Interpolates dynamic clinical template placeholders such as {{paciente_nombre}}, {{edad}}, {{fecha}}.
 */
export function interpolateTemplatePlaceholders(
    text: string,
    context: {
        patientName?: string;
        patientAge?: number | null;
        documentId?: string | null;
        allergies?: string[];
        doctorName?: string;
        clinicName?: string;
    },
): string {
    if (!text) return '';

    const today = new Date().toLocaleDateString('es-DO', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });

    const replacements: Record<string, string> = {
        '{{paciente_nombre}}': context.patientName ?? '',
        '{{edad}}': context.patientAge !== null && context.patientAge !== undefined ? `${context.patientAge} años` : '',
        '{{cedula}}': context.documentId ?? '',
        '{{fecha}}': today,
        '{{alergias}}': context.allergies && context.allergies.length > 0 ? context.allergies.join(', ') : 'Ninguna conocida',
        '{{medico_nombre}}': context.doctorName ?? '',
        '{{clinica_nombre}}': context.clinicName ?? '',
    };

    let output = text;
    for (const [token, val] of Object.entries(replacements)) {
        output = output.split(token).join(val);
    }

    return output;
}

/**
 * Strips HTML tags for compact single-line previews (e.g., template cards).
 */
export function stripHtml(value: string | null | undefined): string {
    if (!value) {
        return '';
    }

    if (typeof window !== 'undefined' && typeof DOMParser !== 'undefined' && hasHtmlTags(value)) {
        const doc = new DOMParser().parseFromString(value, 'text/html');
        return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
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
