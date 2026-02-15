'use client';

import { useEffect, useRef } from 'react';
import { Paperclip, SendHorizontal, Smile } from 'lucide-react';

type ChatComposerProps = {
  value: string;
  onChange: (_value: string) => void;
  onSend: () => void;
  disabled?: boolean;
  onTypingStart?: () => void;
  onTypingStop?: () => void;
};

export function ChatComposer({
  value,
  onChange,
  onSend,
  disabled = false,
  onTypingStart,
  onTypingStop,
}: ChatComposerProps) {
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      if (isTypingRef.current) {
        onTypingStop?.();
      }
    };
  }, [onTypingStop]);

  const handleChange = (nextValue: string) => {
    onChange(nextValue);

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      onTypingStart?.();
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      isTypingRef.current = false;
      onTypingStop?.();
    }, 1500);
  };

  const handleSend = () => {
    if (!value.trim()) {
      return;
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    if (isTypingRef.current) {
      isTypingRef.current = false;
      onTypingStop?.();
    }

    onSend();
  };

  return (
    <div className="border-t border-slate-200 bg-white px-3 py-3">
      <div className="flex items-end gap-2">
        <button
          type="button"
          disabled={disabled}
          aria-label="Add attachment"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed"
        >
          <Paperclip className="h-4 w-4" />
        </button>

        <button
          type="button"
          disabled={disabled}
          aria-label="Open emoji picker"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed"
        >
          <Smile className="h-4 w-4" />
        </button>

        <textarea
          value={value}
          onChange={(event) => handleChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              handleSend();
            }
          }}
          rows={1}
          placeholder="Aa"
          disabled={disabled}
          className="max-h-40 min-h-[42px] flex-1 resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-sky-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-100"
        />

        <button
          type="button"
          aria-label="Send message"
          onClick={handleSend}
          disabled={disabled || !value.trim()}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-600 text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <SendHorizontal className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
