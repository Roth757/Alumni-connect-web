'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { MoreHorizontal, RefreshCcw, Search, SquarePen, X } from 'lucide-react';
import { normalizeImageSrc } from '@/lib/image-src';
import { cn } from '@/lib/utils';
import {
  formatConversationTimestamp,
  getNextConversationIndex,
  getUnreadBadgeLabel,
  MessagingConversation,
} from '@/components/messaging/model';

type ConversationFilter = 'all' | 'unread' | 'groups';

const filters: Array<{ label: string; value: ConversationFilter }> = [
  { label: 'All', value: 'all' },
  { label: 'Unread', value: 'unread' },
  { label: 'Groups', value: 'groups' },
];

const truncatePreview = (text: string, maxLength = 72) =>
  text.length <= maxLength ? text : `${text.slice(0, maxLength - 1)}...`;

export type ConversationContactOption = {
  id: number;
  name: string;
  username: string;
  avatarUrl: string;
  headline: string;
};

type ConversationListProps = {
  conversations: MessagingConversation[];
  currentUserId: number | null;
  activeConversationId: string | null;
  loading: boolean;
  error: string | null;
  contacts: ConversationContactOption[];
  loadingContacts: boolean;
  onRefresh: () => void;
  onSelectConversation: (_conversationId: string) => void;
  onStartConversation: (_userId: number) => Promise<void>;
};

export function ConversationList({
  conversations,
  currentUserId,
  activeConversationId,
  loading,
  error,
  contacts,
  loadingContacts,
  onRefresh,
  onSelectConversation,
  onStartConversation,
}: ConversationListProps) {
  const [filter, setFilter] = useState<ConversationFilter>('all');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(30);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [showNewChatPanel, setShowNewChatPanel] = useState(false);
  const [selectedContact, setSelectedContact] = useState('');
  const [isStartingChat, setIsStartingChat] = useState(false);

  const listRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef<Map<number, HTMLButtonElement | null>>(new Map());

  const filteredConversations = useMemo(() => {
    return conversations.filter((conversation) => {
      if (filter === 'unread' && conversation.unreadCount <= 0) {
        return false;
      }
      if (filter === 'groups' && conversation.type !== 'group') {
        return false;
      }

      const participantNames = conversation.participants
        .map((participant) => participant.name.toLowerCase())
        .join(' ');
      const participantUsernames = conversation.participants
        .map((participant) => participant.username.toLowerCase())
        .join(' ');
      const preview = conversation.lastMessage?.text.toLowerCase() || '';
      const normalizedQuery = query.trim().toLowerCase();
      if (!normalizedQuery) {
        return true;
      }

      return (
        participantNames.includes(normalizedQuery) ||
        participantUsernames.includes(normalizedQuery) ||
        preview.includes(normalizedQuery)
      );
    });
  }, [conversations, filter, query]);

  const visibleConversations = useMemo(
    () => filteredConversations.slice(0, visibleCount),
    [filteredConversations, visibleCount]
  );

  useEffect(() => {
    setVisibleCount(30);
  }, [filter, query, conversations]);

  useEffect(() => {
    if (!activeConversationId) {
      return;
    }

    const index = visibleConversations.findIndex(
      (conversation) => conversation.id === activeConversationId
    );
    if (index >= 0) {
      setFocusedIndex(index);
    }
  }, [activeConversationId, visibleConversations]);

  useEffect(() => {
    if (focusedIndex < 0) {
      return;
    }

    const target = rowRefs.current.get(focusedIndex);
    target?.scrollIntoView({ block: 'nearest' });
  }, [focusedIndex]);

  const handleScroll = () => {
    const listElement = listRef.current;
    if (!listElement) {
      return;
    }

    if (
      listElement.scrollHeight - listElement.scrollTop - listElement.clientHeight <
      120
    ) {
      setVisibleCount((current) =>
        Math.min(current + 20, filteredConversations.length)
      );
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (visibleConversations.length === 0) {
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 'down' : 'up';
      const nextIndex = getNextConversationIndex(
        focusedIndex,
        direction,
        visibleConversations.length
      );
      setFocusedIndex(nextIndex);
      return;
    }

    if (event.key === 'Enter' && focusedIndex >= 0) {
      event.preventDefault();
      const targetConversation = visibleConversations[focusedIndex];
      if (targetConversation) {
        onSelectConversation(targetConversation.id);
      }
    }
  };

  const startChat = async () => {
    if (!selectedContact || isStartingChat) {
      return;
    }

    setIsStartingChat(true);
    try {
      await onStartConversation(Number(selectedContact));
      setSelectedContact('');
      setShowNewChatPanel(false);
    } finally {
      setIsStartingChat(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold text-slate-900">Chats</h1>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Start a new chat"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              onClick={() => setShowNewChatPanel((current) => !current)}
            >
              {showNewChatPanel ? (
                <X className="h-4 w-4" />
              ) : (
                <SquarePen className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              aria-label="More chat actions"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </div>
        </div>

        <label htmlFor="messenger-search" className="sr-only">
          Search Messenger
        </label>
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="messenger-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search Messenger"
            className="h-10 w-full rounded-full border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-100"
          />
        </div>

        <div className="mt-3 flex items-center gap-2">
          {filters.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setFilter(item.value)}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-semibold transition',
                filter === item.value
                  ? 'bg-sky-100 text-sky-700'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              )}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            aria-label="Refresh conversations"
            className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            onClick={onRefresh}
          >
            <RefreshCcw className="h-4 w-4" />
          </button>
        </div>

        {showNewChatPanel ? (
          <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-sm font-semibold text-slate-900">Start a new chat</p>
            {loadingContacts ? (
              <p className="mt-2 text-sm text-slate-500">Loading connections...</p>
            ) : contacts.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">
                Connect with alumni first to start messaging.
              </p>
            ) : (
              <>
                <label htmlFor="new-chat-select" className="sr-only">
                  Select contact
                </label>
                <select
                  id="new-chat-select"
                  value={selectedContact}
                  onChange={(event) => setSelectedContact(event.target.value)}
                  className="mt-2 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-sky-300 focus:outline-none"
                >
                  <option value="">Select a connection</option>
                  {contacts.map((contact) => (
                    <option key={contact.id} value={contact.id}>
                      {contact.name} (@{contact.username})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="mt-2 inline-flex h-9 items-center justify-center rounded-lg bg-sky-600 px-3 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                  onClick={startChat}
                  disabled={!selectedContact || isStartingChat}
                >
                  {isStartingChat ? 'Starting...' : 'Start chat'}
                </button>
              </>
            )}
          </div>
        ) : null}
      </div>

      {error ? (
        <div className="mx-4 mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div
        ref={listRef}
        role="listbox"
        aria-label="Conversations"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-2 py-2 outline-none"
      >
        {loading ? (
          <div className="space-y-2 px-2 pt-2">
            {Array.from({ length: 8 }).map((_, index) => (
              <div
                key={`conversation-skeleton-${index + 1}`}
                className="h-16 animate-pulse rounded-xl bg-slate-100"
              />
            ))}
          </div>
        ) : null}

        {!loading && visibleConversations.length === 0 ? (
          <div className="mx-2 mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
            <p className="text-sm font-semibold text-slate-800">No conversations yet</p>
            <p className="mt-1 text-sm text-slate-600">
              Start a chat with your network to begin messaging.
            </p>
            <button
              type="button"
              className="mt-3 inline-flex h-9 items-center justify-center rounded-full bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700"
              onClick={() => setShowNewChatPanel(true)}
            >
              Start a new chat
            </button>
          </div>
        ) : null}

        {!loading && visibleConversations.length > 0 ? (
          <div className="space-y-1 px-2 pb-4">
            {visibleConversations.map((conversation, index) => {
              const otherParticipant =
                conversation.participants.find(
                  (participant) =>
                    currentUserId !== null && participant.id !== currentUserId
                ) || conversation.participants[0];
              const isActive = activeConversationId === conversation.id;
              const unreadLabel = getUnreadBadgeLabel(conversation.unreadCount);
              const hasUnread = conversation.unreadCount > 0;
              const previewText =
                conversation.lastMessage?.text || 'No messages yet. Say hello!';

              return (
                <button
                  key={conversation.id}
                  ref={(element) => {
                    rowRefs.current.set(index, element);
                  }}
                  data-testid={`conversation-row-${conversation.id}`}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left transition',
                    isActive
                      ? 'bg-sky-50 ring-1 ring-sky-200'
                      : 'hover:bg-slate-50 focus-visible:bg-slate-50',
                    focusedIndex === index
                      ? 'outline-none ring-2 ring-sky-200 ring-offset-1'
                      : 'outline-none'
                  )}
                  onClick={() => onSelectConversation(conversation.id)}
                >
                  <div className="relative mt-0.5 h-11 w-11 shrink-0 overflow-hidden rounded-full bg-slate-200">
                    <Image
                      src={normalizeImageSrc(otherParticipant?.avatarUrl) || '/images/profile.png'}
                      alt={otherParticipant?.name || 'Conversation avatar'}
                      fill
                      sizes="44px"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={cn(
                          'truncate text-sm text-slate-900',
                          hasUnread ? 'font-bold' : 'font-semibold'
                        )}
                      >
                        {otherParticipant?.name || 'Conversation'}
                      </p>
                      <span
                        className={cn(
                          'shrink-0 text-xs',
                          hasUnread ? 'font-semibold text-slate-800' : 'text-slate-500'
                        )}
                      >
                        {formatConversationTimestamp(
                          conversation.lastMessage?.createdAt || conversation.updatedAt
                        )}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <p
                        className={cn(
                          'min-w-0 flex-1 truncate text-sm',
                          hasUnread
                            ? 'font-semibold text-slate-800'
                            : 'text-slate-500'
                        )}
                      >
                        {truncatePreview(previewText)}
                      </p>
                      {hasUnread ? (
                        <span
                          data-testid={`conversation-unread-${conversation.id}`}
                          className="inline-flex min-w-5 items-center justify-center rounded-full bg-sky-600 px-1.5 py-0.5 text-[11px] font-semibold text-white"
                        >
                          {unreadLabel}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}
