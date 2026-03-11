import type { JSONContent } from '@tiptap/react';
import { extractTextFromTiptap } from '@/lib/article';

export const emptyRichTextDoc: JSONContent = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [] }],
};

export const richTextFromPlainText = (value?: string | null): JSONContent => {
  const text = String(value || '').trim();
  if (!text) {
    return emptyRichTextDoc;
  }
  const lines = text.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) {
    return emptyRichTextDoc;
  }
  return {
    type: 'doc',
    content: lines.map((line) => ({
      type: 'paragraph',
      content: [{ type: 'text', text: line }],
    })),
  };
};

export const hasRichTextContent = (value?: JSONContent | null) =>
  extractTextFromTiptap(value).trim().length > 0;
