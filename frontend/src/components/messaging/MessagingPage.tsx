'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { ChatThread } from '@/components/messaging/ChatThread';
import {
  ConversationContactOption,
  ConversationList,
} from '@/components/messaging/ConversationList';
import { DetailsPanel } from '@/components/messaging/DetailsPanel';
import { MessagingLayout } from '@/components/messaging/MessagingLayout';
import {
  createOptimisticMessage,
  markConversationRead,
  mergeServerMessages,
  MessagingMessage,
  sortMessagesAsc,
  toMessagingConversation,
  toMessagingMessage,
  updateConversationFromMessage,
  upsertIncomingMessage,
} from '@/components/messaging/model';
import { useMediaQuery } from '@/components/messaging/use-media-query';
import { chatApi } from '@/lib/chat-api';
import {
  ChatMessage,
  ConversationMessagesResponse,
  ConversationSummary,
  MeResponse,
} from '@/lib/chat-types';
import { getAvatarSrc } from '@/lib/identity';

type MessagingPageProps = {
  conversationId?: string | null;
};

type ConnectionItem = {
  connection_id: number;
  connected_at: string;
  user: {
    id: number;
    username: string;
    display_name: string;
    avatar_url: string;
    program: string;
    current_occupation: string;
  };
};

type MessageCacheEntry = {
  messages: MessagingMessage[];
  nextCursor: string | null;
};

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

const cachedConversationState: {
  me: MeResponse | null;
  conversations: ConversationSummary[];
} = {
  me: null,
  conversations: [],
};

const cachedMessagesByConversation = new Map<string, MessageCacheEntry>();

const parseAxiosError = (error: unknown, fallback: string) => {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.detail || fallback;
  }
  return fallback;
};

const mergeConversation = (
  currentConversations: ConversationSummary[],
  incomingConversation: ConversationSummary
) => {
  const existingIndex = currentConversations.findIndex(
    (conversation) => conversation.id === incomingConversation.id
  );

  if (existingIndex < 0) {
    return [incomingConversation, ...currentConversations];
  }

  const nextConversations = [...currentConversations];
  nextConversations.splice(existingIndex, 1);
  nextConversations.unshift(incomingConversation);
  return nextConversations;
};

const getCacheForConversation = (conversationId: string) =>
  cachedMessagesByConversation.get(conversationId);

const setConversationCache = (
  conversationId: string,
  messages: MessagingMessage[],
  nextCursor: string | null
) => {
  cachedMessagesByConversation.set(conversationId, {
    messages,
    nextCursor,
  });
};

export function MessagingPage({ conversationId: propConversationId }: MessagingPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const conversationId = propConversationId || null;
  const requestedUserId = searchParams.get('userId');

  const isTabletUp = useMediaQuery('(min-width: 900px)');
  const isWideDesktop = useMediaQuery('(min-width: 1200px)');

  const [me, setMe] = useState<MeResponse | null>(cachedConversationState.me);
  const [conversations, setConversations] = useState<ConversationSummary[]>(
    cachedConversationState.conversations
  );
  const [connections, setConnections] = useState<ConnectionItem[]>([]);

  const [messages, setMessages] = useState<MessagingMessage[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);

  const [loadingConversations, setLoadingConversations] = useState(
    cachedConversationState.conversations.length === 0
  );
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingOlderMessages, setLoadingOlderMessages] = useState(false);
  const [loadingConnections, setLoadingConnections] = useState(true);

  const [conversationError, setConversationError] = useState<string | null>(null);
  const [messageError, setMessageError] = useState<string | null>(null);

  const [composerValue, setComposerValue] = useState('');
  const [socketConnected, setSocketConnected] = useState(false);
  const [typing, setTyping] = useState(false);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [sendScrollKey, setSendScrollKey] = useState(0);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const activeConversationSummary = useMemo(
    () => conversations.find((conversation) => conversation.id === conversationId) || null,
    [conversationId, conversations]
  );

  const activeConversation = useMemo(
    () =>
      activeConversationSummary
        ? toMessagingConversation(activeConversationSummary, me)
        : null,
    [activeConversationSummary, me]
  );

  const mappedConversations = useMemo(
    () => conversations.map((conversation) => toMessagingConversation(conversation, me)),
    [conversations, me]
  );

  const contactOptions = useMemo<ConversationContactOption[]>(
    () =>
      connections.map((connection) => ({
        id: connection.user.id,
        name: connection.user.display_name,
        username: connection.user.username,
        avatarUrl: getAvatarSrc(connection.user.avatar_url),
        headline:
          connection.user.current_occupation || connection.user.program || 'Alumni community member',
      })),
    [connections]
  );

  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const shouldReconnectRef = useRef(false);
  const queueRef = useRef<Array<Record<string, unknown>>>([]);
  const processedUserQueryRef = useRef<string | null>(null);
  const lastReadMessageIdRef = useRef<number | null>(null);
  const nextCursorRef = useRef<string | null>(nextCursor);
  const pollingFailuresRef = useRef(0);
  const activeConversationIdRef = useRef<string | null>(conversationId);

  useEffect(() => {
    nextCursorRef.current = nextCursor;
  }, [nextCursor]);

  useEffect(() => {
    activeConversationIdRef.current = conversationId;
  }, [conversationId]);

  useEffect(() => {
    if (!conversationId) {
      setDetailsOpen(false);
      return;
    }

    setDetailsOpen(isWideDesktop);
  }, [conversationId, isWideDesktop]);

  const sendSocketEvent = useCallback((payload: Record<string, unknown>) => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      queueRef.current.push(payload);
      return;
    }

    socket.send(JSON.stringify(payload));
  }, []);

  const loadMe = useCallback(async () => {
    const response = await chatApi.get<MeResponse>('/me');
    setMe(response.data);
    cachedConversationState.me = response.data;
    return response.data;
  }, []);

  const refreshConversations = useCallback(async () => {
    const response = await chatApi.get<ConversationSummary[]>('/conversations');
    const sorted = [...response.data].sort(
      (left, right) =>
        new Date(right.updated_at).getTime() - new Date(left.updated_at).getTime()
    );
    setConversations(sorted);
    cachedConversationState.conversations = sorted;
    return sorted;
  }, []);

  const refreshConnections = useCallback(async () => {
    const response = await chatApi.get<ConnectionItem[]>('/connections');
    setConnections(response.data);
  }, []);

  const loadInitialMessages = useCallback(
    async (targetConversationId: string) => {
      const cachedEntry = getCacheForConversation(targetConversationId);
      if (cachedEntry) {
        setMessages(cachedEntry.messages);
        setNextCursor(cachedEntry.nextCursor);
      }

      if (!cachedEntry) {
        setLoadingMessages(true);
      }

      try {
        const response = await chatApi.get<ConversationMessagesResponse>(
          `/conversations/${targetConversationId}/messages`,
          { params: { limit: 30 } }
        );

        if (activeConversationIdRef.current !== targetConversationId) {
          return;
        }

        const fetchedMessages = response.data.results || [];
        setMessages((currentMessages) => {
          const merged = mergeServerMessages(
            cachedEntry?.messages || currentMessages,
            fetchedMessages
          );
          setConversationCache(targetConversationId, merged, response.data.next_cursor);
          return merged;
        });
        setNextCursor(response.data.next_cursor);
        setMessageError(null);
      } catch (error) {
        if (activeConversationIdRef.current !== targetConversationId) {
          return;
        }
        setMessageError(parseAxiosError(error, 'Unable to load messages.'));
      } finally {
        if (activeConversationIdRef.current === targetConversationId) {
          setLoadingMessages(false);
        }
      }
    },
    []
  );

  const pollActiveMessages = useCallback(async () => {
    if (!conversationId) {
      return;
    }

    const response = await chatApi.get<ConversationMessagesResponse>(
      `/conversations/${conversationId}/messages`,
      { params: { limit: 30 } }
    );

    setMessages((current) => {
      const merged = mergeServerMessages(current, response.data.results || []);
      setConversationCache(conversationId, merged, response.data.next_cursor);
      return merged;
    });
    setNextCursor(response.data.next_cursor);
  }, [conversationId]);

  const startConversationWithUser = useCallback(
    async (userId: number) => {
      const response = await chatApi.post<ConversationSummary>('/conversations/start', {
        user_id: userId,
      });

      setConversations((currentConversations) => {
        const merged = mergeConversation(currentConversations, response.data);
        cachedConversationState.conversations = merged;
        return merged;
      });

      setConversationError(null);
      router.push(`/messaging/${response.data.id}`);
    },
    [router]
  );

  useEffect(() => {
    let cancelled = false;

    const initialize = async () => {
      try {
        setLoadingConversations(true);
        await Promise.all([loadMe(), refreshConversations(), refreshConnections()]);
      } catch (error) {
        if (cancelled) {
          return;
        }
        setConversationError(parseAxiosError(error, 'Unable to load conversations.'));
      } finally {
        if (!cancelled) {
          setLoadingConversations(false);
          setLoadingConnections(false);
        }
      }
    };

    initialize().catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [loadMe, refreshConversations, refreshConnections]);

  useEffect(() => {
    if (requestedUserId && processedUserQueryRef.current === requestedUserId) {
      return;
    }

    if (requestedUserId) {
      const parsedUserId = Number(requestedUserId);
      if (!Number.isFinite(parsedUserId)) {
        setConversationError('Invalid user id query parameter.');
        processedUserQueryRef.current = requestedUserId;
        return;
      }

      processedUserQueryRef.current = requestedUserId;
      startConversationWithUser(parsedUserId).catch((error) => {
        setConversationError(
          parseAxiosError(error, 'Unable to start a conversation with this user.')
        );
      });
      return;
    }

    processedUserQueryRef.current = null;

    if (!conversationId && isTabletUp && conversations.length > 0) {
      router.replace(`/messaging/${conversations[0].id}`);
    }
  }, [
    requestedUserId,
    conversationId,
    conversations,
    isTabletUp,
    router,
    startConversationWithUser,
  ]);

  useEffect(() => {
    if (!conversationId || !isTabletUp || conversations.length === 0) {
      return;
    }

    const exists = conversations.some(
      (conversation) => conversation.id === conversationId
    );
    if (!exists) {
      router.replace(`/messaging/${conversations[0].id}`);
    }
  }, [conversationId, conversations, isTabletUp, router]);

  useEffect(() => {
    if (!conversationId) {
      setMessages([]);
      setNextCursor(null);
      setMessageError(null);
      setComposerValue('');
      setTyping(false);
      return;
    }

    loadInitialMessages(conversationId).catch(() => undefined);
  }, [conversationId, loadInitialMessages]);

  const loadOlderMessages = useCallback(async () => {
    if (!conversationId || !nextCursor || loadingOlderMessages) {
      return;
    }

    setLoadingOlderMessages(true);
    try {
      const response = await chatApi.get<ConversationMessagesResponse>(
        `/conversations/${conversationId}/messages`,
        {
          params: { cursor: nextCursor, limit: 30 },
        }
      );

      const olderMessages = (response.data.results || []).map(toMessagingMessage);
      setMessages((current) => {
        const next = sortMessagesAsc([...olderMessages, ...current]);
        setConversationCache(conversationId, next, response.data.next_cursor);
        return next;
      });
      setNextCursor(response.data.next_cursor);
    } finally {
      setLoadingOlderMessages(false);
    }
  }, [conversationId, loadingOlderMessages, nextCursor]);

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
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
        (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)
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
        queued.forEach((payload) => ws.send(JSON.stringify(payload)));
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
          const incomingMessage = toMessagingMessage(payload.message);
          setMessages((currentMessages) => {
            const nextMessages = upsertIncomingMessage(currentMessages, incomingMessage);
            setConversationCache(
              conversationId,
              nextMessages,
              nextCursorRef.current
            );
            return nextMessages;
          });

          setConversations((currentConversations) => {
            const nextConversations = updateConversationFromMessage(
              currentConversations,
              incomingMessage,
              me?.profile.id || null,
              conversationId
            );
            cachedConversationState.conversations = nextConversations;
            return nextConversations;
          });
          return;
        }

        if (payload.event === 'message.ack' && payload.message) {
          const incomingMessage = toMessagingMessage(payload.message);
          setMessages((currentMessages) => {
            const nextMessages = upsertIncomingMessage(currentMessages, incomingMessage);
            setConversationCache(
              conversationId,
              nextMessages,
              nextCursorRef.current
            );
            return nextMessages;
          });

          setConversations((currentConversations) => {
            const nextConversations = updateConversationFromMessage(
              currentConversations,
              incomingMessage,
              me?.profile.id || null,
              conversationId
            );
            cachedConversationState.conversations = nextConversations;
            return nextConversations;
          });
          return;
        }

        if (payload.event === 'message.read' && payload.message_id && payload.reader_id && me) {
          if (payload.reader_id === me.profile.id) {
            return;
          }

          setMessages((currentMessages) => {
            const nextMessages = currentMessages.map((message) => {
              if (message.sender_id !== me.profile.id || typeof message.id !== 'number') {
                return message;
              }
              if (message.id <= payload.message_id!) {
                return {
                  ...message,
                  status: 'read' as const,
                  read_at: new Date().toISOString(),
                };
              }
              return message;
            });

            setConversationCache(
              conversationId,
              nextMessages,
              nextCursorRef.current
            );
            return nextMessages;
          });
          return;
        }

        if (
          payload.event === 'typing.start' &&
          payload.user_id &&
          payload.user_id === activeConversationSummary?.other_user.id
        ) {
          setTyping(true);
          return;
        }

        if (
          payload.event === 'typing.stop' &&
          payload.user_id &&
          payload.user_id === activeConversationSummary?.other_user.id
        ) {
          setTyping(false);
          return;
        }

        if (payload.event === 'error' && payload.detail) {
          setMessageError(payload.detail);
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
  }, [conversationId, activeConversationSummary?.other_user.id, me]);

  useEffect(() => {
    if (!conversationId || !me || !isAtBottom || messages.length === 0) {
      return;
    }

    const latestIncoming = [...messages]
      .reverse()
      .find(
        (message) =>
          message.sender_id !== me.profile.id && typeof message.id === 'number'
      );

    if (!latestIncoming || typeof latestIncoming.id !== 'number') {
      return;
    }

    if (lastReadMessageIdRef.current === latestIncoming.id) {
      return;
    }

    lastReadMessageIdRef.current = latestIncoming.id;

    sendSocketEvent({
      event: 'message.read',
      message_id: latestIncoming.id,
    });

    chatApi
      .post(`/conversations/${conversationId}/read`, {
        message_id: latestIncoming.id,
      })
      .catch(() => undefined);

    setConversations((currentConversations) => {
      const nextConversations = markConversationRead(currentConversations, conversationId);
      cachedConversationState.conversations = nextConversations;
      return nextConversations;
    });
  }, [conversationId, isAtBottom, me, messages, sendSocketEvent]);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const runPollCycle = async () => {
      if (cancelled) {
        return;
      }

      try {
        await refreshConversations();
        if (!socketConnected && conversationId) {
          await pollActiveMessages();
        }
        pollingFailuresRef.current = 0;
      } catch {
        pollingFailuresRef.current += 1;
      }

      const baseDelay = socketConnected ? 5000 : 4000;
      const delay = Math.min(baseDelay * 2 ** pollingFailuresRef.current, 30000);
      timer = setTimeout(runPollCycle, delay);
    };

    runPollCycle().catch(() => undefined);

    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [conversationId, pollActiveMessages, refreshConversations, socketConnected]);

  const handleSelectConversation = (targetConversationId: string) => {
    router.push(`/messaging/${targetConversationId}`);
  };

  const handleSendMessage = () => {
    if (!conversationId || !me || !composerValue.trim()) {
      return;
    }

    const body = composerValue.trim();
    const clientMessageId = crypto.randomUUID();
    const optimisticMessage = createOptimisticMessage({
      conversationId,
      senderId: me.profile.id,
      text: body,
      clientMsgId: clientMessageId,
    });

    setMessages((currentMessages) => {
      const nextMessages = sortMessagesAsc([...currentMessages, optimisticMessage]);
      setConversationCache(conversationId, nextMessages, nextCursorRef.current);
      return nextMessages;
    });

    setConversations((currentConversations) => {
      const nextConversations = updateConversationFromMessage(
        currentConversations,
        optimisticMessage,
        me.profile.id,
        conversationId
      );
      cachedConversationState.conversations = nextConversations;
      return nextConversations;
    });

    setComposerValue('');
    setSendScrollKey((current) => current + 1);

    sendSocketEvent({
      event: 'message.new',
      client_msg_id: clientMessageId,
      body,
    });
  };

  const showThreadOnMobile = Boolean(conversationId);
  const showDesktopRightColumn = isWideDesktop && detailsOpen;
  const showDetailsOverlay = detailsOpen && Boolean(conversationId) && !isWideDesktop;

  return (
    <AppShell title="Messaging">
      <section className="-mt-6 h-[calc(100vh-64px)] px-2 md:px-4 xl:px-6">
        <MessagingLayout
          leftColumn={
            <ConversationList
              conversations={mappedConversations}
              currentUserId={me?.profile.id || null}
              activeConversationId={conversationId}
              loading={loadingConversations}
              error={conversationError}
              contacts={contactOptions}
              loadingContacts={loadingConnections}
              onRefresh={() => {
                refreshConversations().catch((error) => {
                  setConversationError(
                    parseAxiosError(error, 'Unable to refresh conversations.')
                  );
                });
              }}
              onSelectConversation={handleSelectConversation}
              onStartConversation={async (userId) => {
                await startConversationWithUser(userId);
              }}
            />
          }
          centerColumn={
            <ChatThread
              conversation={activeConversation}
              messages={messages}
              currentUserId={me?.profile.id || null}
              loading={loadingMessages}
              loadingOlder={loadingOlderMessages}
              hasMoreOlder={Boolean(nextCursor)}
              error={messageError}
              socketConnected={socketConnected}
              typing={typing}
              detailsOpen={detailsOpen}
              composerValue={composerValue}
              sendScrollKey={sendScrollKey}
              onBack={
                !isTabletUp && conversationId
                  ? () => {
                      router.push('/messaging');
                    }
                  : undefined
              }
              onToggleDetails={() => setDetailsOpen((current) => !current)}
              onLoadOlder={loadOlderMessages}
              onSendMessage={handleSendMessage}
              onComposerChange={setComposerValue}
              onTypingStart={() => sendSocketEvent({ event: 'typing.start' })}
              onTypingStop={() => sendSocketEvent({ event: 'typing.stop' })}
              onBottomStateChange={setIsAtBottom}
            />
          }
          rightColumn={
            <DetailsPanel
              conversation={activeConversation}
              messages={messages}
              currentUserId={me?.profile.id || null}
              onClose={() => setDetailsOpen(false)}
            />
          }
          showThreadOnMobile={showThreadOnMobile}
          showDesktopRightColumn={showDesktopRightColumn}
        />
      </section>

      {showDetailsOverlay ? (
        <div
          className={
            isTabletUp
              ? 'fixed inset-x-0 bottom-0 top-16 z-40 bg-slate-900/35'
              : 'fixed inset-0 z-40 bg-slate-900/40'
          }
          role="presentation"
          onClick={() => setDetailsOpen(false)}
        >
          <div
            className={
              isTabletUp
                ? 'absolute bottom-0 right-0 top-0 w-[340px] bg-white shadow-xl'
                : 'absolute inset-0 bg-white'
            }
            role="dialog"
            aria-label="Conversation details"
            onClick={(event) => event.stopPropagation()}
          >
            <DetailsPanel
              conversation={activeConversation}
              messages={messages}
              currentUserId={me?.profile.id || null}
              onClose={() => setDetailsOpen(false)}
            />
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
