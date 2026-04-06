'use client';

import { useState, type ReactNode } from 'react';
import type { Editor } from '@tiptap/react';
import { EditorContent } from '@tiptap/react';
import {
  Bold,
  Heading1,
  Heading2,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Underline,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

type RichTextEditorProps = {
  editor: Editor | null;
  isPreview?: boolean;
  error?: string;
};

type ToolbarButtonProps = {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: ReactNode;
};

function ToolbarButton({
  label,
  active,
  onClick,
  children,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        'flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted',
        active ? 'bg-muted text-foreground' : ''
      )}
    >
      {children}
    </button>
  );
}

export function RichTextEditor({
  editor,
  isPreview = false,
  error,
}: RichTextEditorProps) {
  const [linkValue, setLinkValue] = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);

  if (!editor) {
    return null;
  }

  const applyLink = () => {
    if (!linkValue.trim()) {
      editor.chain().focus().unsetLink().run();
      setShowLinkInput(false);
      setLinkValue('');
      return;
    }
    editor
      .chain()
      .focus()
      .extendMarkRange('link')
      .setLink({ href: linkValue })
      .run();
    setShowLinkInput(false);
    setLinkValue('');
  };

  return (
    <div className="space-y-3">
      {!isPreview ? (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-white px-3 py-2 shadow-sm">
          <ToolbarButton
            label="Bold"
            active={editor.isActive('bold')}
            onClick={() => editor.chain().focus().toggleBold().run()}
          >
            <Bold className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Italic"
            active={editor.isActive('italic')}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          >
            <Italic className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Underline"
            active={editor.isActive('underline')}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
          >
            <Underline className="h-4 w-4" />
          </ToolbarButton>
          <span className="mx-1 h-5 w-px bg-border" />
          <ToolbarButton
            label="Heading 1"
            active={editor.isActive('heading', { level: 1 })}
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 1 }).run()
            }
          >
            <Heading1 className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Heading 2"
            active={editor.isActive('heading', { level: 2 })}
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 2 }).run()
            }
          >
            <Heading2 className="h-4 w-4" />
          </ToolbarButton>
          <span className="mx-1 h-5 w-px bg-border" />
          <ToolbarButton
            label="Bullet list"
            active={editor.isActive('bulletList')}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          >
            <List className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Numbered list"
            active={editor.isActive('orderedList')}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            label="Quote"
            active={editor.isActive('blockquote')}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
          >
            <Quote className="h-4 w-4" />
          </ToolbarButton>
          <span className="mx-1 h-5 w-px bg-border" />
          <ToolbarButton
            label="Link"
            active={editor.isActive('link')}
            onClick={() => setShowLinkInput((prev) => !prev)}
          >
            <Link2 className="h-4 w-4" />
          </ToolbarButton>
          {showLinkInput ? (
            <div className="flex items-center gap-2">
              <Input
                value={linkValue}
                onChange={(event) => setLinkValue(event.target.value)}
                placeholder="Paste link"
                className="h-8 w-44 rounded-lg"
              />
              <button
                type="button"
                onClick={applyLink}
                className="text-xs font-semibold text-primary-600"
              >
                Apply
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <div
        className={cn(
          'rounded-2xl border border-border bg-white px-4 py-4 text-base shadow-sm',
          isPreview ? 'bg-slate-50/60' : ''
        )}
        onClick={() => editor.chain().focus().run()}
      >
        <EditorContent editor={editor} className="tiptap tiptap--editable" />
      </div>
      {error ? <p className="text-sm text-rose-500">{error}</p> : null}
    </div>
  );
}
