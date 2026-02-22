'use client';

import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { AlertBanner } from '@/components/ui/alert-banner';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { SectionCard } from '@/components/ui/section-card';
import api from '@/lib/api';
import { useNotifications, NOTIFICATIONS_QUERY_KEY } from '@/lib/hooks/use-api';
import { useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

type EventDetail = {
  id: number;
  title: string;
  start_at: string;
  location: string;
};

type Notification = {
  id: number;
  type: string;
  title: string;
  body: string;
  created_at: string;
  read_at: string | null;
  event_detail?: EventDetail | null;
};

export default function NotificationsPage() {
  const {
    data: notificationsData,
    isLoading,
    error: notificationsError,
  } = useNotifications();
  const queryClient = useQueryClient();

  const notifications = (notificationsData ?? []) as Notification[];
  const errorMessage = notificationsError
    ? isAxiosError(notificationsError)
      ? (notificationsError.response?.data?.detail || notificationsError.response?.data?.error || 'Unable to load notifications.')
      : 'Unable to load notifications.'
    : '';

  const markAsRead = async (notificationId: number) => {
    try {
      await api.patch(`/notifications/${notificationId}/`, {
        read_at: new Date().toISOString(),
      });
      queryClient.setQueryData<unknown[]>(NOTIFICATIONS_QUERY_KEY, (old) =>
        (old ?? []).map((item) => {
          const n = item as Notification;
          return n.id === notificationId ? { ...n, read_at: new Date().toISOString() } : n;
        })
      );
    } catch {
      // Ignore read errors.
    }
  };

  return (
    <AppShell title="Notifications">
      <DashboardLayout>
        <PageHeader
          title="Notifications"
          subtitle="Stay on top of new messages, approvals, and alumni updates."
        />
        {errorMessage ? (
          <AlertBanner variant="error" title="Unable to load notifications">
            {errorMessage}
          </AlertBanner>
        ) : null}
        <SectionCard title="Recent updates">
          {isLoading ? (
            <EmptyState
              title="Loading notifications"
              description="Fetching the latest updates."
            />
          ) : notifications.length === 0 ? (
            <EmptyState
              title="No notifications yet"
              description="Check back soon for updates from the alumni community."
            />
          ) : (
            <div className="space-y-3">
              {notifications.map((notification) => (
                <button
                  key={notification.id}
                  type="button"
                  onClick={() => markAsRead(notification.id)}
                  className={`w-full rounded-lg border px-4 py-3 text-left text-sm transition-colors ${
                    notification.read_at
                      ? 'border-border bg-background'
                      : 'border-primary-200 bg-primary-50'
                  }`}
                >
                  <p className="text-xs font-semibold uppercase text-muted-foreground">
                    {notification.type.replace(/_/g, ' ')}
                  </p>
                  <p className="mt-1 text-base font-semibold text-foreground">
                    {notification.title}
                  </p>
                  {notification.body ? (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {notification.body}
                    </p>
                  ) : null}
                  {notification.event_detail ? (
                    <p className="mt-2 text-xs text-muted-foreground">
                      {new Date(notification.event_detail.start_at).toLocaleString()} ·{' '}
                      {notification.event_detail.location || 'AUPP campus'}
                    </p>
                  ) : null}
                  <p className="mt-2 text-xs text-muted-foreground">
                    {new Date(notification.created_at).toLocaleString()}
                  </p>
                </button>
              ))}
            </div>
          )}
        </SectionCard>
      </DashboardLayout>
    </AppShell>
  );
}
