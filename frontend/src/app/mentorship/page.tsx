'use client';

import { useEffect, useMemo, useState } from 'react';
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

  const suggestedMentors = useMemo(
    () => mentors.filter((mentor) => mentor.profile !== myProfileId).slice(0, 3),
    [mentors, myProfileId]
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
      <DashboardLayout
        rightSidebar={
          myMentorProfile ? (
            <SectionCard title="Your mentor profile">
              <div className="space-y-3 text-sm text-muted-foreground">
                <p>
                  <span className="font-medium text-foreground">Expertise:</span>{' '}
                  {myMentorProfile.expertise || 'General guidance'}
                </p>
                <p>
                  <span className="font-medium text-foreground">Availability:</span>{' '}
                  {myMentorProfile.availability || 'Flexible'}
                </p>
                <p>
                  <span className="font-medium text-foreground">Status:</span>{' '}
                  {myMentorProfile.is_active ? 'Accepting requests' : 'Paused'}
                </p>
              </div>
            </SectionCard>
          ) : (
            <SectionCard title="Suggested mentors">
              <div className="space-y-3">
                {suggestedMentors.length === 0 ? (
                  <EmptyState
                    title="No mentors available"
                    description="Check back for new mentor profiles."
                  />
                ) : (
                  suggestedMentors.map((mentor) => (
                    <div
                      key={mentor.id}
                      className="rounded-lg border border-border p-3"
                    >
                      <p className="text-sm font-medium text-foreground">
                        {formatName(mentor.profile_detail)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {mentor.profile_detail.current_occupation || 'Alumni mentor'}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </SectionCard>
          )
        }
      >
        <PageHeader
          title="Mentorship"
          subtitle="Offer guidance or request mentorship from fellow alumni."
        />

        {errorMessage ? (
          <AlertBanner variant="error" title="Unable to load mentorship">
            {errorMessage}
          </AlertBanner>
        ) : null}

        {successMessage ? (
          <AlertBanner variant="success">{successMessage}</AlertBanner>
        ) : null}

        {isLoading ? (
          <SkeletonLoader rows={4} />
        ) : (
          <>
            <SectionCard title="Mentor profiles">
              {mentors.length === 0 ? (
                <EmptyState
                  title="No mentors are available right now"
                  description="Check back for new mentor profiles."
                />
              ) : (
                <div className="space-y-4">
                  {mentors.map((mentor) => (
                    <Card key={mentor.id}>
                      <CardHeader>
                        <CardTitle className="text-lg text-primary-800">
                          {formatName(mentor.profile_detail)}
                        </CardTitle>
                        <p className="text-sm text-muted-foreground">
                          {mentor.profile_detail.current_occupation || 'Alumni mentor'}
                        </p>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <p className="text-sm text-muted-foreground">
                          Expertise: {mentor.expertise || 'General guidance'}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Availability: {mentor.availability || 'Flexible'}
                        </p>
                        <p className="text-sm text-muted-foreground">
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
                            <PrimaryButton onClick={() => handleRequestMentor(mentor.id)}>
                              Request mentorship
                            </PrimaryButton>
                          </div>
                        ) : (
                          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold uppercase text-emerald-700">
                            This is your mentor profile
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </SectionCard>

            <SectionCard title="Your mentor profile">
              <div className="space-y-3">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">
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
                  <label className="text-sm font-medium text-foreground">Bio</label>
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
                  <label className="text-sm font-medium text-foreground">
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
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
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
                <PrimaryButton
                  className="w-full"
                  onClick={handleMentorSave}
                  disabled={isSaving}
                >
                  {isSaving ? 'Saving...' : 'Save mentor profile'}
                </PrimaryButton>
              </div>
            </SectionCard>

            <SectionCard title="Incoming requests">
              {incomingRequests.length === 0 ? (
                <EmptyState
                  title="No mentorship requests yet"
                  description="When someone requests mentorship, it will appear here."
                />
              ) : (
                <div className="space-y-4">
                  {incomingRequests.map((request) => (
                    <div
                      key={request.id}
                      className="rounded-lg border border-border p-4"
                    >
                      <p className="font-medium text-foreground">
                        {formatName(request.mentee_detail)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Status: {request.status}
                      </p>
                      {request.message ? (
                        <p className="mt-2 text-sm text-muted-foreground">
                          &ldquo;{request.message}&rdquo;
                        </p>
                      ) : null}
                      {request.status === 'pending' ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <PrimaryButton
                            size="sm"
                            onClick={() =>
                              handleRequestStatus(request.id, 'approved')
                            }
                            disabled={isUpdatingRequest === request.id}
                          >
                            Approve
                          </PrimaryButton>
                          <SecondaryButton
                            size="sm"
                            onClick={() =>
                              handleRequestStatus(request.id, 'declined')
                            }
                            disabled={isUpdatingRequest === request.id}
                          >
                            Decline
                          </SecondaryButton>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>

            <SectionCard title="Your requests">
              {outgoingRequests.length === 0 ? (
                <EmptyState
                  title="No mentorship requests sent"
                  description="Find a mentor and request guidance."
                />
              ) : (
                <div className="space-y-4">
                  {outgoingRequests.map((request) => (
                    <div
                      key={request.id}
                      className="rounded-lg border border-border p-4"
                    >
                      <p className="font-medium text-foreground">
                        {formatName(request.mentor_detail.profile_detail)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Status: {request.status}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </>
        )}
      </DashboardLayout>
    </AppShell>
  );
}
