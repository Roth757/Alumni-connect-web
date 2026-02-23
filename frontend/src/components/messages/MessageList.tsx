'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChatMessage } from '@/lib/chat-types';

type MessageListProps = {
  messages: ChatMessage[];
  currentUserId: number;
  hasMore: boolean;
  loadingOlder: boolean;
  onLoadOlder: () => Promise<void>;
  onBottomStateChange?: (_isAtBottom: boolean) => void;
};

const dayLabel = (value: string) =>
  new Date(value).toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

const timeLabel = (value: string) =>
  new Date(value).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

const statusLabel = (status: ChatMessage['status']) => {
  if (status === 'read') {
    return 'Seen';
  }
  if (status === 'delivered') {
    return 'Delivered';
  }
  return 'Sent';
};

export function MessageList({
  messages,
  currentUserId,
  hasMore,
  loadingOlder,
  onLoadOlder,
  onBottomStateChange,
}: MessageListProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prevLengthRef = useRef(0);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [newIndicatorCount, setNewIndicatorCount] = useState(0);

  const grouped = useMemo(() => {
    const output: Array<{ key: string; isSeparator: boolean; message?: ChatMessage; label?: string }> = [];
    let lastDay: string | null = null;
    for (const message of messages) {
      const currentDay = new Date(message.created_at).toDateString();
      if (currentDay !== lastDay) {
        output.push({
          key: `day-${currentDay}`,
          isSeparator: true,
          label: dayLabel(message.created_at),
        });
        lastDay = currentDay;
      }
      output.push({
        key: `msg-${message.id}`,
        isSeparator: false,
        message,
      });
    }
    return output;
  }, [messages]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) {
      return;
    }
    const previousLength = prevLengthRef.current;
    const appendedCount = messages.length - previousLength;
    const atBottomNow =
      element.scrollHeight - element.scrollTop - element.clientHeight < 48;
    if (previousLength === 0 || atBottomNow) {
      element.scrollTop = element.scrollHeight;
      setIsAtBottom(true);
      setNewIndicatorCount(0);
      onBottomStateChange?.(true);
    } else if (appendedCount > 0) {
      setNewIndicatorCount((current) => current + appendedCount);
    }
    prevLengthRef.current = messages.length;
  }, [messages, onBottomStateChange]);

  const onScroll = async () => {
    const element = containerRef.current;
    if (!element) {
      return;
    }
    const atBottomNow =
      element.scrollHeight - element.scrollTop - element.clientHeight < 48;
    if (atBottomNow !== isAtBottom) {
      setIsAtBottom(atBottomNow);
      onBottomStateChange?.(atBottomNow);
      if (atBottomNow) {
        setNewIndicatorCount(0);
      }
    }

    if (element.scrollTop < 80 && hasMore && !loadingOlder) {
      const previousHeight = element.scrollHeight;
      const previousTop = element.scrollTop;
      await onLoadOlder();
      requestAnimationFrame(() => {
        if (!containerRef.current) {
          return;
        }
        const nextHeight = containerRef.current.scrollHeight;
        containerRef.current.scrollTop = nextHeight - previousHeight + previousTop;
      });
    }
  };

  const jumpToLatest = () => {
    const element = containerRef.current;
    if (!element) {
      return;
    }
    element.scrollTop = element.scrollHeight;
    setIsAtBottom(true);
    setNewIndicatorCount(0);
    onBottomStateChange?.(true);
  };

  return (
    <div className="relative rounded-xl border border-slate-200 bg-white">
      <div
        ref={containerRef}
        onScroll={onScroll}
        className="h-[55vh] overflow-y-auto px-4 py-4"
      >
        {loadingOlder ? (
          <p className="mb-3 text-center text-xs text-slate-500">Loading older messages...</p>
        ) : null}
        {grouped.length === 0 ? (
          <p className="text-center text-sm text-slate-500">No messages yet.</p>
        ) : null}
        <div className="space-y-3">
          {grouped.map((item) => {
            if (item.isSeparator) {
              return (
                <div key={item.key} className="flex justify-center">
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-500">
                    {item.label}
                  </span>
                </div>
              );
            }
            const message = item.message!;
            const mine = message.sender_id === currentUserId;
            return (
              <div
                key={item.key}
                className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${
                    mine
                      ? 'bg-sky-600 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-900'
                  }`}
                >
                  <p>{message.deleted_at ? 'Message removed by moderator.' : message.body}</p>
                  <div
                    className={`mt-1 flex items-center justify-end gap-2 text-[11px] ${
                      mine ? 'text-sky-100' : 'text-slate-500'
                    }`}
                  >
                    <span>{timeLabel(message.created_at)}</span>
                    {mine ? <span>{statusLabel(message.status)}</span> : null}
                    {message.optimistic ? <span>Pending</span> : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {!isAtBottom && newIndicatorCount > 0 ? (
        <button
          type="button"
          className="absolute bottom-4 right-4 rounded-full bg-sky-600 px-3 py-1 text-xs font-semibold text-white"
          onClick={jumpToLatest}
        >
          {newIndicatorCount} new
        </button>
      ) : null}
    </div>
  );
}

