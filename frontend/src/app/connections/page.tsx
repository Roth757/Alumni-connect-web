'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
      <section className="container mx-auto px-4 pb-12">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              Connection overview
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Respond to requests and keep track of your alumni connections.
            </p>
          </div>
          <Link href="/directory">
            <Button variant="outline">Browse directory</Button>
          </Link>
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
            Loading connection requests...
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Incoming requests</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {incomingRequests.length === 0 ? (
                  <p className="text-sm text-gray-500">No new requests.</p>
                ) : (
                  incomingRequests.map((connection) => (
                    <div
                      key={connection.id}
                      className="rounded-lg border border-gray-200 p-4"
                    >
                      <p className="font-medium text-gray-900">
                        {formatName(connection.from_profile_detail)}
                      </p>
                      <p className="text-xs text-gray-500">
                        {connection.from_profile_detail.current_occupation ||
                          'Alumni network member'}
                      </p>
                      {connection.message ? (
                        <p className="mt-2 text-sm text-gray-600">
                          "{connection.message}"
                        </p>
                      ) : null}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          className="bg-primary-800 hover:bg-primary-900"
                          onClick={() => updateStatus(connection.id, 'accepted')}
                          disabled={isUpdating === connection.id}
                        >
                          Accept
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateStatus(connection.id, 'declined')}
                          disabled={isUpdating === connection.id}
                        >
                          Decline
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Outgoing requests</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {outgoingRequests.length === 0 ? (
                  <p className="text-sm text-gray-500">No pending requests.</p>
                ) : (
                  outgoingRequests.map((connection) => (
                    <div
                      key={connection.id}
                      className="rounded-lg border border-gray-200 p-4"
                    >
                      <p className="font-medium text-gray-900">
                        {formatName(connection.to_profile_detail)}
                      </p>
                      <p className="text-xs text-gray-500">
                        {connection.to_profile_detail.current_occupation ||
                          'Alumni network member'}
                      </p>
                      <div className="mt-3">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateStatus(connection.id, 'canceled')}
                          disabled={isUpdating === connection.id}
                        >
                          Cancel request
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Connected alumni</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {acceptedConnections.length === 0 ? (
                  <p className="text-sm text-gray-500">
                    No accepted connections yet.
                  </p>
                ) : (
                  acceptedConnections.map((connection) => {
                    const profile = connection.is_incoming
                      ? connection.from_profile_detail
                      : connection.to_profile_detail;
                    return (
                      <div
                        key={connection.id}
                        className="rounded-lg border border-gray-200 p-4"
                      >
                        <p className="font-medium text-gray-900">
                          {formatName(profile)}
                        </p>
                        <p className="text-xs text-gray-500">
                          {profile.current_occupation || 'Alumni network member'}
                        </p>
                        <Link href="/messages" className="mt-3 inline-flex">
                          <Button size="sm" variant="outline">
                            Send message
                          </Button>
                        </Link>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </section>
    </AppShell>
  );
}
