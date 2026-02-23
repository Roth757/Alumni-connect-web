'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export type CommentSortOption = 'relevant' | 'newest' | 'all';

const LABELS: Record<CommentSortOption, string> = {
  relevant: 'Most relevant',
  newest: 'Newest',
  all: 'All comments',
};

type CommentSortDropdownProps = {
  value: CommentSortOption;
  onChange: (_value: CommentSortOption) => void;
};

export function CommentSortDropdown({
  value,
  onChange,
}: CommentSortDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleClick = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold text-foreground shadow-sm transition hover:bg-muted"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {LABELS[value]}
        <ChevronDown className={cn('h-3 w-3 transition', open ? 'rotate-180' : '')} />
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute left-0 z-20 mt-2 w-44 overflow-hidden rounded-xl border border-border bg-background shadow-lg"
        >
          {(Object.keys(LABELS) as CommentSortOption[]).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => {
                onChange(option);
                setOpen(false);
              }}
              className={cn(
                'w-full px-3 py-2 text-left text-xs font-medium transition hover:bg-muted',
                option === value ? 'bg-muted text-foreground' : 'text-muted-foreground'
              )}
              role="menuitem"
            >
              {LABELS[option]}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
