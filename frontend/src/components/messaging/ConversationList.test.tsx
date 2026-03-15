import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConversationList } from '@/components/messaging/ConversationList';
import { MessagingConversation } from '@/components/messaging/model';

const conversations: MessagingConversation[] = [
  {
    id: 'conv-1',
    type: 'direct',
    participants: [
      {
        id: 1,
        name: 'Current User',
        username: 'current',
        avatarUrl: '/images/profile.png',
        headline: '',
      },
      {
        id: 2,
        name: 'Nina Chen',
        username: 'nina',
        avatarUrl: '/images/profile.png',
        headline: 'Engineer',
      },
    ],
    lastMessage: {
      id: 18,
      text: 'Can we sync today?',
      createdAt: '2026-02-15T15:00:00.000Z',
      senderId: 2,
    },
    unreadCount: 3,
    updatedAt: '2026-02-15T15:00:00.000Z',
  },
  {
    id: 'conv-2',
    type: 'direct',
    participants: [
      {
        id: 1,
        name: 'Current User',
        username: 'current',
        avatarUrl: '/images/profile.png',
        headline: '',
      },
      {
        id: 3,
        name: 'Ari Patel',
        username: 'ari',
        avatarUrl: '/images/profile.png',
        headline: 'Designer',
      },
    ],
    lastMessage: {
      id: 20,
      text: 'Great, thank you.',
      createdAt: '2026-02-15T15:05:00.000Z',
      senderId: 1,
    },
    unreadCount: 0,
    updatedAt: '2026-02-15T15:05:00.000Z',
  },
];

describe('ConversationList', () => {
  afterEach(() => {
    cleanup();
  });

  it('selects the clicked conversation', () => {
    const onSelectConversation = vi.fn();

    render(
      <ConversationList
        conversations={conversations}
        currentUserId={1}
        activeConversationId={null}
        loading={false}
        error={null}
        contacts={[]}
        loadingContacts={false}
        onRefresh={() => undefined}
        onSelectConversation={onSelectConversation}
        onStartConversation={async () => undefined}
      />
    );

    fireEvent.click(screen.getByTestId('conversation-row-conv-2'));

    expect(onSelectConversation).toHaveBeenCalledTimes(1);
    expect(onSelectConversation).toHaveBeenCalledWith('conv-2');
  });

  it('renders unread badge for unread conversations', () => {
    render(
      <ConversationList
        conversations={conversations}
        currentUserId={1}
        activeConversationId={null}
        loading={false}
        error={null}
        contacts={[]}
        loadingContacts={false}
        onRefresh={() => undefined}
        onSelectConversation={() => undefined}
        onStartConversation={async () => undefined}
      />
    );

    const unreadBadge = screen.getByTestId('conversation-unread-conv-1');
    expect(unreadBadge).toBeTruthy();
    expect(unreadBadge.textContent).toBe('3');
    expect(screen.queryByTestId('conversation-unread-conv-2')).toBeNull();
  });
});
