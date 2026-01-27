'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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
  program: string;
  graduation_year: number | null;
  current_occupation: string;
  contact_email: string;
  contact_phone: string;
  bio: string;
};

type ConnectionRequest = {
  id: number;
  from_profile: number;
  to_profile: number;
  status: string;
  is_incoming: boolean;
  from_profile_detail: Profile;
  to_profile_detail: Profile;
};

type ConnectionInfo = {
  id: number;
  status: string;
  isIncoming: boolean;
};

const formatName = (profile: Profile) => {
  const fullName = `${profile.user.first_name} ${profile.user.last_name}`.trim();
  return fullName || profile.user.username;
};

const statusLabel: Record<string, string> = {
  pending: 'Pending',
  accepted: 'Connected',
  declined: 'Declined',
  canceled: 'Canceled',
};

export default function DirectoryPage() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [connections, setConnections] = useState<Record<number, ConnectionInfo>>({});
  const [myProfileId, setMyProfileId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const loadProfiles = async (query = '') => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const response = await api.get('/profiles/', {
        params: query ? { q: query } : undefined,
      });
      setProfiles(response.data || []);
    } catch (error) {
      let message = 'Unable to load directory profiles.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  const loadConnections = async () => {
    try {
      const response = await api.get('/connections/');
      const requests: ConnectionRequest[] = response.data || [];
      const nextMap: Record<number, ConnectionInfo> = {};
      requests.forEach((request) => {
        const otherId = request.is_incoming
          ? request.from_profile
          : request.to_profile;
        nextMap[otherId] = {
          id: request.id,
          status: request.status,
          isIncoming: request.is_incoming,
        };
      });
      setConnections(nextMap);
    } catch (error) {
      // Connections are supplemental; avoid blocking directory load.
    }
  };

  const loadProfile = async () => {
    try {
      const response = await api.get('/profile/me/');
      setMyProfileId(response.data?.profile?.id || null);
    } catch (error) {
      // Profile ID is optional for directory display.
    }
  };

  useEffect(() => {
    loadProfiles();
    loadConnections();
    loadProfile();
  }, []);

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    loadProfiles(search.trim());
  };

  const handleConnect = async (profileId: number) => {
    setIsSubmitting(profileId);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      await api.post('/connections/', { to_profile: profileId, message: '' });
      setSuccessMessage('Connection request sent.');
      await loadConnections();
    } catch (error) {
      let message = 'Unable to send connection request.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsSubmitting(null);
    }
  };

  const filteredProfiles = useMemo(
    () => profiles.filter((profile) => profile.id !== myProfileId),
    [profiles, myProfileId]
  );
  const suggestedProfiles = filteredProfiles.slice(0, 3);

  return (
    <AppShell title="Alumni directory">
      <DashboardLayout
        rightSidebar={
          <div className="space-y-6">
            <SectionCard title="Suggested connections">
              <div className="space-y-3">
                {suggestedProfiles.length === 0 ? (
                  <EmptyState
                    title="Suggestions will appear soon"
                    description="Search for alumni to expand your network."
                  />
                ) : (
                  suggestedProfiles.map((profile) => (
                    <div
                      key={profile.id}
                      className="flex items-start justify-between gap-3 rounded-lg border border-border p-3"
                    >
                      <div>
                        <ProfileLink
                          username={profile.user.username}
                          className="text-sm font-medium text-foreground"
                          title={formatName(profile)}
                        >
                          {formatName(profile)}
                        </ProfileLink>
                        <p className="text-xs text-muted-foreground">
                          {profile.current_occupation || 'AUPP alumni'}
                        </p>
                      </div>
                    </div>
                  ))
                )}
                <Link href="/connections">
                  <SecondaryButton className="w-full" type="button">
                    View connections
                  </SecondaryButton>
                </Link>
              </div>
            </SectionCard>

        <SectionCard title="Search tips">
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>Try searching by program or graduation year.</li>
            <li>Use occupation keywords like “designer” or “analyst”.</li>
            <li>Reach out with a short note when you connect.</li>
          </ul>
        </SectionCard>
          </div>
        }
      >
        <PageHeader
          title="Alumni directory overview"
          subtitle="Search alumni profiles and reach out to grow your professional network."
        />

        <SectionCard title="Search the directory">
          <form className="flex flex-col gap-3 sm:flex-row" onSubmit={handleSearch}>
            <Input
              placeholder="Search by name, program, graduation year, or occupation"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <PrimaryButton type="submit">Search</PrimaryButton>
          </form>
        </SectionCard>

        {errorMessage ? (
          <AlertBanner variant="error" title="Directory error">
            {errorMessage}
          </AlertBanner>
        ) : null}

        {successMessage ? (
          <AlertBanner variant="success">{successMessage}</AlertBanner>
        ) : null}

        {isLoading ? (
          <SkeletonLoader rows={4} />
        ) : filteredProfiles.length === 0 ? (
          <EmptyState
            title="No alumni profiles match your search"
            description="Try broadening your keywords or clearing filters."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ">
            {filteredProfiles.map((profile) => {
              const connection = connections[profile.id];
              const connectionLabel = connection
                ? statusLabel[connection.status] || connection.status
                : '';
              return (
                <Card key={profile.id} className="flex flex-col">
                  <CardHeader className="pb-3">
                    <ProfileLink
                      username={profile.user.username}
                      className="text-lg text-primary-800"
                      title={formatName(profile)}
                    >
                      <CardTitle>{formatName(profile)}</CardTitle>
                    </ProfileLink>
                    <p className="text-sm text-muted-foreground">
                      {profile.current_occupation || 'Alumni community member'}
                    </p>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4">
                    <div className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-1">
                      <p>
                        Program:{' '}
                        <span className="font-medium text-foreground">
                          {profile.program || 'Not listed'}
                        </span>
                      </p>
                      <p>
                        Graduation:{' '}
                        <span className="font-medium text-foreground">
                          {profile.graduation_year || 'Not listed'}
                        </span>
                      </p>
                      <p>
                        Email:{' '}
                        <span className="font-medium text-foreground">
                          {profile.contact_email || 'Private'}
                        </span>
                      </p>
                      <p>
                        Phone:{' '}
                        <span className="font-medium text-foreground">
                          {profile.contact_phone || 'Private'}
                        </span>
                      </p>
                    </div>
                    <div className="mt-auto flex flex-col gap-2">
                      {connection ? (
                        <div className="rounded-md border border-border bg-accent px-3 py-2 text-xs font-semibold uppercase text-muted-foreground">
                          {connectionLabel}
                          {connection.isIncoming && connection.status === 'pending'
                            ? ' - Incoming'
                            : ''}
                        </div>
                      ) : (
                        <PrimaryButton
                          onClick={() => handleConnect(profile.id)}
                          disabled={isSubmitting === profile.id}
                        >
                          {isSubmitting === profile.id
                            ? 'Sending...'
                            : 'Request connection'}
                        </PrimaryButton>
                      )}
                      {profile.bio ? (
                        <p className="text-xs text-muted-foreground">
                          {profile.bio}
                        </p>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </DashboardLayout>
    </AppShell>
  );
}
