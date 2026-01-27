'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { ChevronDown } from 'lucide-react';
import { getAvatarSrc } from '@/lib/identity';
import { type PostComment } from '@/lib/feed';

type ThreadedRepliesProps = {
  replies?: PostComment[];
  replyCount?: number;
  mockReplies?: PostComment[];
};

export function ThreadedReplies({
  replies,
  replyCount,
  mockReplies,
}: ThreadedRepliesProps) {
  const [expanded, setExpanded] = useState(false);
  const [items, setItems] = useState<PostComment[]>(replies ?? []);

  useEffect(() => {
    setItems(replies ?? []);
  }, [replies]);

  const fallbackReplies = useMemo(() => mockReplies ?? [], [mockReplies]);
  const totalCount =
    replyCount ?? (items.length > 0 ? items.length : fallbackReplies.length);
  const hasReplies = totalCount > 0;

  if (!hasReplies) {
    return null;
  }

  const firstAuthor =
    items[0]?.author.name ||
    fallbackReplies[0]?.author.name ||
    'Someone';

  const handleToggle = () => {
    if (!expanded && items.length === 0 && fallbackReplies.length > 0) {
      setItems(fallbackReplies);
    }
    setExpanded((prev) => !prev);
  };

  return (
    <div className="mt-2 space-y-2">
      <button
        type="button"
        onClick={handleToggle}
        className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
      >
        <ChevronDown className={`h-3 w-3 transition ${expanded ? 'rotate-180' : ''}`} />
        <span>
          {firstAuthor} replied · {totalCount} {totalCount === 1 ? 'Reply' : 'Replies'}
        </span>
      </button>
      {expanded ? (
        <div className="space-y-3 border-l-2 border-muted pl-4">
          {items.map((reply) => (
            <div key={reply.id} className="flex items-start gap-3">
              <div className="relative h-7 w-7 shrink-0 overflow-hidden rounded-full border border-border bg-background">
                <Image
                  src={getAvatarSrc(reply.author.avatarUrl)}
                  alt={reply.author.name}
                  width={28}
                  height={28}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="rounded-2xl bg-muted/60 px-3 py-2 text-sm text-foreground">
                <span className="mr-2 text-xs font-semibold text-foreground">
                  {reply.author.name}
                </span>
                <span className="text-sm text-foreground">{reply.content}</span>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
