'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import {
  ChevronLeft,
  Info,
  Phone,
  Video,
} from 'lucide-react';
import { normalizeImageSrc } from '@/lib/image-src';
import { cn } from '@/lib/utils';
import { ChatComposer } from '@/components/messaging/ChatComposer';
import {
  buildMessageRows,
  formatMessageTimestamp,
  formatOutgoingStatus,
  getLastOutgoingMessageId,
  getOtherParticipant,
  MessagingConversation,
  MessagingMessage,
} from '@/components/messaging/model';

type ChatThreadProps = {
  conversation: MessagingConversation | null;
  messages: MessagingMessage[];
  currentUserId: number | null;
  loading: boolean;
  loadingOlder: boolean;
  hasMoreOlder: boolean;
  error: string | null;
  socketConnected: boolean;
  typing: boolean;
  detailsOpen: boolean;
  composerValue: string;
  sendScrollKey: number;
  onBack?: () => void;
  onToggleDetails: () => void;
  onLoadOlder: () => Promise<void>;
  onSendMessage: () => void;
  onComposerChange: (_value: string) => void;
  onTypingStart: () => void;
  onTypingStop: () => void;
  onBottomStateChange: (_isAtBottom: boolean) => void;
};

const urlRegex = /(https?:\/\/[^\s]+)/gi;

const renderMessageBody = (body: string) => {
  const parts = body.split(urlRegex);
  return parts.map((part, index) => {
    if (/^https?:\/\/\S+$/i.test(part)) {
      return (
        <a
          key={`${part}-${index + 1}`}
          href={part}
          target="_blank"
          rel="noreferrer"
          className="underline decoration-1 underline-offset-2"
        >
          {part}
        </a>
      );
    }

    return <span key={`${part}-${index + 1}`}>{part}</span>;
  });
};

export function ChatThread({
  conversation,
  messages,
  currentUserId,
  loading,
  loadingOlder,
  hasMoreOlder,
  error,
  socketConnected,
  typing,
  detailsOpen,
  composerValue,
  sendScrollKey,
  onBack,
  onToggleDetails,
  onLoadOlder,
  onSendMessage,
  onComposerChange,
  onTypingStart,
  onTypingStop,
  onBottomStateChange,
}: ChatThreadProps) {
  const messageContainerRef = useRef<HTMLDivElement | null>(null);
  const isAtBottomRef = useRef(true);
  const prevMessageLengthRef = useRef(0);
  const loadingOlderRef = useRef(false);
  const [newMessageIndicatorCount, setNewMessageIndicatorCount] = useState(0);

  const otherParticipant = getOtherParticipant(conversation, currentUserId);

  const rows = useMemo(
    () => buildMessageRows(messages, currentUserId),
    [messages, currentUserId]
  );

  const lastOutgoingMessageId = useMemo(
    () => getLastOutgoingMessageId(messages, currentUserId),
    [messages, currentUserId]
  );

  const scrollToBottom = useCallback(() => {
    const container = messageContainerRef.current;
    if (!container) {
      return;
    }
    container.scrollTop = container.scrollHeight;
    isAtBottomRef.current = true;
    onBottomStateChange(true);
    setNewMessageIndicatorCount(0);
  }, [onBottomStateChange]);

  useEffect(() => {
    setNewMessageIndicatorCount(0);
    prevMessageLengthRef.current = 0;
    scrollToBottom();
  }, [conversation?.id, scrollToBottom]);

  useEffect(() => {
    if (sendScrollKey <= 0) {
      return;
    }
    scrollToBottom();
  }, [sendScrollKey, scrollToBottom]);

  useEffect(() => {
    const container = messageContainerRef.current;
    if (!container) {
      return;
    }

    const previousLength = prevMessageLengthRef.current;
    const appendedCount = messages.length - previousLength;

    if (previousLength === 0 || isAtBottomRef.current) {
      container.scrollTop = container.scrollHeight;
      isAtBottomRef.current = true;
      setNewMessageIndicatorCount(0);
      onBottomStateChange(true);
    } else if (appendedCount > 0 && !loadingOlderRef.current) {
      setNewMessageIndicatorCount((count) => count + appendedCount);
    }

    prevMessageLengthRef.current = messages.length;
  }, [messages, onBottomStateChange]);

  const handleScroll = async () => {
    const container = messageContainerRef.current;
    if (!container) {
      return;
    }

    const atBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight < 40;
    if (isAtBottomRef.current !== atBottom) {
      isAtBottomRef.current = atBottom;
      onBottomStateChange(atBottom);
      if (atBottom) {
        setNewMessageIndicatorCount(0);
      }
    }

    if (
      container.scrollTop < 80 &&
      hasMoreOlder &&
      !loadingOlder &&
      !loadingOlderRef.current
    ) {
      loadingOlderRef.current = true;
      const previousHeight = container.scrollHeight;
      const previousTop = container.scrollTop;

      await onLoadOlder();

      requestAnimationFrame(() => {
        const current = messageContainerRef.current;
        if (!current) {
          loadingOlderRef.current = false;
          return;
        }
        const nextHeight = current.scrollHeight;
        current.scrollTop = nextHeight - previousHeight + previousTop;
        loadingOlderRef.current = false;
      });
    }
  };

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {onBack ? (
              <button
                type="button"
                aria-label="Back to conversations"
                onClick={onBack}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            ) : null}

            {conversation && otherParticipant ? (
              <>
                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-slate-200">
                  <Image
                    src={normalizeImageSrc(otherParticipant.avatarUrl) || '/images/profile.png'}
                    alt={otherParticipant.name}
                    width={40}
                    height={40}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {otherParticipant.name}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {typing
                      ? 'Typing...'
                      : socketConnected
                        ? 'Connected'
                        : 'Reconnecting...'}
                  </p>
                </div>
              </>
            ) : (
              <div>
                <p className="text-sm font-semibold text-slate-900">Messages</p>
                <p className="text-xs text-slate-500">Open a conversation to start a chat.</p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Start voice call"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100"
              disabled={!conversation}
            >
              <Phone className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Start video call"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100"
              disabled={!conversation}
            >
              <Video className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Toggle conversation details"
              aria-pressed={detailsOpen}
              onClick={onToggleDetails}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100"
              disabled={!conversation}
            >
              <Info className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {error ? (
        <div className="mx-4 mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="relative flex-1 overflow-hidden">
        <div
          ref={messageContainerRef}
          onScroll={handleScroll}
          aria-label="Message list"
          className="h-full overflow-y-auto px-4 py-4"
        >
          {loading && conversation ? (
            <div className="space-y-3">
              {Array.from({ length: 8 }).map((_, index) => (
                <div
                  key={`message-skeleton-${index + 1}`}
                  className={cn(
                    'h-10 animate-pulse rounded-2xl bg-slate-100',
                    index % 2 === 0 ? 'w-2/3' : 'ml-auto w-1/2'
                  )}
                />
              ))}
            </div>
          ) : null}

          {!loading && !conversation ? (
            <div className="flex h-full items-center justify-center">
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                <p className="text-base font-semibold text-slate-900">
                  Open a conversation to start a chat.
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  Pick a conversation on the left and messages will appear here.
                </p>
              </div>
            </div>
          ) : null}

          {!loading && conversation && rows.length === 0 ? (
            <div className="flex h-full items-center justify-center">
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                <p className="text-base font-semibold text-slate-900">No messages yet</p>
                <p className="mt-1 text-sm text-slate-600">
                  Send a message to start the conversation.
                </p>
              </div>
            </div>
          ) : null}

          {!loading && conversation && rows.length > 0 ? (
            <div className="space-y-1 pb-2">
              {loadingOlder ? (
                <p className="pb-2 text-center text-xs text-slate-500">
                  Loading older messages...
                </p>
              ) : null}

              {rows.map((row) => {
                if (row.type === 'day') {
                  return (
                    <div key={row.key} className="my-4 flex justify-center">
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500">
                        {row.label}
                      </span>
                    </div>
                  );
                }

                const timestamp = formatMessageTimestamp(row.message.created_at);
                const showStatus =
                  row.mine &&
                  row.isGroupEnd &&
                  row.message.id === lastOutgoingMessageId;

                return (
                  <div
                    key={row.key}
                    className={cn('flex gap-2', row.mine ? 'justify-end' : 'justify-start')}
                  >
                    {!row.mine ? (
                      <div className="w-8 shrink-0">
                        {row.showAvatar ? (
                          <div className="h-8 w-8 overflow-hidden rounded-full bg-slate-200">
                            <Image
                              src={normalizeImageSrc(otherParticipant?.avatarUrl) || '/images/profile.png'}
                              alt={otherParticipant?.name || 'Sender avatar'}
                              width={32}
                              height={32}
                              className="h-full w-full object-cover"
                            />
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    <div
                      className={cn(
                        'max-w-[78%]',
                        row.mine ? 'items-end' : 'items-start'
                      )}
                    >
                      <div
                        className={cn(
                          'px-3 py-2 text-sm leading-relaxed',
                          row.mine
                            ? 'bg-sky-600 text-white'
                            : 'bg-slate-100 text-slate-900',
                          row.mine
                            ? row.isGroupStart
                              ? 'rounded-tl-2xl rounded-tr-2xl rounded-bl-2xl'
                              : 'rounded-tl-2xl rounded-tr-lg rounded-bl-2xl'
                            : row.isGroupStart
                              ? 'rounded-tr-2xl rounded-tl-2xl rounded-br-2xl'
                              : 'rounded-tr-2xl rounded-tl-lg rounded-br-2xl'
                        )}
                      >
                        <p className="whitespace-pre-wrap break-words">
                          {renderMessageBody(
                            row.message.deleted_at
                              ? 'Message removed by moderation.'
                              : row.message.body
                          )}
                        </p>
                        {row.message.attachments && row.message.attachments.length > 0 ? (
                          <div className="mt-2 space-y-1">
                            {row.message.attachments.map((attachment) => (
                              <div
                                key={attachment.id}
                                className={cn(
                                  'rounded-lg border px-2 py-1 text-xs',
                                  row.mine
                                    ? 'border-sky-300/50 bg-sky-500/30 text-sky-50'
                                    : 'border-slate-300 bg-white text-slate-700'
                                )}
                              >
                                {attachment.name}
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>

                      {row.isGroupEnd ? (
                        <p
                          className={cn(
                            'mt-1 text-[11px]',
                            row.mine ? 'text-right text-slate-500' : 'text-slate-500'
                          )}
                        >
                          {timestamp}
                          {showStatus ? ` · ${formatOutgoingStatus(row.message)}` : ''}
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>

        {newMessageIndicatorCount > 0 && conversation ? (
          <button
            type="button"
            onClick={scrollToBottom}
            className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-sky-600 px-3 py-1 text-xs font-semibold text-white shadow"
          >
            {newMessageIndicatorCount} new messages
          </button>
        ) : null}
      </div>

      <ChatComposer
        value={composerValue}
        onChange={onComposerChange}
        onSend={onSendMessage}
        disabled={!conversation}
        onTypingStart={onTypingStart}
        onTypingStop={onTypingStop}
      />
    </div>
  );
}
