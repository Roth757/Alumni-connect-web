'use client';

import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { ConversationList } from '@/components/messages/ConversationList';
import { chatApi } from '@/lib/chat-api';
import { ConversationSummary } from '@/lib/chat-types';

type ConnectionItem = {
  connection_id: number;
  connected_at: string;
  user: {
    id: number;
    username: string;
    display_name: string;
  };
};

export default function InboxPage() {
  const router = useRouter();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [connections, setConnections] = useState<ConnectionItem[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState('');

  const loadConversations = useCallback(async () => {
    try {
      const response = await chatApi.get<ConversationSummary[]>('/conversations');
      setConversations(response.data);
      setError('');
    } catch (err: unknown) {
      let message = 'Unable to load inbox.';
      if (axios.isAxiosError(err)) {
        message = err.response?.data?.detail || message;
      }
      setError(message);
    }
  }, []);

  const loadConnections = useCallback(async () => {
    try {
      const response = await chatApi.get<ConnectionItem[]>('/connections');
      setConnections(response.data);
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.detail || 'Unable to load connections.');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleStartConversation = async () => {
    if (!selectedUserId) {
      return;
    }
    setIsStarting(true);
    try {
      const response = await chatApi.post<ConversationSummary>('/conversations/start', {
        user_id: Number(selectedUserId),
      });
      const conversation = response.data;
      setConversations((current) => {
        const exists = current.find((item) => item.id === conversation.id);
        if (exists) {
          return current;
        }
        return [conversation, ...current];
      });
      setSelectedUserId('');
      router.push(`/messages/${conversation.id}`);
    } catch (err: unknown) {
      let message = 'Unable to start conversation.';
      if (axios.isAxiosError(err)) {
        message = err.response?.data?.detail || message;
      }
      setError(message);
    } finally {
      setIsStarting(false);
    }
  };

  useEffect(() => {
    Promise.all([loadConversations(), loadConnections()]).catch(() => undefined);
  }, [loadConversations, loadConnections]);

  return (
    <AppShell title="Messages">
      <DashboardLayout>
        <section className="space-y-4">
          <header className="rounded-xl border border-slate-200 bg-white p-4">
            <h1 className="text-xl font-semibold text-slate-900">Inbox</h1>
            <p className="text-sm text-slate-600">
              Open a conversation to continue in realtime chat.
            </p>
          </header>
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-sm font-semibold text-slate-900">Start a conversation</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <select
                className="min-w-[260px] rounded-lg border border-slate-200 px-3 py-2 text-sm"
                value={selectedUserId}
                onChange={(event) => setSelectedUserId(event.target.value)}
              >
                <option value="">Select a connection</option>
                {connections.map((connection) => (
                  <option key={connection.connection_id} value={connection.user.id}>
                    {connection.user.display_name} (@{connection.user.username})
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
                onClick={handleStartConversation}
                disabled={!selectedUserId || isStarting}
              >
                {isStarting ? 'Starting...' : 'Start'}
              </button>
            </div>
          </section>
          {error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              {error}
            </div>
          ) : null}
          <ConversationList
            conversations={conversations}
            loading={isLoading}
            hrefBuilder={(conversationId) => `/messages/${conversationId}`}
          />
        </section>
      </DashboardLayout>
    </AppShell>
  );
}
