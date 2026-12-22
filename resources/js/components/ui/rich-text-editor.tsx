import { useEffect, type ReactNode } from 'react';
import Placeholder from '@tiptap/extension-placeholder';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
    Bold,
    Heading3,
    Italic,
    List,
    ListOrdered,
    Quote,
    Redo2,
    RemoveFormatting,
    Strikethrough,
    Underline as UnderlineIcon,
    Undo2,
} from 'lucide-react';
import { toEditorHtml } from '@/lib/richText';
import { cn } from '@/lib/utils';

interface RichTextEditorProps {
    id?: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    className?: string;
    editorClassName?: string;
    disabled?: boolean;
    ariaLabel?: string;
    invalid?: boolean;
}

interface ToolbarButtonProps {
    active?: boolean;
    disabled?: boolean;
    title: string;
    onClick: () => void;
    children: ReactNode;
}

function ToolbarButton({ active, disabled, title, onClick, children }: ToolbarButtonProps) {
    return (
        <button
            type="button"
            title={title}
            aria-label={title}
            aria-pressed={active}
            disabled={disabled}
            onMouseDown={(event) => {
                event.preventDefault();
            }}
            onClick={onClick}
            className={cn(
                'inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 cursor-pointer',
                active && 'bg-accent text-accent-foreground hover:bg-accent hover:text-accent-foreground',
            )}
        >
            {children}
        </button>
    );
}

function ToolbarDivider() {
    return <span className="mx-0.5 h-4 w-px bg-border" aria-hidden="true" />;
}

export function RichTextEditor({
    id,
    value,
    onChange,
    placeholder = 'Escribe aquí...',
    className,
    editorClassName,
    disabled = false,
    ariaLabel,
    invalid = false,
}: RichTextEditorProps) {
    const editor = useEditor({
        // Required in @tiptap/react v3 so toolbar active states and undo/redo stay synced on selection/transaction changes.
        shouldRerenderOnTransaction: true,
        extensions: [
            StarterKit.configure({
                heading: {
                    levels: [3],
                },
                code: false,
                codeBlock: false,
                link: false,
            }),
            Placeholder.configure({
                placeholder,
            }),
        ],
        content: toEditorHtml(value),
        editable: !disabled,
        editorProps: {
            attributes: {
                ...(id ? { id } : {}),
                role: 'textbox',
                'aria-multiline': 'true',
                ...(ariaLabel ? { 'aria-label': ariaLabel } : {}),
                ...(invalid ? { 'aria-invalid': 'true' } : {}),
                class: cn(
                    'rich-text-content min-h-[110px] w-full px-3 py-2.5 text-sm text-foreground outline-none',
                    editorClassName,
                ),
            },
        },
        onUpdate: ({ editor: currentEditor }) => {
            onChange(currentEditor.isEmpty ? '' : currentEditor.getHTML());
        },
    });

    useEffect(() => {
        if (!editor) return;
        editor.setEditable(!disabled);
    }, [disabled, editor]);

    useEffect(() => {
        if (!editor) return;

        const nextHtml = toEditorHtml(value);
        const currentHtml = editor.isEmpty ? '' : editor.getHTML();

        if (nextHtml !== currentHtml) {
            editor.commands.setContent(nextHtml, { emitUpdate: false });
        }
    }, [editor, value]);

    if (!editor) {
        return (
            <div
                className={cn(
                    'min-h-[146px] rounded-md border border-input bg-card',
                    className,
                )}
            />
        );
    }

    return (
        <div
            className={cn(
                'overflow-hidden rounded-md border border-input bg-card shadow-xs transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25',
                invalid && 'border-destructive focus-within:border-destructive focus-within:ring-destructive/25',
                disabled && 'opacity-60',
                className,
            )}
        >
            <div
                role="toolbar"
                aria-label="Formato de texto"
                className="flex flex-wrap items-center gap-0.5 border-b border-border bg-muted/60 px-1.5 py-1"
            >
                <ToolbarButton
                    title="Negrita (Ctrl+B)"
                    active={editor.isActive('bold')}
                    disabled={disabled}
                    onClick={() => editor.chain().focus().toggleBold().run()}
                >
                    <Bold className="h-3.5 w-3.5" />
                </ToolbarButton>
                <ToolbarButton
                    title="Cursiva (Ctrl+I)"
                    active={editor.isActive('italic')}
                    disabled={disabled}
                    onClick={() => editor.chain().focus().toggleItalic().run()}
                >
                    <Italic className="h-3.5 w-3.5" />
                </ToolbarButton>
                <ToolbarButton
                    title="Subrayado (Ctrl+U)"
                    active={editor.isActive('underline')}
                    disabled={disabled}
                    onClick={() => editor.chain().focus().toggleUnderline().run()}
                >
                    <UnderlineIcon className="h-3.5 w-3.5" />
                </ToolbarButton>
                <ToolbarButton
                    title="Tachado"
                    active={editor.isActive('strike')}
                    disabled={disabled}
                    onClick={() => editor.chain().focus().toggleStrike().run()}
                >
                    <Strikethrough className="h-3.5 w-3.5" />
                </ToolbarButton>

                <ToolbarDivider />

                <ToolbarButton
                    title="Subtítulo"
                    active={editor.isActive('heading', { level: 3 })}
                    disabled={disabled}
                    onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
                >
                    <Heading3 className="h-3.5 w-3.5" />
                </ToolbarButton>
                <ToolbarButton
                    title="Lista con viñetas"
                    active={editor.isActive('bulletList')}
                    disabled={disabled}
                    onClick={() => editor.chain().focus().toggleBulletList().run()}
                >
                    <List className="h-3.5 w-3.5" />
                </ToolbarButton>
                <ToolbarButton
                    title="Lista numerada"
                    active={editor.isActive('orderedList')}
                    disabled={disabled}
                    onClick={() => editor.chain().focus().toggleOrderedList().run()}
                >
                    <ListOrdered className="h-3.5 w-3.5" />
                </ToolbarButton>
                <ToolbarButton
                    title="Cita"
                    active={editor.isActive('blockquote')}
                    disabled={disabled}
                    onClick={() => editor.chain().focus().toggleBlockquote().run()}
                >
                    <Quote className="h-3.5 w-3.5" />
                </ToolbarButton>

                <ToolbarDivider />

                <ToolbarButton
                    title="Limpiar formato"
                    disabled={disabled}
                    onClick={() => editor.chain().focus().clearNodes().unsetAllMarks().run()}
                >
                    <RemoveFormatting className="h-3.5 w-3.5" />
                </ToolbarButton>
                <ToolbarButton
                    title="Deshacer (Ctrl+Z)"
                    disabled={disabled || !editor.can().undo()}
                    onClick={() => editor.chain().focus().undo().run()}
                >
                    <Undo2 className="h-3.5 w-3.5" />
                </ToolbarButton>
                <ToolbarButton
                    title="Rehacer (Ctrl+Y)"
                    disabled={disabled || !editor.can().redo()}
                    onClick={() => editor.chain().focus().redo().run()}
                >
                    <Redo2 className="h-3.5 w-3.5" />
                </ToolbarButton>
            </div>

            <EditorContent editor={editor} />
        </div>
    );
}
