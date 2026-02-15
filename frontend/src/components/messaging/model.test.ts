import { describe, expect, it } from 'vitest';
import { ChatMessage } from '@/lib/chat-types';
import {
  createOptimisticMessage,
  sortMessagesAsc,
  toMessagingMessage,
  upsertIncomingMessage,
} from '@/components/messaging/model';

describe('messaging model optimistic flow', () => {
  it('reconciles an optimistic message with a server ack payload', () => {
    const baseMessage: ChatMessage = {
      id: 10,
      conversation_id: 'conv-55',
      sender_id: 2,
      body: 'Earlier message',
      client_msg_id: null,
      status: 'sent',
      delivered_at: null,
      read_at: null,
      deleted_at: null,
      created_at: '2026-02-15T10:00:00.000Z',
    };

    const optimistic = createOptimisticMessage({
      conversationId: 'conv-55',
      senderId: 1,
      text: 'Draft from client',
      clientMsgId: '6cc4d4d4-85e5-4e18-965b-48d8f5841814',
    });

    const withOptimistic = sortMessagesAsc([
      toMessagingMessage(baseMessage),
      optimistic,
    ]);

    const ackPayload: ChatMessage = {
      id: 11,
      conversation_id: 'conv-55',
      sender_id: 1,
      body: 'Draft from client',
      client_msg_id: optimistic.client_msg_id,
      status: 'sent',
      delivered_at: null,
      read_at: null,
      deleted_at: null,
      created_at: optimistic.created_at,
    };

    const reconciled = upsertIncomingMessage(
      withOptimistic,
      toMessagingMessage(ackPayload)
    );

    const matched = reconciled.find(
      (message) => message.client_msg_id === optimistic.client_msg_id
    );

    expect(matched).toBeTruthy();
    expect(matched?.id).toBe(11);
    expect(matched?.optimistic).toBe(false);
    expect(reconciled.find((message) => message.id === optimistic.id)).toBeUndefined();
  });
});
