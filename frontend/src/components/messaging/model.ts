import { ChatMessage, ConversationSummary, MeResponse } from '@/lib/chat-types';
import { getAvatarSrc } from '@/lib/identity';

export type MessagingConversationType = 'direct' | 'group';

export type MessagingParticipant = {
  id: number;
  name: string;
  username: string;
  avatarUrl: string;
  headline: string;
};

export type MessagingAttachment = {
  id: string;
  name: string;
  type?: string;
  url?: string;
};

export type MessagingMessageStatus = ChatMessage['status'] | 'sending';

export type MessagingMessage = Omit<ChatMessage, 'status'> & {
  status: MessagingMessageStatus;
  attachments?: MessagingAttachment[];
  optimistic?: boolean;
};

export type MessagingConversation = {
  id: string;
  type: MessagingConversationType;
  participants: MessagingParticipant[];
  lastMessage: {
    id: number | string;
    text: string;
    createdAt: string;
    senderId: number;
  } | null;
  unreadCount: number;
  updatedAt: string;
};

export type MessageRenderRow =
  | {
      type: 'day';
      key: string;
      label: string;
    }
  | {
      type: 'message';
      key: string;
      message: MessagingMessage;
      mine: boolean;
      isGroupStart: boolean;
      isGroupEnd: boolean;
      showAvatar: boolean;
    };

const MESSAGE_GROUP_WINDOW_MS = 5 * 60 * 1000;

const parseTimestamp = (value: string) => new Date(value).getTime();

export const sortMessagesAsc = (items: MessagingMessage[]) =>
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

export const toMessagingMessage = (message: ChatMessage): MessagingMessage => ({
  ...message,
  status: message.status,
  optimistic: false,
});

const toPreviewMessage = (message: MessagingMessage): ChatMessage => ({
  id: message.id,
  conversation_id: message.conversation_id,
  sender_id: message.sender_id,
  body: message.body,
  client_msg_id: message.client_msg_id,
  status: message.status === 'sending' ? 'sent' : message.status,
  delivered_at: message.delivered_at,
  read_at: message.read_at,
  deleted_at: message.deleted_at,
  created_at: message.created_at,
});

const buildParticipant = (
  id: number,
  name: string,
  username: string,
  avatarUrl: string | null,
  headline: string
): MessagingParticipant => ({
  id,
  name,
  username,
  avatarUrl: getAvatarSrc(avatarUrl),
  headline,
});

const buildMeParticipant = (me: MeResponse | null): MessagingParticipant | null => {
  if (!me) {
    return null;
  }

  const displayName = `${me.user.first_name || ''} ${me.user.last_name || ''}`.trim();
  return buildParticipant(
    me.profile.id,
    displayName || me.user.username || 'You',
    me.user.username,
    me.profile.avatar_url,
    me.profile.current_occupation || me.profile.program || ''
  );
};

export const toMessagingConversation = (
  conversation: ConversationSummary,
  me: MeResponse | null
): MessagingConversation => {
  const other = buildParticipant(
    conversation.other_user.id,
    conversation.other_user.display_name,
    conversation.other_user.username,
    conversation.other_user.avatar_url,
    conversation.other_user.current_occupation || conversation.other_user.program || ''
  );

  const meParticipant = buildMeParticipant(me);
  const participants = meParticipant ? [meParticipant, other] : [other];

  return {
    id: conversation.id,
    type: 'direct',
    participants,
    lastMessage: conversation.last_message
      ? {
          id: conversation.last_message.id,
          text: conversation.last_message.body,
          createdAt: conversation.last_message.created_at,
          senderId: conversation.last_message.sender_id,
        }
      : null,
    unreadCount: conversation.unread_count,
    updatedAt: conversation.updated_at,
  };
};

export const getOtherParticipant = (
  conversation: MessagingConversation | null,
  currentUserId: number | null
): MessagingParticipant | null => {
  if (!conversation) {
    return null;
  }

  if (!currentUserId) {
    return conversation.participants[0] || null;
  }

  return (
    conversation.participants.find((participant) => participant.id !== currentUserId) ||
    conversation.participants[0] ||
    null
  );
};

export const createOptimisticMessage = ({
  conversationId,
  senderId,
  text,
  clientMsgId,
}: {
  conversationId: string;
  senderId: number;
  text: string;
  clientMsgId: string;
}): MessagingMessage => ({
  id: `temp-${clientMsgId}`,
  conversation_id: conversationId,
  sender_id: senderId,
  body: text,
  client_msg_id: clientMsgId,
  status: 'sending',
  delivered_at: null,
  read_at: null,
  deleted_at: null,
  created_at: new Date().toISOString(),
  optimistic: true,
});

export const upsertIncomingMessage = (
  current: MessagingMessage[],
  incoming: MessagingMessage
): MessagingMessage[] => {
  const byServerId = current.find((message) => message.id === incoming.id);
  if (byServerId) {
    return sortMessagesAsc(
      current.map((message) =>
        message.id === incoming.id ? { ...incoming, optimistic: false } : message
      )
    );
  }

  const byClientId = incoming.client_msg_id
    ? current.find((message) => message.client_msg_id === incoming.client_msg_id)
    : null;
  if (byClientId) {
    return sortMessagesAsc(
      current.map((message) =>
        message.client_msg_id === incoming.client_msg_id
          ? { ...incoming, optimistic: false }
          : message
      )
    );
  }

  return sortMessagesAsc([...current, { ...incoming, optimistic: false }]);
};

export const mergeServerMessages = (
  current: MessagingMessage[],
  fetchedMessages: ChatMessage[]
): MessagingMessage[] => {
  const mappedFetched = fetchedMessages.map(toMessagingMessage);
  const optimisticMessages = current.filter(
    (message) => message.optimistic && message.client_msg_id
  );

  let merged = sortMessagesAsc(mappedFetched);
  for (const optimisticMessage of optimisticMessages) {
    const match = merged.find(
      (message) => message.client_msg_id === optimisticMessage.client_msg_id
    );
    if (!match) {
      merged = sortMessagesAsc([...merged, optimisticMessage]);
    }
  }

  return merged;
};

export const updateConversationFromMessage = (
  conversations: ConversationSummary[],
  message: MessagingMessage,
  currentUserId: number | null,
  activeConversationId: string | null
): ConversationSummary[] => {
  const index = conversations.findIndex(
    (conversation) => conversation.id === message.conversation_id
  );
  if (index < 0) {
    return conversations;
  }

  const conversation = conversations[index];
  const isIncoming = currentUserId ? message.sender_id !== currentUserId : false;
  const isActive = activeConversationId === conversation.id;

  const updatedConversation: ConversationSummary = {
    ...conversation,
    last_message: toPreviewMessage(message),
    updated_at: message.created_at,
    unread_count: isIncoming
      ? isActive
        ? 0
        : conversation.unread_count + 1
      : conversation.unread_count,
  };

  const next = [...conversations];
  next.splice(index, 1);
  next.unshift(updatedConversation);
  return next;
};

export const markConversationRead = (
  conversations: ConversationSummary[],
  conversationId: string
): ConversationSummary[] =>
  conversations.map((conversation) =>
    conversation.id === conversationId
      ? { ...conversation, unread_count: 0 }
      : conversation
  );

export const formatConversationTimestamp = (value: string) => {
  const date = new Date(value);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  if (isYesterday) {
    return 'Yesterday';
  }

  if (date.getFullYear() === now.getFullYear()) {
    return date.toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
    });
  }

  return date.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const formatMessageTimestamp = (value: string) =>
  new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

const toCalendarDayValue = (value: string) => {
  const date = new Date(value);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
};

export const formatMessageDayLabel = (value: string) => {
  const currentDay = toCalendarDayValue(value);
  const today = toCalendarDayValue(new Date().toISOString());
  const yesterday = today - 24 * 60 * 60 * 1000;

  if (currentDay === today) {
    return 'Today';
  }
  if (currentDay === yesterday) {
    return 'Yesterday';
  }

  const date = new Date(value);
  const now = new Date();
  if (date.getFullYear() === now.getFullYear()) {
    return date.toLocaleDateString([], {
      month: 'long',
      day: 'numeric',
    });
  }

  return date.toLocaleDateString([], {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
};

const shouldGroupTogether = (
  current: MessagingMessage | null,
  previous: MessagingMessage | null
): boolean => {
  if (!current || !previous) {
    return false;
  }

  if (current.sender_id !== previous.sender_id) {
    return false;
  }

  if (toCalendarDayValue(current.created_at) !== toCalendarDayValue(previous.created_at)) {
    return false;
  }

  const deltaMs = Math.abs(parseTimestamp(current.created_at) - parseTimestamp(previous.created_at));
  return deltaMs <= MESSAGE_GROUP_WINDOW_MS;
};

export const buildMessageRows = (
  messages: MessagingMessage[],
  currentUserId: number | null
): MessageRenderRow[] => {
  const rows: MessageRenderRow[] = [];

  for (let index = 0; index < messages.length; index += 1) {
    const message = messages[index];
    const previous = messages[index - 1] || null;
    const next = messages[index + 1] || null;

    const previousDay = previous ? toCalendarDayValue(previous.created_at) : null;
    const currentDay = toCalendarDayValue(message.created_at);
    if (previousDay !== currentDay) {
      rows.push({
        type: 'day',
        key: `day-${currentDay}`,
        label: formatMessageDayLabel(message.created_at),
      });
    }

    const mine = currentUserId ? message.sender_id === currentUserId : false;
    const isGroupStart = !shouldGroupTogether(message, previous);
    const isGroupEnd = !shouldGroupTogether(next, message);

    rows.push({
      type: 'message',
      key: `message-${message.id}`,
      message,
      mine,
      isGroupStart,
      isGroupEnd,
      showAvatar: !mine && isGroupStart,
    });
  }

  return rows;
};

export const getLastOutgoingMessageId = (
  messages: MessagingMessage[],
  currentUserId: number | null
): number | string | null => {
  if (!currentUserId) {
    return null;
  }

  const reversed = [...messages].reverse();
  const lastOutgoing = reversed.find((message) => message.sender_id === currentUserId);
  return lastOutgoing ? lastOutgoing.id : null;
};

export const formatOutgoingStatus = (message: MessagingMessage) => {
  if (message.optimistic || message.status === 'sending') {
    return 'Sending';
  }
  if (message.status === 'read') {
    return 'Seen';
  }
  if (message.status === 'delivered') {
    return 'Delivered';
  }
  return 'Sent';
};

export const extractLinkUrls = (messages: MessagingMessage[]) => {
  const regex = /(https?:\/\/[^\s]+)/gi;
  const urls = new Set<string>();

  for (const message of messages) {
    const matches = message.body.match(regex);
    if (!matches) {
      continue;
    }
    for (const match of matches) {
      urls.add(match);
    }
  }

  return Array.from(urls);
};

export const getUnreadBadgeLabel = (count: number) => {
  if (count <= 0) {
    return '';
  }
  if (count > 99) {
    return '99+';
  }
  return String(count);
};

export const getNextConversationIndex = (
  currentIndex: number,
  direction: 'up' | 'down',
  total: number
) => {
  if (total <= 0) {
    return -1;
  }
  if (currentIndex < 0) {
    return direction === 'down' ? 0 : total - 1;
  }
  if (direction === 'down') {
    return Math.min(total - 1, currentIndex + 1);
  }
  return Math.max(0, currentIndex - 1);
};
