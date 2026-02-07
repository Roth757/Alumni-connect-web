'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { PrimaryButton, SecondaryButton } from '@/components/ui/action-button';
import { AlertBanner } from '@/components/ui/alert-banner';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { SectionCard } from '@/components/ui/section-card';
import { SkeletonLoader } from '@/components/ui/skeleton-loader';
import { ProfileLink } from '@/components/profile/profile-link';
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

type ConnectionRequest = {
  id: number;
  from_profile: number;
  to_profile: number;
  status: string;
  is_incoming: boolean;
  message: string;
  created_at: string;
  from_profile_detail: Profile;
  to_profile_detail: Profile;
};

const formatName = (profile: Profile) => {
  const fullName = `${profile.user.first_name} ${profile.user.last_name}`.trim();
  return fullName || profile.user.username;
};

export default function ConnectionsPage() {
  const [connections, setConnections] = useState<ConnectionRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isUpdating, setIsUpdating] = useState<number | null>(null);

  const loadConnections = async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const response = await api.get('/connections/');
      setConnections(response.data || []);
    } catch (error) {
      let message = 'Unable to load connections.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadConnections();
  }, []);

  const updateStatus = async (id: number, status: string) => {
    setIsUpdating(id);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const response = await api.patch(`/connections/${id}/`, { status });
      setConnections((prev) =>
        prev.map((connection) =>
          connection.id === id ? response.data : connection
        )
      );
      setSuccessMessage('Connection updated.');
    } catch (error) {
      let message = 'Unable to update connection.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsUpdating(null);
    }
  };

  const incomingRequests = useMemo(
    () =>
      connections.filter(
        (connection) => connection.is_incoming && connection.status === 'pending'
      ),
    [connections]
  );
  const outgoingRequests = useMemo(
    () =>
      connections.filter(
        (connection) => !connection.is_incoming && connection.status === 'pending'
      ),
    [connections]
  );
  const acceptedConnections = useMemo(
    () => connections.filter((connection) => connection.status === 'accepted'),
    [connections]
  );

  return (
    <AppShell title="Connections">
      <DashboardLayout
        rightSidebar={
          <div className="space-y-6">
            <SectionCard title="Connection summary">
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>
                  <span className="font-medium text-foreground">Incoming:</span>{' '}
                  {incomingRequests.length}
                </p>
                <p>
                  <span className="font-medium text-foreground">Outgoing:</span>{' '}
                  {outgoingRequests.length}
                </p>
                <p>
                  <span className="font-medium text-foreground">Connected:</span>{' '}
                  {acceptedConnections.length}
                </p>
              </div>
            </SectionCard>

            <SectionCard title="Grow your network">
              <p className="text-sm text-muted-foreground">
                Browse the alumni directory to discover new connections.
              </p>
              <Link href="/directory" className="mt-4 inline-flex">
                <PrimaryButton>Browse directory</PrimaryButton>
              </Link>
            </SectionCard>
          </div>
        }
      >
        <PageHeader
          title="Connection overview"
          subtitle="Respond to requests and keep track of your alumni connections."
          actions={
            <Link href="/directory">
              <SecondaryButton>Browse directory</SecondaryButton>
            </Link>
          }
        />

        {errorMessage ? (
          <AlertBanner variant="error" title="Unable to load connections">
            {errorMessage}
          </AlertBanner>
        ) : null}

        {successMessage ? (
          <AlertBanner variant="success">{successMessage}</AlertBanner>
        ) : null}

        {isLoading ? (
          <SkeletonLoader rows={4} />
        ) : (
          <div className="space-y-6">
            <SectionCard title="Incoming requests">
              {incomingRequests.length === 0 ? (
                <EmptyState
                  title="No new requests"
                  description="New incoming connection requests appear here."
                />
              ) : (
                <div className="space-y-4">
                  {incomingRequests.map((connection) => (
                    <div
                      key={connection.id}
                      className="rounded-lg border border-border p-4"
                    >
                      <ProfileLink
                        username={connection.from_profile_detail.user.username}
                        className="font-medium text-foreground"
                        title={formatName(connection.from_profile_detail)}
                      >
                        {formatName(connection.from_profile_detail)}
                      </ProfileLink>
                      <p className="text-xs text-muted-foreground">
                        {connection.from_profile_detail.current_occupation ||
                          'Alumni network member'}
                      </p>
                      {connection.message ? (
                        <p className="mt-2 text-sm text-muted-foreground">
                          &ldquo;{connection.message}&rdquo;
                        </p>
                      ) : null}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <PrimaryButton
                          size="sm"
                          onClick={() => updateStatus(connection.id, 'accepted')}
                          disabled={isUpdating === connection.id}
                        >
                          Accept
                        </PrimaryButton>
                        <SecondaryButton
                          size="sm"
                          onClick={() => updateStatus(connection.id, 'declined')}
                          disabled={isUpdating === connection.id}
                        >
                          Decline
                        </SecondaryButton>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>

            <SectionCard title="Outgoing requests">
              {outgoingRequests.length === 0 ? (
                <EmptyState
                  title="No pending requests"
                  description="Requests you send will appear here."
                />
              ) : (
                <div className="space-y-4">
                  {outgoingRequests.map((connection) => (
                    <div
                      key={connection.id}
                      className="rounded-lg border border-border p-4"
                    >
                      <ProfileLink
                        username={connection.to_profile_detail.user.username}
                        className="font-medium text-foreground"
                        title={formatName(connection.to_profile_detail)}
                      >
                        {formatName(connection.to_profile_detail)}
                      </ProfileLink>
                      <p className="text-xs text-muted-foreground">
                        {connection.to_profile_detail.current_occupation ||
                          'Alumni network member'}
                      </p>
                      <div className="mt-3">
                        <SecondaryButton
                          size="sm"
                          onClick={() => updateStatus(connection.id, 'canceled')}
                          disabled={isUpdating === connection.id}
                        >
                          Cancel request
                        </SecondaryButton>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>

            <SectionCard title="Connected alumni">
              {acceptedConnections.length === 0 ? (
                <EmptyState
                  title="No accepted connections yet"
                  description="Start connecting to build your alumni network."
                />
              ) : (
                <div className="space-y-4">
                  {acceptedConnections.map((connection) => {
                    const profile = connection.is_incoming
                      ? connection.from_profile_detail
                      : connection.to_profile_detail;
                    return (
                      <div
                        key={connection.id}
                        className="rounded-lg border border-border p-4"
                      >
                        <ProfileLink
                          username={profile.user.username}
                          className="font-medium text-foreground"
                          title={formatName(profile)}
                        >
                          {formatName(profile)}
                        </ProfileLink>
                        <p className="text-xs text-muted-foreground">
                          {profile.current_occupation || 'Alumni network member'}
                        </p>
                        <Link href="/messages" className="mt-3 inline-flex">
                          <SecondaryButton size="sm">Send message</SecondaryButton>
                        </Link>
                      </div>
                    );
                  })}
                </div>
              )}
            </SectionCard>
          </div>
        )}
      </DashboardLayout>
    </AppShell>
  );
}
