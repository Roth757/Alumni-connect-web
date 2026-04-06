'use client';

import { useEditor, EditorContent, type JSONContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import LinkExtension from '@tiptap/extension-link';

export function ArticleContent({ content }: { content: JSONContent }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2] } }),
      Underline,
      LinkExtension.configure({
        openOnClick: true,
        protocols: ['http', 'https'],
      }),
    ],
    content,
    editable: false,
  });

  return (
    <div className="rounded-xl border border-border bg-background px-4 py-4 text-sm">
      <EditorContent editor={editor} className="tiptap tiptap--readonly" />
    </div>
  );
}

export default ArticleContent;
