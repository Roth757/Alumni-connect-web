export const extractTextFromTiptap = (node: unknown): string => {
  if (!node) {
    return '';
  }

  if (typeof node === 'string') {
    return node;
  }

  if (Array.isArray(node)) {
    return node.map(extractTextFromTiptap).join(' ');
  }

  if (typeof node === 'object') {
    const value = node as Record<string, unknown>;
    if (typeof value.text === 'string') {
      return value.text;
    }
    if (value.content) {
      return extractTextFromTiptap(value.content);
    }
  }

  return '';
};

export const snippetFromTiptap = (content: unknown, maxLength = 160) => {
  const raw = extractTextFromTiptap(content).replace(/\s+/g, ' ').trim();
  if (raw.length <= maxLength) {
    return raw;
  }
  return `${raw.slice(0, maxLength).trim()}…`;
};
