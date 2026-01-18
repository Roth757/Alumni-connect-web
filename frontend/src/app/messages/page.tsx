'use client';

import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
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
      <section className="container mx-auto px-4 pb-12">
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-slate-900">
            Conversation overview
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Connect with alumni directly and keep your conversations organized.
          </p>
        </div>

        {errorMessage ? (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {errorMessage}
          </div>
        ) : null}

        {successMessage ? (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            {successMessage}
          </div>
        ) : null}

        {isLoading ? (
          <div className="rounded-lg border border-gray-200 bg-white p-6 text-sm text-gray-600">
            Loading conversations...
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
            <Card className="h-fit">
              <CardHeader>
                <CardTitle className="text-lg">Conversations</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium uppercase text-gray-500">
                    Start a new conversation
                  </label>
                  <select
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                  <Button
                    className="w-full bg-primary-800 hover:bg-primary-900"
                    onClick={handleCreateConversation}
                    disabled={isCreating || !recipientId}
                  >
                    {isCreating ? 'Creating...' : 'Start conversation'}
                  </Button>
                </div>

                <div className="space-y-2">
                  {conversations.length === 0 ? (
                    <p className="text-sm text-gray-500">
                      No conversations yet.
                    </p>
                  ) : (
                    conversations.map((conversation) => (
                      <button
                        key={conversation.id}
                        className={`w-full rounded-lg border px-3 py-2 text-left text-sm transition ${
                          activeConversationId === conversation.id
                            ? 'border-primary-200 bg-primary-50 text-primary-900'
                            : 'border-gray-200 bg-white text-gray-700 hover:border-primary-200'
                        }`}
                        onClick={() => setActiveConversationId(conversation.id)}
                        type="button"
                      >
                        <p className="font-medium">
                          {conversationLabel(conversation)}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          Started{' '}
                          {new Date(conversation.created_at).toLocaleDateString()}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="flex min-h-[480px] flex-col">
              <CardHeader>
                <CardTitle className="text-lg">
                  {activeConversationId
                    ? 'Conversation'
                    : 'Select a conversation'}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex h-full flex-col gap-4">
                <div className="flex-1 space-y-4 overflow-y-auto rounded-lg border border-gray-200 bg-white p-4">
                  {activeConversationId ? (
                    messages.length ? (
                      messages.map((message) => (
                        <div key={message.id} className="space-y-1">
                          <p className="text-sm font-medium text-gray-900">
                            {formatName(message.sender_detail)}
                          </p>
                          <p className="text-sm text-gray-700">{message.body}</p>
                          <p className="text-xs text-gray-400">
                            {new Date(message.created_at).toLocaleString()}
                          </p>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-gray-500">
                        No messages yet. Send the first note.
                      </p>
                    )
                  ) : (
                    <p className="text-sm text-gray-500">
                      Choose a conversation to see messages.
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <Input
                    placeholder="Write a message..."
                    value={composer}
                    onChange={(event) => setComposer(event.target.value)}
                    disabled={!activeConversationId}
                  />
                  <Button
                    className="bg-primary-800 hover:bg-primary-900"
                    onClick={handleSendMessage}
                    disabled={!activeConversationId || isSending}
                  >
                    {isSending ? 'Sending...' : 'Send'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </section>
    </AppShell>
  );
}
