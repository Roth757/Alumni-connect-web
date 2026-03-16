'use client';

import React, { useEffect, useRef } from 'react';
import Image from 'next/image';
import { Globe, Lock, MoreHorizontal, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ProfileLink } from '@/components/profile/profile-link';
import { getAvatarSrc } from '@/lib/identity';

const visibilityConfig = {
  public: { label: 'Public', icon: Globe },
  alumni: { label: 'Alumni', icon: Users },
  private: { label: 'Private', icon: Lock },
} as const;

type Visibility = keyof typeof visibilityConfig;

type PostHeaderProps = {
  authorName: string;
  authorUsername?: string | null;
  avatarUrl?: string | null;
  avatarVersion?: number | string | null;
  createdAt: string;
  visibility: Visibility;
  canEdit: boolean;
  canDelete: boolean;
  isMenuOpen: boolean;
  onMenuOpenChange: (_open: boolean) => void;
  showFollow?: boolean;
  onFollow?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onReport?: () => void;
  onHide?: () => void;
};

export function PostHeader({
  authorName,
  authorUsername,
  avatarUrl,
  avatarVersion,
  createdAt,
  visibility,
  canEdit,
  canDelete,
  isMenuOpen,
  onMenuOpenChange,
  showFollow = false,
  onFollow,
  onEdit,
  onDelete,
  onReport,
  onHide,
}: PostHeaderProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const timestamp = new Date(createdAt).toLocaleString();
  const config = visibilityConfig[visibility] || visibilityConfig.public;
  const Icon = config.icon;
  const showEdit = canEdit && Boolean(onEdit);
  const showDelete = canDelete && Boolean(onDelete);
  const showHide = !canEdit && Boolean(onHide);
  const showReport = !canEdit && Boolean(onReport);

  useEffect(() => {
    if (!isMenuOpen) {
      return;
    }
    const handleClickOutside = (event: MouseEvent) => {
      if (!menuRef.current) {
        return;
      }
      if (!menuRef.current.contains(event.target as Node)) {
        onMenuOpenChange(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onMenuOpenChange(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isMenuOpen, onMenuOpenChange]);

  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <ProfileLink
          username={authorUsername}
          className="relative h-10 w-10 overflow-hidden rounded-full border border-[#E5E7EB] bg-white"
          title={authorName}
        >
          <Image
            src={getAvatarSrc(avatarUrl, avatarVersion)}
            alt={authorName}
            fill
            sizes="40px"
            className="object-cover"
          />
        </ProfileLink>
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <ProfileLink
              username={authorUsername}
              className="text-sm font-semibold text-slate-900"
              title={authorName}
            >
              {authorName}
            </ProfileLink>
            {showFollow ? (
              <button
                type="button"
                onClick={onFollow}
                className="text-xs font-semibold text-primary-700 hover:text-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
                aria-label={`Follow ${authorName}`}
              >
                Follow
              </button>
            ) : null}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>{timestamp}</span>
            <span aria-hidden="true" className="h-1 w-1 rounded-full bg-slate-300" />
            <Icon className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span className="sr-only">{config.label} visibility</span>
          </div>
        </div>
      </div>

      <div className="relative" ref={menuRef}>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onMenuOpenChange(!isMenuOpen)}
          aria-expanded={isMenuOpen}
          aria-haspopup="menu"
          aria-label="Post options"
          className="h-8 w-8 text-slate-400 hover:bg-slate-100"
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
        {isMenuOpen ? (
          <div
            className={cn(
              'absolute right-0 z-10 mt-2 w-32 rounded-lg border border-[#E5E7EB] bg-white py-1 text-sm text-slate-700 shadow-[0_12px_28px_rgba(15,23,42,0.12)]'
            )}
            role="menu"
            aria-label="Post options menu"
          >
            {showEdit ? (
              <button
                type="button"
                onClick={() => {
                  onMenuOpenChange(false);
                  onEdit?.();
                }}
                className="flex w-full items-center px-3 py-2 text-left text-sm hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
                role="menuitem"
              >
                Edit
              </button>
            ) : null}
            {showDelete ? (
              <button
                type="button"
                onClick={() => {
                  onMenuOpenChange(false);
                  onDelete?.();
                }}
                className="flex w-full items-center px-3 py-2 text-left text-sm hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
                role="menuitem"
              >
                Delete
              </button>
            ) : null}
            {showHide ? (
              <button
                type="button"
                onClick={() => {
                  onMenuOpenChange(false);
                  onHide?.();
                }}
                className="flex w-full items-center px-3 py-2 text-left text-sm hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
                role="menuitem"
              >
                Hide
              </button>
            ) : null}
            {showReport ? (
              <button
                type="button"
                onClick={() => {
                  onMenuOpenChange(false);
                  onReport?.();
                }}
                className="flex w-full items-center px-3 py-2 text-left text-sm hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
                role="menuitem"
              >
                Report
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
