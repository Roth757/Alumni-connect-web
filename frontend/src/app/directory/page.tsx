'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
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

  return (
    <AppShell title="Alumni directory">
      <section className="container mx-auto px-4 pb-12">
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-slate-900">
            Alumni directory overview
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Search alumni profiles and reach out to grow your professional network.
          </p>
        </div>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-lg">Search the directory</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="flex flex-col gap-3 sm:flex-row" onSubmit={handleSearch}>
              <Input
                placeholder="Search by name, program, or role"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <Button
                type="submit"
                className="bg-primary-800 hover:bg-primary-900"
              >
                Search
              </Button>
            </form>
          </CardContent>
        </Card>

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
            Loading directory profiles...
          </div>
        ) : filteredProfiles.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-sm text-gray-600">
              No alumni profiles match your search.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredProfiles.map((profile) => {
              const connection = connections[profile.id];
              const connectionLabel = connection
                ? statusLabel[connection.status] || connection.status
                : '';
              return (
                <Card key={profile.id} className="flex h-full flex-col">
                  <CardHeader>
                    <CardTitle className="text-lg text-primary-800">
                      {formatName(profile)}
                    </CardTitle>
                    <p className="text-sm text-gray-600">
                      {profile.current_occupation || 'Alumni community member'}
                    </p>
                  </CardHeader>
                  <CardContent className="flex h-full flex-col gap-4">
                    <div className="space-y-1 text-sm text-gray-600">
                      <p>
                        Program:{' '}
                        <span className="font-medium text-gray-800">
                          {profile.program || 'Not listed'}
                        </span>
                      </p>
                      <p>
                        Graduation:{' '}
                        <span className="font-medium text-gray-800">
                          {profile.graduation_year || 'Not listed'}
                        </span>
                      </p>
                      <p>
                        Email:{' '}
                        <span className="font-medium text-gray-800">
                          {profile.contact_email || 'Private'}
                        </span>
                      </p>
                      <p>
                        Phone:{' '}
                        <span className="font-medium text-gray-800">
                          {profile.contact_phone || 'Private'}
                        </span>
                      </p>
                    </div>
                    <div className="mt-auto flex flex-col gap-2">
                      {connection ? (
                        <div className="rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-semibold uppercase text-gray-600">
                          {connectionLabel}
                          {connection.isIncoming && connection.status === 'pending'
                            ? ' - Incoming'
                            : ''}
                        </div>
                      ) : (
                        <Button
                          className="bg-primary-800 hover:bg-primary-900"
                          onClick={() => handleConnect(profile.id)}
                          disabled={isSubmitting === profile.id}
                        >
                          {isSubmitting === profile.id
                            ? 'Sending...'
                            : 'Request connection'}
                        </Button>
                      )}
                      {profile.bio ? (
                        <p className="text-xs text-gray-500">{profile.bio}</p>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </AppShell>
  );
}
