'use client';

import { useEffect } from 'react';
import { useEditor, EditorContent, type JSONContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import LinkExtension from '@tiptap/extension-link';
import { cn } from '@/lib/utils';
import { emptyRichTextDoc } from '@/lib/rich-text';

type RichTextContentProps = {
  content?: JSONContent | null;
  className?: string;
  editorClassName?: string;
};

export function RichTextContent({
  content,
  className,
  editorClassName,
}: RichTextContentProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2] } }),
      Underline,
      LinkExtension.configure({
        openOnClick: true,
        protocols: ['http', 'https'],
      }),
    ],
    content: content || emptyRichTextDoc,
    editable: false,
  });

  useEffect(() => {
    if (!editor) return;
    editor.commands.setContent(content || emptyRichTextDoc, false);
  }, [editor, content]);

  if (!content) {
    return null;
  }

  return (
    <div
      className={cn(
        'rounded-xl border border-border bg-background px-4 py-4 text-sm',
        className
      )}
    >
      <EditorContent
        editor={editor}
        className={cn('tiptap', editorClassName)}
      />
    </div>
  );
}
