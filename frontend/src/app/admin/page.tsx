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

type ModerationAssignment = {
  id: number;
  moderator: number;
  moderator_detail: Profile;
  assigned_by: number | null;
  is_active: boolean;
  notes: string;
  assigned_at: string;
  revoked_at: string | null;
};

type MessageReport = {
  id: number;
  message: number;
  message_body: string;
  reporter: number;
  reporter_detail: Profile;
  reported_profile: number;
  reported_profile_detail: Profile;
  reason_code: string;
  details: string;
  status: string;
  assigned_moderator: number | null;
  reviewed_at: string | null;
  resolved_at: string | null;
  resolution_notes: string;
  created_at: string;
};

const roleOptions = [
  { value: 'alumni', label: 'Alumni' },
  { value: 'student', label: 'Student' },
  { value: 'staff', label: 'Faculty/Staff' },
  { value: 'admin', label: 'Admin' },
  { value: 'moderator', label: 'Moderator' },
];

const statusStyles: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-700',
  approved: 'bg-emerald-100 text-emerald-700',
  rejected: 'bg-rose-100 text-rose-700',
};

const reportStatusStyles: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-700',
  under_review: 'bg-sky-100 text-sky-700',
  action_taken: 'bg-emerald-100 text-emerald-700',
  dismissed: 'bg-slate-100 text-slate-700',
};

const reportReasonLabels: Record<string, string> = {
  harassment: 'Harassment',
  spam: 'Spam',
  hate_speech: 'Hate speech',
  fraud: 'Fraud',
  other: 'Other',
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
  const [assignments, setAssignments] = useState<ModerationAssignment[]>([]);
  const [reports, setReports] = useState<MessageReport[]>([]);

  const [pendingLoading, setPendingLoading] = useState(true);
  const [rosterLoading, setRosterLoading] = useState(true);
  const [assignmentsLoading, setAssignmentsLoading] = useState(true);
  const [reportsLoading, setReportsLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [roleEdits, setRoleEdits] = useState<Record<number, string>>({});
  const [assignmentModeratorId, setAssignmentModeratorId] = useState('');
  const [assignmentNotes, setAssignmentNotes] = useState('');

  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);
  const [roleSavingId, setRoleSavingId] = useState<number | null>(null);
  const [assignmentActionId, setAssignmentActionId] = useState<number | null>(null);
  const [reportActionId, setReportActionId] = useState<number | null>(null);
  const [isAssigningModerator, setIsAssigningModerator] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const isAdmin = viewerRole === 'admin' || viewerRole === 'moderator';
  const canManageAssignments = viewerRole === 'admin';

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

  const loadAssignments = async () => {
    setAssignmentsLoading(true);
    try {
      const response = await api.get('/moderation-assignments/');
      setAssignments(response.data || []);
    } catch (error) {
      let message = 'Unable to load moderator assignments.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setAssignmentsLoading(false);
    }
  };

  const loadReports = async () => {
    setReportsLoading(true);
    try {
      const response = await api.get('/message-reports/');
      setReports(response.data || []);
    } catch (error) {
      let message = 'Unable to load flagged messages.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setReportsLoading(false);
    }
  };

  useEffect(() => {
    if (!isAccessChecked || !isAdmin) {
      return;
    }
    setErrorMessage('');
    loadPending();
    loadRoster();
    loadAssignments();
    loadReports();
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

  const handleAssignModerator = async () => {
    if (!assignmentModeratorId) {
      setErrorMessage('Select a profile to assign.');
      return;
    }
    setIsAssigningModerator(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      await api.post('/moderation-assignments/', {
        moderator: Number(assignmentModeratorId),
        is_active: true,
        notes: assignmentNotes.trim(),
      });
      setSuccessMessage('Moderator assignment saved.');
      setAssignmentModeratorId('');
      setAssignmentNotes('');
      await loadAssignments();
    } catch (error) {
      let message = 'Unable to assign moderator.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsAssigningModerator(false);
    }
  };

  const handleToggleAssignment = async (assignment: ModerationAssignment) => {
    setAssignmentActionId(assignment.id);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      await api.patch(`/moderation-assignments/${assignment.id}/`, {
        is_active: !assignment.is_active,
      });
      setSuccessMessage(
        assignment.is_active ? 'Moderator assignment revoked.' : 'Moderator reactivated.'
      );
      await loadAssignments();
    } catch (error) {
      let message = 'Unable to update assignment.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setAssignmentActionId(null);
    }
  };

  const handleReportStatus = async (reportId: number, status: string) => {
    setReportActionId(reportId);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      await api.patch(`/message-reports/${reportId}/`, { status });
      setSuccessMessage('Report status updated.');
      await loadReports();
    } catch (error) {
      let message = 'Unable to update report status.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setReportActionId(null);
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

  const moderationCandidates = useMemo(() => {
    return rosterProfiles.filter((profile) =>
      ['staff', 'moderator', 'admin'].includes(profile.role)
    );
  }, [rosterProfiles]);

  const queuedReports = useMemo(() => {
    return reports.filter((report) =>
      ['pending', 'under_review'].includes(report.status)
    );
  }, [reports]);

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
            <SectionCard title="Moderation queue">
              <p className="text-sm text-muted-foreground">
                {reportsLoading
                  ? 'Loading queue...'
                  : `${queuedReports.length} reports need review`}
              </p>
            </SectionCard>
          </div>
        }
      >
        <PageHeader
          title="Admin console"
          subtitle="Approve profiles, manage roles, assign moderators, and review flagged messages."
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

            <SectionCard title="Moderator assignments">
              {!canManageAssignments ? (
                <p className="text-sm text-muted-foreground">
                  Only admins can assign or revoke moderators.
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
                    <select
                      value={assignmentModeratorId}
                      onChange={(event) => setAssignmentModeratorId(event.target.value)}
                      className="h-10 rounded-lg border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                    >
                      <option value="">Select staff/moderator/admin profile</option>
                      {moderationCandidates.map((profile) => (
                        <option key={profile.id} value={profile.id}>
                          {formatName(profile)} (@{profile.user.username}) - {profile.role}
                        </option>
                      ))}
                    </select>
                    <Input
                      placeholder="Assignment note"
                      value={assignmentNotes}
                      onChange={(event) => setAssignmentNotes(event.target.value)}
                    />
                    <PrimaryButton
                      type="button"
                      onClick={handleAssignModerator}
                      disabled={isAssigningModerator}
                    >
                      {isAssigningModerator ? 'Saving...' : 'Assign'}
                    </PrimaryButton>
                  </div>

                  {assignmentsLoading ? (
                    <p className="text-sm text-muted-foreground">Loading assignments...</p>
                  ) : assignments.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No moderator assignments yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {assignments.map((assignment) => (
                        <div
                          key={assignment.id}
                          className="flex flex-col gap-3 rounded-xl border border-border p-4 md:flex-row md:items-center md:justify-between"
                        >
                          <div>
                            <p className="text-sm font-semibold text-foreground">
                              {formatName(assignment.moderator_detail)} (@
                              {assignment.moderator_detail.user.username})
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {assignment.notes || 'No note'}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Assigned {new Date(assignment.assigned_at).toLocaleString()}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-full px-2 py-1 text-xs font-semibold ${
                                assignment.is_active
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {assignment.is_active ? 'Active' : 'Inactive'}
                            </span>
                            <SecondaryButton
                              type="button"
                              onClick={() => handleToggleAssignment(assignment)}
                              disabled={assignmentActionId === assignment.id}
                            >
                              {assignmentActionId === assignment.id
                                ? 'Saving...'
                                : assignment.is_active
                                ? 'Revoke'
                                : 'Reactivate'}
                            </SecondaryButton>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </SectionCard>

            <SectionCard title="Flagged message queue">
              {reportsLoading ? (
                <p className="text-sm text-muted-foreground">Loading flagged reports...</p>
              ) : reports.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No flagged messages to review.
                </p>
              ) : (
                <div className="space-y-4">
                  {reports.map((report) => (
                    <div key={report.id} className="rounded-xl border border-border p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-semibold ${
                            reportStatusStyles[report.status] ||
                            'bg-accent text-muted-foreground'
                          }`}
                        >
                          {report.status.replace('_', ' ')}
                        </span>
                        <span className="rounded-full bg-accent px-2 py-1 text-xs font-semibold text-muted-foreground">
                          {reportReasonLabels[report.reason_code] || report.reason_code}
                        </span>
                      </div>
                      <div className="mt-3 space-y-1 text-sm text-muted-foreground">
                        <p>
                          Reporter: {formatName(report.reporter_detail)} (@
                          {reporterToUsername(report)})
                        </p>
                        <p>
                          Reported profile: {formatName(report.reported_profile_detail)} (@
                          {reportedToUsername(report)})
                        </p>
                        <p>Reported at: {new Date(report.created_at).toLocaleString()}</p>
                        <p className="rounded-lg border border-border bg-accent/50 p-2 text-foreground">
                          Message: {report.message_body || 'Message preview unavailable'}
                        </p>
                        {report.details ? (
                          <p className="rounded-lg border border-border bg-background p-2">
                            Report details: {report.details}
                          </p>
                        ) : null}
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {report.status === 'pending' ? (
                          <PrimaryButton
                            type="button"
                            onClick={() => handleReportStatus(report.id, 'under_review')}
                            disabled={reportActionId === report.id}
                          >
                            {reportActionId === report.id
                              ? 'Saving...'
                              : 'Mark under review'}
                          </PrimaryButton>
                        ) : null}
                        {report.status === 'under_review' ? (
                          <>
                            <PrimaryButton
                              type="button"
                              onClick={() => handleReportStatus(report.id, 'action_taken')}
                              disabled={reportActionId === report.id}
                            >
                              {reportActionId === report.id
                                ? 'Saving...'
                                : 'Mark action taken'}
                            </PrimaryButton>
                            <SecondaryButton
                              type="button"
                              onClick={() => handleReportStatus(report.id, 'dismissed')}
                              disabled={reportActionId === report.id}
                            >
                              {reportActionId === report.id ? 'Saving...' : 'Dismiss'}
                            </SecondaryButton>
                          </>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </div>
        )}
      </DashboardLayout>
    </AppShell>
  );
}

function reporterToUsername(report: MessageReport) {
  return report.reporter_detail.user.username;
}

function reportedToUsername(report: MessageReport) {
  return report.reported_profile_detail.user.username;
}
