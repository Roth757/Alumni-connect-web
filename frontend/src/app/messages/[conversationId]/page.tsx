'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { useParams, useRouter } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { ChatHeader } from '@/components/messages/ChatHeader';
import { ConversationList } from '@/components/messages/ConversationList';
import { MessageComposer } from '@/components/messages/MessageComposer';
import { MessageList } from '@/components/messages/MessageList';
import { chatApi } from '@/lib/chat-api';
import {
  ChatMessage,
  ConversationMessagesResponse,
  ConversationSummary,
  MeResponse,
} from '@/lib/chat-types';

const DEFAULT_CHAT_WS_BASE_URL = 'wss://connect.baptistnha.uk/ws/chat';

const normalizeChatWsBaseUrl = (rawUrl: string) => {
  const withWsProtocol = rawUrl
    .replace(/^https:\/\//, 'wss://')
    .replace(/^http:\/\//, 'ws://')
    .replace(/\/$/, '');
  return withWsProtocol.endsWith('/ws/chat')
    ? withWsProtocol
    : `${withWsProtocol}/ws/chat`;
};

const WS_BASE_URL = normalizeChatWsBaseUrl(
  process.env.NEXT_PUBLIC_CHAT_WS_URL ||
    process.env.NEXT_PUBLIC_WS_URL ||
    DEFAULT_CHAT_WS_BASE_URL
);

const parseTimestamp = (value: string) => new Date(value).getTime();

const sortMessagesAsc = (items: ChatMessage[]) =>
  [...items].sort((a, b) => {
    const tsA = parseTimestamp(a.created_at);
    const tsB = parseTimestamp(b.created_at);
    if (tsA !== tsB) {
      return tsA - tsB;
    }
    const idA = typeof a.id === 'number' ? a.id : Number.MAX_SAFE_INTEGER;
    const idB = typeof b.id === 'number' ? b.id : Number.MAX_SAFE_INTEGER;
    return idA - idB;
  });

export default function ConversationPage() {
  const params = useParams<{ conversationId: string }>();
  const router = useRouter();
  const conversationId = params.conversationId;

  const [me, setMe] = useState<MeResponse | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [composer, setComposer] = useState('');
  const [typing, setTyping] = useState(false);
  const [error, setError] = useState('');
  const [socketConnected, setSocketConnected] = useState(false);
  const [isAtBottom, setIsAtBottom] = useState(true);

  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const shouldReconnectRef = useRef(true);
  const queueRef = useRef<Array<Record<string, unknown>>>([]);
  const lastReadMessageIdRef = useRef<number | null>(null);

  const activeConversation = useMemo(
    () => conversations.find((item) => item.id === conversationId) || null,
    [conversationId, conversations]
  );
  const otherUser = activeConversation?.other_user || null;

  const loadMe = useCallback(async () => {
    const response = await chatApi.get<MeResponse>('/me');
    setMe(response.data);
  }, []);

  const loadConversations = useCallback(async () => {
    const response = await chatApi.get<ConversationSummary[]>('/conversations');
    setConversations(response.data);
    if (response.data.length > 0 && !response.data.some((item) => item.id === conversationId)) {
      router.replace(`/messages/${response.data[0].id}`);
    }
  }, [conversationId, router]);

  const loadInitialMessages = useCallback(async () => {
    setLoadingInitial(true);
    try {
      const response = await chatApi.get<ConversationMessagesResponse>(
        `/conversations/${conversationId}/messages`,
        { params: { limit: 30 } }
      );
      const descending = response.data.results || [];
      setMessages(sortMessagesAsc(descending));
      setNextCursor(response.data.next_cursor);
      setError('');
    } catch (err) {
      let message = 'Unable to load messages.';
      if (axios.isAxiosError(err)) {
        message = err.response?.data?.detail || message;
      }
      setError(message);
    } finally {
      setLoadingInitial(false);
    }
  }, [conversationId]);

  const loadOlderMessages = useCallback(async () => {
    if (!nextCursor || loadingOlder) {
      return;
    }
    setLoadingOlder(true);
    try {
      const response = await chatApi.get<ConversationMessagesResponse>(
        `/conversations/${conversationId}/messages`,
        { params: { cursor: nextCursor, limit: 30 } }
      );
      const olderBatch = sortMessagesAsc(response.data.results || []);
      setMessages((current) => sortMessagesAsc([...olderBatch, ...current]));
      setNextCursor(response.data.next_cursor);
    } finally {
      setLoadingOlder(false);
    }
  }, [conversationId, loadingOlder, nextCursor]);

  const mergeIncomingMessage = useCallback((incoming: ChatMessage) => {
    setMessages((current) => {
      const byServerId = current.find((item) => item.id === incoming.id);
      if (byServerId) {
        return sortMessagesAsc(
          current.map((item) =>
            item.id === incoming.id ? { ...incoming, optimistic: false } : item
          )
        );
      }
      const byClientId = incoming.client_msg_id
        ? current.find((item) => item.client_msg_id === incoming.client_msg_id)
        : null;
      if (byClientId) {
        return sortMessagesAsc(
          current.map((item) =>
            item.client_msg_id === incoming.client_msg_id
              ? { ...incoming, optimistic: false }
              : item
          )
        );
      }
      return sortMessagesAsc([...current, { ...incoming, optimistic: false }]);
    });
  }, []);

  const sendSocketEvent = useCallback((payload: Record<string, unknown>) => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      queueRef.current.push(payload);
      return;
    }
    socket.send(JSON.stringify(payload));
  }, []);

  useEffect(() => {
    if (!conversationId) {
      return;
    }
    Promise.all([loadMe(), loadConversations(), loadInitialMessages()]).catch((err) => {
      let message = 'Unable to load conversation.';
      if (axios.isAxiosError(err)) {
        message = err.response?.data?.detail || message;
      }
      setError(message);
      setLoadingInitial(false);
    });
  }, [conversationId, loadConversations, loadInitialMessages, loadMe]);

  useEffect(() => {
    const token =
      typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
    if (!token || !conversationId) {
      return;
    }

    shouldReconnectRef.current = true;
    const clearReconnectTimer = () => {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    };

    const closeSocket = () => {
      clearReconnectTimer();
      const socket = socketRef.current;
      if (
        socket &&
        (socket.readyState === WebSocket.OPEN ||
          socket.readyState === WebSocket.CONNECTING)
      ) {
        socket.close(1000, 'Navigation');
      }
      socketRef.current = null;
      setSocketConnected(false);
    };

    const connect = () => {
      if (!shouldReconnectRef.current || document.visibilityState === 'hidden') {
        return;
      }
      const ws = new WebSocket(`${WS_BASE_URL}/${conversationId}/?token=${token}`);
      socketRef.current = ws;

      ws.onopen = () => {
        reconnectAttemptRef.current = 0;
        setSocketConnected(true);
        const queued = [...queueRef.current];
        queueRef.current = [];
        queued.forEach((item) => ws.send(JSON.stringify(item)));
      };

      ws.onmessage = (event) => {
        const payload = JSON.parse(event.data) as {
          event: string;
          message?: ChatMessage;
          message_id?: number;
          reader_id?: number;
          user_id?: number;
          client_msg_id?: string;
          detail?: string;
        };
        if (payload.event === 'message.new' && payload.message) {
          mergeIncomingMessage(payload.message);
          loadConversations();
          return;
        }
        if (payload.event === 'message.ack' && payload.message && payload.client_msg_id) {
          setMessages((current) =>
            sortMessagesAsc(
              current.map((item) =>
                item.client_msg_id === payload.client_msg_id
                  ? { ...payload.message!, optimistic: false }
                  : item
              )
            )
          );
          loadConversations();
          return;
        }
        if (payload.event === 'message.read' && payload.message_id && payload.reader_id) {
          if (me && payload.reader_id !== me.profile.id) {
            setMessages((current) =>
              current.map((item) => {
                if (item.sender_id !== me.profile.id || typeof item.id !== 'number') {
                  return item;
                }
                if (item.id <= payload.message_id!) {
                  return {
                    ...item,
                    status: 'read',
                    read_at: new Date().toISOString(),
                  };
                }
                return item;
              })
            );
            loadConversations();
          }
          return;
        }
        if (payload.event === 'typing.start' && payload.user_id === otherUser?.id) {
          setTyping(true);
          return;
        }
        if (payload.event === 'typing.stop' && payload.user_id === otherUser?.id) {
          setTyping(false);
          return;
        }
        if (payload.event === 'error' && payload.detail) {
          setError(payload.detail);
        }
      };

      ws.onclose = () => {
        setSocketConnected(false);
        socketRef.current = null;
        if (!shouldReconnectRef.current) {
          return;
        }
        reconnectAttemptRef.current += 1;
        const waitMs = Math.min(1000 * 2 ** reconnectAttemptRef.current, 10000);
        reconnectTimerRef.current = setTimeout(connect, waitMs);
      };
    };

    const handlePageHide = () => {
      shouldReconnectRef.current = false;
      closeSocket();
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) {
        return;
      }
      shouldReconnectRef.current = true;
      connect();
    };

    connect();
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      shouldReconnectRef.current = false;
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
      closeSocket();
    };
  }, [conversationId, loadConversations, me, mergeIncomingMessage, otherUser?.id]);

  useEffect(() => {
    if (!me || !isAtBottom || messages.length === 0) {
      return;
    }
    const latestIncoming = [...messages]
      .reverse()
      .find((item) => item.sender_id !== me.profile.id && typeof item.id === 'number');
    if (!latestIncoming || typeof latestIncoming.id !== 'number') {
      return;
    }
    if (lastReadMessageIdRef.current === latestIncoming.id) {
      return;
    }
    lastReadMessageIdRef.current = latestIncoming.id;
    sendSocketEvent({ event: 'message.read', message_id: latestIncoming.id });
    chatApi
      .post(`/conversations/${conversationId}/read`, { message_id: latestIncoming.id })
      .catch(() => undefined);
  }, [conversationId, isAtBottom, me, messages, sendSocketEvent]);

  const handleSend = () => {
    if (!me || !composer.trim()) {
      return;
    }
    const clientMsgId = crypto.randomUUID();
    const optimisticMessage: ChatMessage = {
      id: `temp-${clientMsgId}`,
      conversation_id: conversationId,
      sender_id: me.profile.id,
      body: composer.trim(),
      client_msg_id: clientMsgId,
      status: 'sent',
      delivered_at: null,
      read_at: null,
      deleted_at: null,
      created_at: new Date().toISOString(),
      optimistic: true,
    };
    setMessages((current) => sortMessagesAsc([...current, optimisticMessage]));
    setComposer('');
    sendSocketEvent({
      event: 'message.new',
      client_msg_id: clientMsgId,
      body: optimisticMessage.body,
    });
  };

  const handleTypingStart = () => {
    sendSocketEvent({ event: 'typing.start' });
  };

  const handleTypingStop = () => {
    sendSocketEvent({ event: 'typing.stop' });
  };

  return (
    <AppShell title="Chat">
      <DashboardLayout
        rightSidebar={
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-700">Conversations</h2>
            <ConversationList
              conversations={conversations}
              activeConversationId={conversationId}
              onSelect={(targetConversationId) => router.push(`/messages/${targetConversationId}`)}
            />
          </section>
        }
      >
        <section className="space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <h1 className="text-xl font-semibold text-slate-900">Conversation</h1>
              <p className="text-sm text-slate-600">
                {socketConnected ? 'Realtime connected' : 'Reconnecting...'}
              </p>
            </div>
          </div>

          {error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              {error}
            </div>
          ) : null}

          <ChatHeader user={otherUser} typing={typing} />

          {loadingInitial ? (
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
              Loading conversation...
            </div>
          ) : (
            <MessageList
              messages={messages}
              currentUserId={me?.profile.id || -1}
              hasMore={Boolean(nextCursor)}
              loadingOlder={loadingOlder}
              onLoadOlder={loadOlderMessages}
              onBottomStateChange={(bottom) => setIsAtBottom(bottom)}
            />
          )}

          <MessageComposer
            value={composer}
            onChange={setComposer}
            onSend={handleSend}
            disabled={!me}
            onTypingStart={handleTypingStart}
            onTypingStop={handleTypingStop}
          />
        </section>
      </DashboardLayout>
    </AppShell>
  );
}
