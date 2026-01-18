'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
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

type MentorProfile = {
  id: number;
  profile: number;
  profile_detail: Profile;
  expertise: string;
  bio: string;
  availability: string;
  is_active: boolean;
};

type MentorshipRequest = {
  id: number;
  mentor: number;
  mentor_detail: MentorProfile;
  mentee: number;
  mentee_detail: Profile;
  message: string;
  status: string;
  scheduled_at: string | null;
};

const formatName = (profile: Profile) => {
  const fullName = `${profile.user.first_name} ${profile.user.last_name}`.trim();
  return fullName || profile.user.username;
};

export default function MentorshipPage() {
  const [mentors, setMentors] = useState<MentorProfile[]>([]);
  const [requests, setRequests] = useState<MentorshipRequest[]>([]);
  const [myProfileId, setMyProfileId] = useState<number | null>(null);
  const [mentorForm, setMentorForm] = useState({
    expertise: '',
    bio: '',
    availability: '',
    is_active: true,
  });
  const [requestMessages, setRequestMessages] = useState<Record<number, string>>(
    {}
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUpdatingRequest, setIsUpdatingRequest] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const loadProfile = async () => {
    try {
      const response = await api.get('/profile/me/');
      setMyProfileId(response.data?.profile?.id || null);
    } catch (error) {
      // Ignore profile lookup failures here.
    }
  };

  const loadMentors = async () => {
    try {
      const response = await api.get('/mentors/');
      setMentors(response.data || []);
    } catch (error) {
      let message = 'Unable to load mentor profiles.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    }
  };

  const loadRequests = async () => {
    try {
      const response = await api.get('/mentorship-requests/');
      setRequests(response.data || []);
    } catch (error) {
      // Requests are supplemental.
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      setErrorMessage('');
      await Promise.all([loadProfile(), loadMentors(), loadRequests()]);
      setIsLoading(false);
    };
    loadData();
  }, []);

  const myMentorProfile = useMemo(
    () => mentors.find((mentor) => mentor.profile === myProfileId),
    [mentors, myProfileId]
  );

  useEffect(() => {
    if (myMentorProfile) {
      setMentorForm({
        expertise: myMentorProfile.expertise || '',
        bio: myMentorProfile.bio || '',
        availability: myMentorProfile.availability || '',
        is_active: myMentorProfile.is_active,
      });
    }
  }, [myMentorProfile]);

  const incomingRequests = useMemo(
    () =>
      requests.filter(
        (request) => request.mentor_detail?.profile === myProfileId
      ),
    [requests, myProfileId]
  );

  const outgoingRequests = useMemo(
    () => requests.filter((request) => request.mentee === myProfileId),
    [requests, myProfileId]
  );

  const handleMentorSave = async () => {
    setIsSaving(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      if (myMentorProfile) {
        const response = await api.patch(`/mentors/${myMentorProfile.id}/`, {
          ...mentorForm,
        });
        setMentors((prev) =>
          prev.map((mentor) =>
            mentor.id === myMentorProfile.id ? response.data : mentor
          )
        );
      } else {
        const response = await api.post('/mentors/', { ...mentorForm });
        setMentors((prev) => [response.data, ...prev]);
      }
      setSuccessMessage('Mentor profile updated.');
    } catch (error) {
      let message = 'Unable to save mentor profile.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRequestMentor = async (mentorId: number) => {
    setErrorMessage('');
    setSuccessMessage('');
    try {
      await api.post('/mentorship-requests/', {
        mentor: mentorId,
        message: requestMessages[mentorId] || '',
      });
      await loadRequests();
      setRequestMessages((prev) => ({ ...prev, [mentorId]: '' }));
      setSuccessMessage('Mentorship request sent.');
    } catch (error) {
      let message = 'Unable to send mentorship request.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    }
  };

  const handleRequestStatus = async (requestId: number, status: string) => {
    setIsUpdatingRequest(requestId);
    setErrorMessage('');
    try {
      const response = await api.patch(`/mentorship-requests/${requestId}/`, {
        status,
      });
      setRequests((prev) =>
        prev.map((request) =>
          request.id === requestId ? response.data : request
        )
      );
      setSuccessMessage('Request updated.');
    } catch (error) {
      let message = 'Unable to update mentorship request.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsUpdatingRequest(null);
    }
  };

  return (
    <AppShell title="Mentorship">
      <section className="container mx-auto px-4 pb-12">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Mentorship</h2>
            <p className="mt-2 text-sm text-slate-600">
              Offer guidance or request mentorship from fellow alumni.
            </p>
          </div>
          <Link href="/dashboard">
            <Button variant="outline">Back to dashboard</Button>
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
            Loading mentorship profiles...
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <div className="space-y-4">
              {mentors.length === 0 ? (
                <Card>
                  <CardContent className="p-6 text-sm text-gray-600">
                    No mentors are available right now.
                  </CardContent>
                </Card>
              ) : (
                mentors.map((mentor) => (
                  <Card key={mentor.id}>
                    <CardHeader>
                      <CardTitle className="text-lg text-primary-800">
                        {formatName(mentor.profile_detail)}
                      </CardTitle>
                      <p className="text-sm text-gray-600">
                        {mentor.profile_detail.current_occupation ||
                          'Alumni mentor'}
                      </p>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-sm text-gray-700">
                        Expertise: {mentor.expertise || 'General guidance'}
                      </p>
                      <p className="text-sm text-gray-700">
                        Availability: {mentor.availability || 'Flexible'}
                      </p>
                      <p className="text-sm text-gray-600">
                        {mentor.bio || 'No mentor bio provided.'}
                      </p>
                      {mentor.profile !== myProfileId ? (
                        <div className="space-y-2">
                          <textarea
                            className="min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            placeholder="Add a short request message"
                            value={requestMessages[mentor.id] || ''}
                            onChange={(event) =>
                              setRequestMessages((prev) => ({
                                ...prev,
                                [mentor.id]: event.target.value,
                              }))
                            }
                          />
                          <Button
                            className="bg-primary-800 hover:bg-primary-900"
                            onClick={() => handleRequestMentor(mentor.id)}
                          >
                            Request mentorship
                          </Button>
                        </div>
                      ) : (
                        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold uppercase text-emerald-700">
                          This is your mentor profile
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))
              )}
            </div>

            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Your mentor profile</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">
                      Expertise
                    </label>
                    <Input
                      value={mentorForm.expertise}
                      onChange={(event) =>
                        setMentorForm((prev) => ({
                          ...prev,
                          expertise: event.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">Bio</label>
                    <textarea
                      className="min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      value={mentorForm.bio}
                      onChange={(event) =>
                        setMentorForm((prev) => ({
                          ...prev,
                          bio: event.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">
                      Availability
                    </label>
                    <Input
                      value={mentorForm.availability}
                      onChange={(event) =>
                        setMentorForm((prev) => ({
                          ...prev,
                          availability: event.target.value,
                        }))
                      }
                    />
                  </div>
                  <label className="flex items-center gap-2 text-sm text-gray-600">
                    <input
                      type="checkbox"
                      checked={mentorForm.is_active}
                      onChange={(event) =>
                        setMentorForm((prev) => ({
                          ...prev,
                          is_active: event.target.checked,
                        }))
                      }
                    />
                    Accept mentorship requests
                  </label>
                  <Button
                    className="w-full bg-primary-800 hover:bg-primary-900"
                    onClick={handleMentorSave}
                    disabled={isSaving}
                  >
                    {isSaving ? 'Saving...' : 'Save mentor profile'}
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Incoming requests</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {incomingRequests.length === 0 ? (
                    <p className="text-sm text-gray-500">
                      No mentorship requests yet.
                    </p>
                  ) : (
                    incomingRequests.map((request) => (
                      <div
                        key={request.id}
                        className="rounded-lg border border-gray-200 p-4"
                      >
                        <p className="font-medium text-gray-900">
                          {formatName(request.mentee_detail)}
                        </p>
                        <p className="text-xs text-gray-500">
                          Status: {request.status}
                        </p>
                        {request.message ? (
                          <p className="mt-2 text-sm text-gray-600">
                            "{request.message}"
                          </p>
                        ) : null}
                        {request.status === 'pending' ? (
                          <div className="mt-3 flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              className="bg-primary-800 hover:bg-primary-900"
                              onClick={() =>
                                handleRequestStatus(request.id, 'approved')
                              }
                              disabled={isUpdatingRequest === request.id}
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                handleRequestStatus(request.id, 'declined')
                              }
                              disabled={isUpdatingRequest === request.id}
                            >
                              Decline
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Your requests</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {outgoingRequests.length === 0 ? (
                    <p className="text-sm text-gray-500">
                      No mentorship requests sent.
                    </p>
                  ) : (
                    outgoingRequests.map((request) => (
                      <div
                        key={request.id}
                        className="rounded-lg border border-gray-200 p-4"
                      >
                        <p className="font-medium text-gray-900">
                          {formatName(request.mentor_detail.profile_detail)}
                        </p>
                        <p className="text-xs text-gray-500">
                          Status: {request.status}
                        </p>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </section>
    </AppShell>
  );
}
