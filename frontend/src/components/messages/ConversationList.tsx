'use client';

import Link from 'next/link';
import { ConversationSummary } from '@/lib/chat-types';

type ConversationListProps = {
  conversations: ConversationSummary[];
  activeConversationId?: string | null;
  hrefBuilder?: (_conversationId: string) => string;
  onSelect?: (_conversationId: string) => void;
  loading?: boolean;
};

const formatTimestamp = (value: string) =>
  new Date(value).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

const truncate = (text: string, maxLength = 80) =>
  text.length <= maxLength ? text : `${text.slice(0, maxLength - 1)}...`;

export function ConversationList({
  conversations,
  activeConversationId,
  hrefBuilder,
  onSelect,
  loading = false,
}: ConversationListProps) {
  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
        Loading conversations...
      </div>
    );
  }

  if (conversations.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
        No conversations yet.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {conversations.map((conversation) => {
        const isActive = activeConversationId === conversation.id;
        const lastMessage = conversation.last_message;
        const content = (
          <div
            className={`w-full rounded-xl border px-4 py-3 text-left transition ${
              isActive
                ? 'border-sky-300 bg-sky-50'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-slate-900">
                {conversation.other_user.display_name}
              </p>
              {conversation.unread_count > 0 ? (
                <span className="rounded-full bg-sky-600 px-2 py-0.5 text-xs font-semibold text-white">
                  {conversation.unread_count}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-slate-500">@{conversation.other_user.username}</p>
            <p className="mt-2 text-sm text-slate-700">
              {lastMessage ? truncate(lastMessage.body || 'Message removed') : 'No messages yet'}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {formatTimestamp(lastMessage?.created_at || conversation.updated_at)}
            </p>
          </div>
        );

        if (hrefBuilder) {
          return (
            <Link key={conversation.id} href={hrefBuilder(conversation.id)}>
              {content}
            </Link>
          );
        }

        return (
          <button
            key={conversation.id}
            type="button"
            onClick={() => onSelect?.(conversation.id)}
            className="block w-full"
          >
            {content}
          </button>
        );
      })}
    </div>
  );
}

