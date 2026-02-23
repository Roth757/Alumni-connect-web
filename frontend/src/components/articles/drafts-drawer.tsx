'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, MoreHorizontal, Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { SocialPost } from '@/lib/feed';

type DraftsDrawerProps = {
  drafts: SocialPost[];
  activeDraftId?: number | null;
  onRename: (_draft: SocialPost) => void;
  onDelete: (_draft: SocialPost) => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  showCloseButton?: boolean;
  onClose?: () => void;
};

export function DraftsDrawer({
  drafts,
  activeDraftId,
  onRename,
  onDelete,
  collapsed = false,
  onToggleCollapse,
  showCloseButton = false,
  onClose,
}: DraftsDrawerProps) {
  const [query, setQuery] = useState('');
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);

  const filteredDrafts = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) {
      return drafts;
    }
    return drafts.filter((draft) =>
      (draft.article_title || 'Untitled draft').toLowerCase().includes(search)
    );
  }, [drafts, query]);

  return (
    <aside
      className={cn(
        'flex h-full flex-col border-l border-border/60 bg-slate-50/80',
        collapsed ? 'w-14' : 'w-72'
      )}
    >
      <div className={cn('flex items-center justify-between gap-2 px-4 py-4', collapsed && 'px-2')}>
        {collapsed ? (
          <span className="sr-only">My drafts</span>
        ) : (
          <h3 className="text-sm font-semibold text-foreground">My drafts</h3>
        )}
        <div className="flex items-center gap-2">
          {onToggleCollapse ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand drafts panel' : 'Collapse drafts panel'}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
            >
              {collapsed ? (
                <ChevronLeft className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </button>
          ) : null}
          {showCloseButton ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drafts"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </div>

      {collapsed ? (
        <div className="flex flex-1 items-center justify-center text-muted-foreground">
          <Search className="h-4 w-4" />
        </div>
      ) : (
        <>
          <div className="px-4 pb-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search drafts"
                className="h-9 rounded-lg pl-9"
              />
            </div>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto px-3 pb-4">
            {filteredDrafts.length === 0 ? (
              <p className="px-2 text-xs text-muted-foreground">No drafts found.</p>
            ) : (
              filteredDrafts.map((draft) => (
                <div
                  key={draft.id}
                  className={cn(
                    'relative flex items-start gap-2 rounded-xl border border-transparent bg-white px-3 py-2 text-sm shadow-sm transition',
                    draft.id === activeDraftId
                      ? 'border-primary-200 bg-primary-50/60'
                      : 'hover:border-slate-200'
                  )}
                >
                  <Link
                    href={`/articles/${draft.id}/edit`}
                    className="flex-1 space-y-1"
                  >
                    <p className="font-semibold text-foreground">
                      {draft.article_title || 'Untitled draft'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Updated {new Date(draft.updated_at).toLocaleDateString()}
                    </p>
                  </Link>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenMenuId((prev) => (prev === draft.id ? null : draft.id))
                    }
                    aria-label="Draft options"
                    className="mt-1 flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                  {openMenuId === draft.id ? (
                    <div className="absolute right-2 top-10 z-10 w-32 rounded-lg border border-border bg-white py-1 text-xs shadow-lg">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          onRename(draft);
                        }}
                        className="flex w-full px-3 py-2 text-left hover:bg-muted"
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          onDelete(draft);
                        }}
                        className="flex w-full px-3 py-2 text-left text-rose-600 hover:bg-rose-50"
                      >
                        Delete
                      </button>
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </>
      )}
    </aside>
  );
}
