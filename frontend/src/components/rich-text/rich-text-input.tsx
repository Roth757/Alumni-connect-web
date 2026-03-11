'use client';

import { useEffect, useMemo } from 'react';
import { useEditor, type JSONContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import LinkExtension from '@tiptap/extension-link';
import { RichTextEditor } from '@/components/articles/rich-text-editor';
import { emptyRichTextDoc } from '@/lib/rich-text';

type RichTextInputProps = {
  value?: JSONContent | null;
  onChange: (_value: JSONContent) => void;
  error?: string;
};

export function RichTextInput({ value, onChange, error }: RichTextInputProps) {
  const safeValue = value || emptyRichTextDoc;
  const serializedValue = useMemo(() => JSON.stringify(safeValue), [safeValue]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2] },
      }),
      Underline,
      LinkExtension.configure({
        openOnClick: false,
        protocols: ['http', 'https'],
      }),
    ],
    content: safeValue,
    editorProps: {
      attributes: {
        class: 'min-h-[220px] outline-none text-base text-foreground',
        spellcheck: 'true',
      },
    },
    onUpdate: ({ editor: nextEditor }) => {
      onChange(nextEditor.getJSON());
    },
  });

  useEffect(() => {
    if (!editor) return;
    const current = JSON.stringify(editor.getJSON());
    if (current !== serializedValue) {
      editor.commands.setContent(safeValue, false);
    }
  }, [editor, safeValue, serializedValue]);

  return <RichTextEditor editor={editor} error={error} />;
}
