'use client';

import { useCallback } from 'react';
import Image from 'next/image';
import { Film, Image as ImageIcon, Send, Smile, Sticker } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getAvatarSrc } from '@/lib/identity';

type CommentComposerProps = {
  viewer?: {
    id?: number;
    name?: string;
    avatarUrl?: string | null;
    avatarVersion?: number | string | null;
  } | null;
  draft: string;
  placeholder: string;
  isSubmitting: boolean;
  onDraftChange: (_value: string) => void;
  onSubmit: () => void;
};

export function CommentComposer({
  viewer,
  draft,
  placeholder,
  isSubmitting,
  onDraftChange,
  onSubmit,
}: CommentComposerProps) {
  const isEmpty = !draft.trim();

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        if (!isEmpty && !isSubmitting) {
          onSubmit();
        }
      }
    },
    [isEmpty, isSubmitting, onSubmit]
  );

  if (!viewer?.id) {
    return (
      <div className="flex items-center justify-center">
        <Button variant="outline" onClick={() => (window.location.href = '/login')}>
          Sign in to comment
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3">
      <div className="relative h-9 w-9 overflow-hidden rounded-full border border-border bg-background">
        <Image
          src={getAvatarSrc(viewer.avatarUrl, viewer.avatarVersion)}
          alt={viewer.name || 'User'}
          width={36}
          height={36}
          className="h-full w-full object-cover"
        />
      </div>
      <div className="relative flex-1">
        <div className="absolute left-3 top-1/2 flex -translate-y-1/2 items-center gap-2 text-muted-foreground">
          <Smile className="h-4 w-4" aria-hidden="true" />
          <ImageIcon className="h-4 w-4" aria-hidden="true" />
          <Film className="h-4 w-4" aria-hidden="true" />
          <Sticker className="h-4 w-4" aria-hidden="true" />
        </div>
        <textarea
          value={draft}
          onChange={(event) => onDraftChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          rows={1}
          className="min-h-[42px] w-full resize-none rounded-full border border-border bg-muted/60 px-4 py-2 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pl-24 pr-12"
        />
        <button
          type="button"
          onClick={onSubmit}
          disabled={isEmpty || isSubmitting}
          className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-primary-foreground shadow transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          aria-label="Send comment"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
