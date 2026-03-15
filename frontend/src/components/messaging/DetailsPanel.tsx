'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import { ChevronDown, ShieldAlert, UserRound, VolumeX } from 'lucide-react';
import { normalizeImageSrc } from '@/lib/image-src';
import { cn } from '@/lib/utils';
import {
  extractLinkUrls,
  getOtherParticipant,
  MessagingConversation,
  MessagingMessage,
} from '@/components/messaging/model';

type DetailsPanelProps = {
  conversation: MessagingConversation | null;
  messages: MessagingMessage[];
  currentUserId: number | null;
  onClose: () => void;
};

export function DetailsPanel({
  conversation,
  messages,
  currentUserId,
  onClose,
}: DetailsPanelProps) {
  const [mediaOpen, setMediaOpen] = useState(true);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const otherParticipant = getOtherParticipant(conversation, currentUserId);
  const links = useMemo(() => extractLinkUrls(messages), [messages]);

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center justify-between">
          <p className="truncate text-sm font-semibold text-slate-900">
            {otherParticipant?.name || 'Conversation details'}
          </p>
          <button
            type="button"
            aria-label="Close details panel"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            <span aria-hidden>×</span>
          </button>
        </div>
      </div>

      {!conversation || !otherParticipant ? (
        <div className="flex h-full items-center justify-center p-4 text-center text-sm text-slate-500">
          Select a conversation to view profile and privacy details.
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
            <div className="mx-auto h-16 w-16 overflow-hidden rounded-full bg-slate-200">
              <Image
                src={normalizeImageSrc(otherParticipant.avatarUrl) || '/images/profile.png'}
                alt={otherParticipant.name}
                width={64}
                height={64}
                className="h-full w-full object-cover"
              />
            </div>
            <p className="mt-3 text-base font-semibold text-slate-900">
              {otherParticipant.name}
            </p>
            <p className="mt-1 text-sm text-slate-600">{otherParticipant.headline || 'Alumni community member'}</p>
          </div>

          <div className="mt-4 rounded-2xl border border-slate-200 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Quick actions
            </p>
            <div className="mt-3 grid gap-2">
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
              >
                <UserRound className="h-4 w-4" />
                View profile
              </button>
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
              >
                <VolumeX className="h-4 w-4" />
                Mute conversation
              </button>
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-50"
              >
                <ShieldAlert className="h-4 w-4" />
                Block or report
              </button>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-slate-200 p-3">
            <button
              type="button"
              className="flex w-full items-center justify-between text-left"
              onClick={() => setMediaOpen((current) => !current)}
            >
              <span className="text-sm font-semibold text-slate-900">
                Media, files and links
              </span>
              <ChevronDown
                className={cn(
                  'h-4 w-4 text-slate-500 transition',
                  mediaOpen ? 'rotate-180' : 'rotate-0'
                )}
              />
            </button>
            {mediaOpen ? (
              <div className="mt-3 space-y-2">
                {links.length === 0 ? (
                  <p className="text-sm text-slate-500">No shared links yet.</p>
                ) : (
                  links.slice(0, 8).map((url) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="block truncate rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-sky-700 hover:bg-slate-100"
                    >
                      {url}
                    </a>
                  ))
                )}
              </div>
            ) : null}
          </div>

          <div className="mt-4 rounded-2xl border border-slate-200 p-3">
            <button
              type="button"
              className="flex w-full items-center justify-between text-left"
              onClick={() => setPrivacyOpen((current) => !current)}
            >
              <span className="text-sm font-semibold text-slate-900">Privacy and support</span>
              <ChevronDown
                className={cn(
                  'h-4 w-4 text-slate-500 transition',
                  privacyOpen ? 'rotate-180' : 'rotate-0'
                )}
              />
            </button>
            {privacyOpen ? (
              <div className="mt-3 space-y-2 text-sm text-slate-600">
                <p>Manage message permissions, blocks, and conversation reports.</p>
                <button
                  type="button"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-left text-slate-700 hover:bg-slate-50"
                >
                  Go to privacy settings
                </button>
                <button
                  type="button"
                  className="w-full rounded-lg border border-rose-200 px-3 py-2 text-left text-rose-700 hover:bg-rose-50"
                >
                  Report this conversation
                </button>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
