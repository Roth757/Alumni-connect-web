'use client';

import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { PrimaryButton } from '@/components/ui/action-button';
import { AlertBanner } from '@/components/ui/alert-banner';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { SectionCard } from '@/components/ui/section-card';
import { SkeletonLoader } from '@/components/ui/skeleton-loader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import api from '@/lib/api';

type UserSummary = {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
};

type Profile = {
  id: number;
  user: UserSummary;
  current_occupation: string;
};

type Conversation = {
  id: number;
  participants: number[];
  participants_detail: Profile[];
  created_at: string;
};

type Message = {
  id: number;
  conversation: number;
  sender: number;
  sender_detail: Profile;
  body: string;
  created_at: string;
};

type ConnectionRequest = {
  id: number;
  status: string;
  is_incoming: boolean;
  from_profile_detail: Profile;
  to_profile_detail: Profile;
  from_profile: number;
  to_profile: number;
};

const formatName = (profile: Profile) => {
  const fullName = `${profile.user.first_name} ${profile.user.last_name}`.trim();
  return fullName || profile.user.username;
};

export default function MessagingPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [connections, setConnections] = useState<ConnectionRequest[]>([]);
  const [myProfileId, setMyProfileId] = useState<number | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<number | null>(
    null
  );
  const [composer, setComposer] = useState('');
  const [recipientId, setRecipientId] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const loadProfile = async () => {
    try {
      const response = await api.get('/profile/me/');
      setMyProfileId(response.data?.profile?.id || null);
    } catch (error) {
      // Continue without profile ID for anonymous rendering.
    }
  };

  const loadConversations = async () => {
    try {
      const response = await api.get('/conversations/');
      const items: Conversation[] = response.data || [];
      setConversations(items);
      if (!activeConversationId && items.length > 0) {
        setActiveConversationId(items[0].id);
      }
    } catch (error) {
      let message = 'Unable to load conversations.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    }
  };

  const loadConnections = async () => {
    try {
      const response = await api.get('/connections/');
      setConnections(response.data || []);
    } catch (error) {
      // Connections are optional for message creation.
    }
  };

  const loadMessages = async (conversationId: number) => {
    try {
      const response = await api.get('/messages/', {
        params: { conversation: conversationId },
      });
      setMessages(response.data || []);
    } catch (error) {
      let message = 'Unable to load messages.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      setErrorMessage('');
      await Promise.all([loadProfile(), loadConversations(), loadConnections()]);
      setIsLoading(false);
    };

    loadData();
  }, []);

  useEffect(() => {
    if (activeConversationId) {
      loadMessages(activeConversationId);
    }
  }, [activeConversationId]);

  const connectionOptions = useMemo(() => {
    return connections
      .filter((connection) => connection.status === 'accepted')
      .map((connection) => {
        const profile = connection.is_incoming
          ? connection.from_profile_detail
          : connection.to_profile_detail;
        return {
          id: connection.is_incoming
            ? connection.from_profile
            : connection.to_profile,
          label: `${formatName(profile)} - ${
            profile.current_occupation || 'Alumni network member'
          }`,
        };
      });
  }, [connections]);

  const conversationLabel = (conversation: Conversation) => {
    if (!conversation.participants_detail?.length) {
      return `Conversation #${conversation.id}`;
    }
    const names = conversation.participants_detail
      .filter((participant) => participant.id !== myProfileId)
      .map((participant) => formatName(participant));
    return names.length ? names.join(', ') : 'Your conversation';
  };

  const activeConversation = conversations.find(
    (conversation) => conversation.id === activeConversationId
  );
  const activeContact = activeConversation?.participants_detail?.find(
    (participant) => participant.id !== myProfileId
  );

  const handleCreateConversation = async () => {
    if (!recipientId) {
      setErrorMessage('Select someone to start a conversation.');
      return;
    }
    setIsCreating(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const response = await api.post('/conversations/', {
        participants: [Number(recipientId)],
      });
      const conversation = response.data as Conversation;
      setConversations((prev) => [conversation, ...prev]);
      setActiveConversationId(conversation.id);
      setRecipientId('');
      setSuccessMessage('Conversation created.');
    } catch (error) {
      let message = 'Unable to start conversation.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsCreating(false);
    }
  };

  const handleSendMessage = async () => {
    if (!activeConversationId || !composer.trim()) {
      return;
    }
    setIsSending(true);
    setErrorMessage('');
    try {
      const response = await api.post('/messages/', {
        conversation: activeConversationId,
        body: composer.trim(),
      });
      setMessages((prev) => [...prev, response.data]);
      setComposer('');
    } catch (error) {
      let message = 'Unable to send message.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <AppShell title="Messaging hub">
      <DashboardLayout
        rightSidebar={
          <SectionCard title="Contact summary">
            {activeContact ? (
              <div className="space-y-2 text-sm text-muted-foreground">
                <p className="text-base font-semibold text-foreground">
                  {formatName(activeContact)}
                </p>
                <p>{activeContact.current_occupation || 'AUPP alumni'}</p>
              </div>
            ) : (
              <EmptyState
                title="Select a conversation"
                description="Choose a conversation to see profile details."
              />
            )}
          </SectionCard>
        }
      >
        <PageHeader
          title="Conversation overview"
          subtitle="Connect with alumni directly and keep your conversations organized."
        />

        {errorMessage ? (
          <AlertBanner variant="error" title="Unable to load messages">
            {errorMessage}
          </AlertBanner>
        ) : null}

        {successMessage ? (
          <AlertBanner variant="success">{successMessage}</AlertBanner>
        ) : null}

        {isLoading ? (
          <SkeletonLoader rows={4} />
        ) : (
          <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
            <Card className="h-fit">
              <CardHeader>
                <CardTitle className="text-lg">Conversations</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium uppercase text-muted-foreground">
                    Start a new conversation
                  </label>
                  <select
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    value={recipientId}
                    onChange={(event) => setRecipientId(event.target.value)}
                  >
                    <option value="">Select a connection</option>
                    {connectionOptions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <PrimaryButton
                    className="w-full"
                    onClick={handleCreateConversation}
                    disabled={isCreating}
                  >
                    {isCreating ? 'Creating...' : 'Start conversation'}
                  </PrimaryButton>
                </div>

                <div className="space-y-2">
                  {conversations.length === 0 ? (
                    <EmptyState
                      title="No conversations yet"
                      description="Start a new conversation to reach an alum."
                    />
                  ) : (
                    conversations.map((conversation) => (
                      <button
                        key={conversation.id}
                        type="button"
                        className={`w-full rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                          activeConversationId === conversation.id
                            ? 'border-primary-200 bg-primary-50 text-primary-900'
                            : 'border-border hover:bg-accent'
                        }`}
                        onClick={() => setActiveConversationId(conversation.id)}
                      >
                        <p className="font-medium">
                          {conversationLabel(conversation)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Updated{' '}
                          {new Date(conversation.created_at).toLocaleDateString()}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="flex h-full flex-col">
              <CardHeader>
                <CardTitle className="text-lg">Messages</CardTitle>
              </CardHeader>
              <CardContent className="flex h-full flex-col gap-4">
                <div className="flex-1 space-y-3 overflow-y-auto">
                  {messages.length === 0 ? (
                    <EmptyState
                      title="No messages yet"
                      description="Send a message to start the conversation."
                    />
                  ) : (
                    messages.map((message) => (
                      <div
                        key={message.id}
                        className={`rounded-lg border p-3 text-sm ${
                          message.sender === myProfileId
                            ? 'border-primary-200 bg-primary-50'
                            : 'border-border bg-card'
                        }`}
                      >
                        <p className="font-medium text-foreground">
                          {formatName(message.sender_detail)}
                        </p>
                        <p className="text-muted-foreground">{message.body}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(message.created_at).toLocaleString()}
                        </p>
                      </div>
                    ))
                  )}
                </div>
                <div className="space-y-2">
                  <Input
                    placeholder="Write a message..."
                    value={composer}
                    onChange={(event) => setComposer(event.target.value)}
                  />
                  <div className="flex justify-end">
                    <PrimaryButton
                      onClick={handleSendMessage}
                      disabled={isSending || !composer.trim()}
                    >
                      {isSending ? 'Sending...' : 'Send message'}
                    </PrimaryButton>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </DashboardLayout>
    </AppShell>
  );
}
