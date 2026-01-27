'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import axios from 'axios';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { PrimaryButton, SecondaryButton } from '@/components/ui/action-button';
import { AlertBanner } from '@/components/ui/alert-banner';
import { PageHeader } from '@/components/ui/page-header';
import { SectionCard } from '@/components/ui/section-card';
import { SkeletonLoader } from '@/components/ui/skeleton-loader';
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
  role: string;
  approval_status: string;
  program: string;
  graduation_year: number | null;
  current_occupation: string;
  contact_email: string;
  contact_phone: string;
};

const roleOptions = [
  { value: 'alumni', label: 'Alumni' },
  { value: 'student', label: 'Student' },
  { value: 'staff', label: 'Faculty/Staff' },
  { value: 'admin', label: 'Admin' },
  { value: 'moderator', label: 'Moderator' },
  { value: 'employer', label: 'Employer' },
];

const statusStyles: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-700',
  approved: 'bg-emerald-100 text-emerald-700',
  rejected: 'bg-rose-100 text-rose-700',
};

const formatName = (profile: Profile) => {
  const fullName = `${profile.user.first_name} ${profile.user.last_name}`.trim();
  return fullName || profile.user.username;
};

export default function AdminPage() {
  const [viewerRole, setViewerRole] = useState('');
  const [viewerProfileId, setViewerProfileId] = useState<number | null>(null);
  const [isAccessChecked, setIsAccessChecked] = useState(false);
  const [pendingProfiles, setPendingProfiles] = useState<Profile[]>([]);
  const [rosterProfiles, setRosterProfiles] = useState<Profile[]>([]);
  const [pendingLoading, setPendingLoading] = useState(true);
  const [rosterLoading, setRosterLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleEdits, setRoleEdits] = useState<Record<number, string>>({});
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);
  const [roleSavingId, setRoleSavingId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const isAdmin = viewerRole === 'admin' || viewerRole === 'moderator';

  useEffect(() => {
    let isActive = true;
    const loadViewer = async () => {
      try {
        const response = await api.get('/profile/me/');
        if (!isActive) {
          return;
        }
        setViewerRole(response.data?.profile?.role || '');
        setViewerProfileId(response.data?.profile?.id || null);
      } catch (error) {
        if (!isActive) {
          return;
        }
        setErrorMessage('Unable to verify admin access.');
      } finally {
        if (isActive) {
          setIsAccessChecked(true);
        }
      }
    };

    loadViewer();
    return () => {
      isActive = false;
    };
  }, []);

  const loadPending = async () => {
    setPendingLoading(true);
    setErrorMessage('');
    try {
      const response = await api.get('/profiles/', {
        params: { approval_status: 'pending' },
      });
      setPendingProfiles(response.data || []);
    } catch (error) {
      let message = 'Unable to load pending approvals.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setPendingLoading(false);
    }
  };

  const loadRoster = async (query = '') => {
    setRosterLoading(true);
    setErrorMessage('');
    try {
      const response = await api.get('/profiles/', {
        params: query ? { q: query } : undefined,
      });
      const profiles: Profile[] = response.data || [];
      setRosterProfiles(profiles);
      const nextEdits: Record<number, string> = {};
      profiles.forEach((profile) => {
        nextEdits[profile.id] = profile.role;
      });
      setRoleEdits(nextEdits);
    } catch (error) {
      let message = 'Unable to load user roster.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setRosterLoading(false);
    }
  };

  useEffect(() => {
    if (!isAccessChecked || !isAdmin) {
      return;
    }
    loadPending();
    loadRoster();
  }, [isAccessChecked, isAdmin]);

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    loadRoster(search.trim());
  };

  const handleApproval = async (profileId: number, status: string) => {
    setActionLoadingId(profileId);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      await api.patch(`/profiles/${profileId}/`, { approval_status: status });
      setSuccessMessage(
        status === 'approved' ? 'Profile approved.' : 'Profile rejected.'
      );
      setPendingProfiles((prev) => prev.filter((item) => item.id !== profileId));
      setRosterProfiles((prev) =>
        prev.map((item) =>
          item.id === profileId ? { ...item, approval_status: status } : item
        )
      );
    } catch (error) {
      let message = 'Unable to update approval status.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleRoleChange = (profileId: number, role: string) => {
    if (profileId === viewerProfileId) {
      return;
    }
    setRoleEdits((prev) => ({ ...prev, [profileId]: role }));
  };

  const handleSaveRole = async (profile: Profile) => {
    if (profile.id === viewerProfileId) {
      return;
    }
    const nextRole = roleEdits[profile.id] || profile.role;
    if (nextRole === profile.role) {
      return;
    }
    setRoleSavingId(profile.id);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      await api.patch(`/profiles/${profile.id}/`, { role: nextRole });
      setRosterProfiles((prev) =>
        prev.map((item) =>
          item.id === profile.id ? { ...item, role: nextRole } : item
        )
      );
      setSuccessMessage('Role updated.');
    } catch (error) {
      let message = 'Unable to update role.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setRoleSavingId(null);
    }
  };

  const pendingCountLabel = useMemo(() => {
    if (pendingLoading) {
      return 'Loading...';
    }
    if (!pendingProfiles.length) {
      return 'No pending approvals.';
    }
    return `${pendingProfiles.length} pending approval${
      pendingProfiles.length === 1 ? '' : 's'
    }.`;
  }, [pendingLoading, pendingProfiles]);

  return (
    <AppShell title="Admin approvals">
      <DashboardLayout
        rightSidebar={
          <div className="space-y-6">
            <SectionCard title="Pending approvals">
              <p className="text-sm text-muted-foreground">{pendingCountLabel}</p>
            </SectionCard>
            <SectionCard title="Roster totals">
              <p className="text-sm text-muted-foreground">
                {rosterLoading
                  ? 'Loading roster...'
                  : `${rosterProfiles.length} profiles loaded`}
              </p>
            </SectionCard>
          </div>
        }
      >
        <PageHeader
          title="Admin console"
          subtitle="Review new alumni accounts, approve access, and manage roles."
        />

        {errorMessage ? (
          <AlertBanner variant="error">{errorMessage}</AlertBanner>
        ) : null}

        {successMessage ? (
          <AlertBanner variant="success">{successMessage}</AlertBanner>
        ) : null}

        {!isAccessChecked ? (
          <SkeletonLoader rows={3} />
        ) : !isAdmin ? (
          <AlertBanner variant="warning" title="Access restricted">
            You do not have permission to access this page.
          </AlertBanner>
        ) : (
          <div className="space-y-6">
            <SectionCard title="Pending approvals" description={pendingCountLabel}>
              {pendingLoading ? (
                <p className="text-sm text-muted-foreground">
                  Loading pending profiles...
                </p>
              ) : pendingProfiles.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No pending approvals right now.
                </p>
              ) : (
                <div className="space-y-4">
                  {pendingProfiles.map((profile) => (
                    <div
                      key={profile.id}
                      className="flex flex-col gap-4 rounded-xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                          <span>{formatName(profile)}</span>
                          <span className="text-xs font-medium text-muted-foreground">
                            @{profile.user.username}
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
                          <span className="rounded-full bg-accent px-2 py-1">
                            {profile.role}
                          </span>
                          <span className="rounded-full bg-accent px-2 py-1">
                            {profile.program || 'No program'}
                          </span>
                          <span className="rounded-full bg-accent px-2 py-1">
                            {profile.graduation_year || 'Year N/A'}
                          </span>
                          {profile.contact_email ? (
                            <span className="rounded-full bg-accent px-2 py-1">
                              {profile.contact_email}
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <PrimaryButton
                          type="button"
                          onClick={() => handleApproval(profile.id, 'approved')}
                          disabled={actionLoadingId === profile.id}
                        >
                          Approve
                        </PrimaryButton>
                        <SecondaryButton
                          type="button"
                          className="border-rose-200 text-rose-700 hover:bg-rose-50"
                          onClick={() => handleApproval(profile.id, 'rejected')}
                          disabled={actionLoadingId === profile.id}
                        >
                          Reject
                        </SecondaryButton>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>

            <SectionCard title="Role management">
              <form
                className="flex flex-col gap-3 sm:flex-row"
                onSubmit={handleSearch}
              >
                <Input
                  placeholder="Search by name, program, or username"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
                <PrimaryButton type="submit">Search</PrimaryButton>
              </form>

              {rosterLoading ? (
                <p className="text-sm text-muted-foreground">Loading profiles...</p>
              ) : rosterProfiles.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No profiles match your search.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {rosterProfiles.map((profile) => {
                    const selectedRole = roleEdits[profile.id] || profile.role;
                    const isSelf = profile.id === viewerProfileId;
                    return (
                      <div
                        key={profile.id}
                        className="flex flex-col gap-3 rounded-xl border border-border p-4 md:flex-row md:items-center md:justify-between"
                      >
                        <div>
                          <div className="text-sm font-semibold text-foreground">
                            {formatName(profile)}{' '}
                            <span className="text-xs font-medium text-muted-foreground">
                              @{profile.user.username}
                            </span>
                            {isSelf ? (
                              <span className="ml-2 text-xs font-medium text-emerald-600">
                                Current admin
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
                            <span
                              className={`rounded-full px-2 py-1 ${
                                statusStyles[profile.approval_status] ||
                                'bg-accent text-muted-foreground'
                              }`}
                            >
                              {profile.approval_status}
                            </span>
                            <span className="rounded-full bg-accent px-2 py-1">
                              {profile.program || 'No program'}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <select
                            value={selectedRole}
                            onChange={(event) =>
                              handleRoleChange(profile.id, event.target.value)
                            }
                            disabled={isSelf}
                            className="h-10 rounded-lg border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                          >
                            {roleOptions.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                          <SecondaryButton
                            type="button"
                            onClick={() => handleSaveRole(profile)}
                            disabled={
                              roleSavingId === profile.id ||
                              selectedRole === profile.role ||
                              isSelf
                            }
                          >
                            {roleSavingId === profile.id ? 'Saving...' : 'Save role'}
                          </SecondaryButton>
                        </div>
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
