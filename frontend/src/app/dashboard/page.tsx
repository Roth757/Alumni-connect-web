'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import axios from 'axios';
import { cn } from '@/lib/utils';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { AlertBanner } from '@/components/ui/alert-banner';
import { PrimaryButton, SecondaryButton } from '@/components/ui/action-button';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { SectionCard } from '@/components/ui/section-card';
import { SkeletonLoader } from '@/components/ui/skeleton-loader';
import {
  fetchAccountSettings,
  fetchCurrentProfile,
  fetchDashboardActivity,
  fetchDashboardSummary,
  updateAccountSettings,
  updateCurrentProfile,
  type AccountSettings,
  type DashboardActivityItem,
  type DashboardSummaryResponse,
} from '@/lib/dashboard';
import { clearProfileMeCache } from '@/lib/feed';
import {
  getMaxGraduationYear,
  isGraduationYearInput,
  MIN_GRADUATION_YEAR,
  validateGraduationYear,
} from '@/lib/graduation-year';

const ACTIVITY_PAGE_SIZE = 20;

type ProfileFormState = {
  first_name: string;
  last_name: string;
  email: string;
  program: string;
  graduation_year: string;
  current_occupation: string;
  contact_email: string;
  contact_phone: string;
  bio: string;
};

const emptyProfileForm: ProfileFormState = {
  first_name: '',
  last_name: '',
  email: '',
  program: '',
  graduation_year: '',
  current_occupation: '',
  contact_email: '',
  contact_phone: '',
  bio: '',
};

const getErrorMessage = (error: unknown, fallback: string) => {
  if (!axios.isAxiosError(error)) return fallback;
  const detail = error.response?.data?.detail;
  if (typeof detail === 'string' && detail.trim()) {
    return detail;
  }
  const apiError = error.response?.data?.error;
  if (typeof apiError === 'string' && apiError.trim()) {
    return apiError;
  }
  return fallback;
};

const formatStatusLabel = (value: string) =>
  value
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

const metricCardClass =
  'rounded-xl border border-border bg-card p-4 shadow-none';

const innerSurfaceClass =
  'rounded-xl border border-border bg-background/40 p-4 shadow-none';

const itemRowClass =
  'rounded-xl border border-border bg-background/30 p-3 shadow-none';

const inputClassName =
  'border-border bg-background/60 text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring';

const selectClassName =
  'h-10 w-full rounded-md border border-border bg-background/60 px-3 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

const textareaClassName =
  'min-h-[120px] w-full rounded-md border border-border bg-background/60 px-3 py-2 text-sm text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

type MetricCardProps = {
  label: string;
  value: number;
};

function MetricCard({ label, value }: MetricCardProps) {
  return (
    <div className={metricCardClass}>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold text-foreground">{value}</p>
    </div>
  );
}

export default function DashboardPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [summary, setSummary] = useState<DashboardSummaryResponse | null>(null);
  const [settings, setSettings] = useState<AccountSettings | null>(null);
  const [profileForm, setProfileForm] =
    useState<ProfileFormState>(emptyProfileForm);
  const [activityItems, setActivityItems] = useState<DashboardActivityItem[]>(
    []
  );
  const [activityPage, setActivityPage] = useState(1);
  const [activityTotal, setActivityTotal] = useState(0);
  const [hasMoreActivity, setHasMoreActivity] = useState(false);

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [isLoadingMoreActivity, setIsLoadingMoreActivity] = useState(false);

  const [profileMessage, setProfileMessage] = useState('');
  const [settingsMessage, setSettingsMessage] = useState('');
  const [actionError, setActionError] = useState('');

  const maxGraduationYear = getMaxGraduationYear();

  const loadActivity = useCallback(async (page: number, append = false) => {
    const response = await fetchDashboardActivity(page, ACTIVITY_PAGE_SIZE);
    setActivityPage(response.page);
    setActivityTotal(response.total);
    setHasMoreActivity(response.has_next);
    setActivityItems((prev) =>
      append ? [...prev, ...response.items] : response.items
    );
  }, []);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');
    setActionError('');

    try {
      const [summaryResponse, settingsResponse, profileResponse] =
        await Promise.all([
          fetchDashboardSummary(),
          fetchAccountSettings(),
          fetchCurrentProfile(),
        ]);

      setSummary(summaryResponse);
      setSettings(settingsResponse);
      setProfileForm({
        first_name: profileResponse.user?.first_name || '',
        last_name: profileResponse.user?.last_name || '',
        email: profileResponse.user?.email || '',
        program: profileResponse.profile?.program || '',
        graduation_year: profileResponse.profile?.graduation_year
          ? String(profileResponse.profile.graduation_year)
          : '',
        current_occupation: profileResponse.profile?.current_occupation || '',
        contact_email: profileResponse.profile?.contact_email || '',
        contact_phone: profileResponse.profile?.contact_phone || '',
        bio: profileResponse.profile?.bio || '',
      });
      await loadActivity(1);
    } catch (error) {
      setLoadError(
        getErrorMessage(
          error,
          'Unable to load dashboard data. Please try again.'
        )
      );
    } finally {
      setIsLoading(false);
    }
  }, [loadActivity]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const jobApplicationRows = useMemo(() => {
    if (!summary) return [];
    return Object.entries(summary.metrics.job_applications_by_status).sort(
      ([a], [b]) => a.localeCompare(b)
    );
  }, [summary]);

  const totalJobApplications = useMemo(
    () =>
      jobApplicationRows.reduce(
        (total, [, count]) => total + Number(count || 0),
        0
      ),
    [jobApplicationRows]
  );

  const handleProfileChange = <T extends keyof ProfileFormState>(
    field: T,
    value: ProfileFormState[T]
  ) => {
    setProfileForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleProfileSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActionError('');
    setProfileMessage('');
    setSettingsMessage('');

    const graduationYearError = validateGraduationYear(
      profileForm.graduation_year
    );
    if (graduationYearError) {
      setActionError(graduationYearError);
      return;
    }

    setIsSavingProfile(true);
    try {
      await updateCurrentProfile({
        first_name: profileForm.first_name,
        last_name: profileForm.last_name,
        email: profileForm.email,
        program: profileForm.program,
        graduation_year: profileForm.graduation_year
          ? Number(profileForm.graduation_year)
          : null,
        current_occupation: profileForm.current_occupation,
        contact_email: profileForm.contact_email,
        contact_phone: profileForm.contact_phone,
        bio: profileForm.bio,
      });
      clearProfileMeCache();
      setProfileMessage('Profile updated successfully.');
      setIsEditingProfile(false);
      const [nextSummary] = await Promise.all([
        fetchDashboardSummary(),
        loadActivity(1),
      ]);
      setSummary(nextSummary);
    } catch (error) {
      setActionError(
        getErrorMessage(error, 'Unable to save your profile. Please try again.')
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSettingsChange = <T extends keyof AccountSettings>(
    field: T,
    value: AccountSettings[T]
  ) => {
    if (!settings) return;
    setSettings((prev) => {
      if (!prev) return prev;
      return { ...prev, [field]: value };
    });
  };

  const handleSettingsSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!settings) return;
    setActionError('');
    setSettingsMessage('');
    setProfileMessage('');
    setIsSavingSettings(true);

    try {
      const nextSettings = await updateAccountSettings({
        email_notifications_enabled: settings.email_notifications_enabled,
        push_notifications_enabled: settings.push_notifications_enabled,
        event_notifications_enabled: settings.event_notifications_enabled,
        mentorship_notifications_enabled:
          settings.mentorship_notifications_enabled,
        job_notifications_enabled: settings.job_notifications_enabled,
        csr_notifications_enabled: settings.csr_notifications_enabled,
        profile_visibility: settings.profile_visibility,
        network_visibility: settings.network_visibility,
        activity_visibility: settings.activity_visibility,
        allow_connection_requests: settings.allow_connection_requests,
      });
      setSettings(nextSettings);
      setSettingsMessage('Account settings updated successfully.');
      await loadActivity(1);
    } catch (error) {
      setActionError(
        getErrorMessage(error, 'Unable to save settings. Please try again.')
      );
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleLoadMoreActivity = async () => {
    setIsLoadingMoreActivity(true);
    setActionError('');
    try {
      await loadActivity(activityPage + 1, true);
    } catch (error) {
      setActionError(
        getErrorMessage(error, 'Unable to load additional activity items.')
      );
    } finally {
      setIsLoadingMoreActivity(false);
    }
  };

  const rightSidebar = summary ? (
    <div className="space-y-6">
      <SectionCard title="Recent event registrations">
        {summary.recent.events.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No event registrations yet.
          </p>
        ) : (
          <div className="space-y-3">
            {summary.recent.events.map((eventItem) => (
              <div key={eventItem.id} className={itemRowClass}>
                <p className="text-sm font-medium text-foreground">
                  {eventItem.title}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatStatusLabel(eventItem.status)} ·{' '}
                  {new Date(eventItem.registered_at).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard title="Recent CSR activity">
        {summary.recent.csr_history.length === 0 ? (
          <p className="text-sm text-muted-foreground">No CSR activity yet.</p>
        ) : (
          <div className="space-y-3">
            {summary.recent.csr_history.map((csrItem) => (
              <div key={csrItem.id} className={itemRowClass}>
                <p className="text-sm font-medium text-foreground">
                  {csrItem.title}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatStatusLabel(csrItem.status)} ·{' '}
                  {new Date(csrItem.joined_at).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  ) : null;

  return (
    <AppShell title="Dashboard">
      <DashboardLayout rightSidebar={rightSidebar}>
        <div className="space-y-6">
          <PageHeader
            title="My dashboard"
            subtitle="Manage your profile, review engagement activity, and control account settings."
          />

          {loadError ? (
            <AlertBanner variant="error" title="Unable to load dashboard">
              {loadError}
            </AlertBanner>
          ) : null}

          {actionError ? (
            <AlertBanner variant="error" title="Action failed">
              {actionError}
            </AlertBanner>
          ) : null}

          {profileMessage ? (
            <AlertBanner variant="success">{profileMessage}</AlertBanner>
          ) : null}
          {settingsMessage ? (
            <AlertBanner variant="success">{settingsMessage}</AlertBanner>
          ) : null}

          {isLoading || !summary || !settings ? (
            <SkeletonLoader rows={10} />
          ) : (
            <>
              <SectionCard
                title="Profile summary"
                description="Your public profile information shown in the alumni network."
                actions={
                  isEditingProfile ? (
                    <SecondaryButton
                      type="button"
                      onClick={() => setIsEditingProfile(false)}
                      disabled={isSavingProfile}
                    >
                      Cancel
                    </SecondaryButton>
                  ) : (
                    <SecondaryButton
                      type="button"
                      onClick={() => setIsEditingProfile(true)}
                    >
                      Edit profile
                    </SecondaryButton>
                  )
                }
              >
                {isEditingProfile ? (
                  <form className="space-y-4" onSubmit={handleProfileSubmit}>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <label
                          className="text-sm font-medium text-foreground"
                          htmlFor="first_name"
                        >
                          First name
                        </label>
                        <Input
                          id="first_name"
                          value={profileForm.first_name}
                          onChange={(event) =>
                            handleProfileChange('first_name', event.target.value)
                          }
                          disabled={isSavingProfile}
                          className={inputClassName}
                        />
                      </div>
                      <div className="space-y-2">
                        <label
                          className="text-sm font-medium text-foreground"
                          htmlFor="last_name"
                        >
                          Last name
                        </label>
                        <Input
                          id="last_name"
                          value={profileForm.last_name}
                          onChange={(event) =>
                            handleProfileChange('last_name', event.target.value)
                          }
                          disabled={isSavingProfile}
                          className={inputClassName}
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <label
                          className="text-sm font-medium text-foreground"
                          htmlFor="email"
                        >
                          Email
                        </label>
                        <Input
                          id="email"
                          type="email"
                          value={profileForm.email}
                          onChange={(event) =>
                            handleProfileChange('email', event.target.value)
                          }
                          disabled={isSavingProfile}
                          className={inputClassName}
                        />
                      </div>
                      <div className="space-y-2">
                        <label
                          className="text-sm font-medium text-foreground"
                          htmlFor="program"
                        >
                          Program
                        </label>
                        <Input
                          id="program"
                          value={profileForm.program}
                          onChange={(event) =>
                            handleProfileChange('program', event.target.value)
                          }
                          disabled={isSavingProfile}
                          className={inputClassName}
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <label
                          className="text-sm font-medium text-foreground"
                          htmlFor="graduation_year"
                        >
                          Graduation year
                        </label>
                        <Input
                          id="graduation_year"
                          type="number"
                          min={MIN_GRADUATION_YEAR}
                          max={maxGraduationYear}
                          value={profileForm.graduation_year}
                          onChange={(event) => {
                            const value = event.target.value;
                            if (!isGraduationYearInput(value)) {
                              return;
                            }
                            handleProfileChange('graduation_year', value);
                          }}
                          disabled={isSavingProfile}
                          className={inputClassName}
                        />
                      </div>
                      <div className="space-y-2">
                        <label
                          className="text-sm font-medium text-foreground"
                          htmlFor="current_occupation"
                        >
                          Occupation
                        </label>
                        <Input
                          id="current_occupation"
                          value={profileForm.current_occupation}
                          onChange={(event) =>
                            handleProfileChange(
                              'current_occupation',
                              event.target.value
                            )
                          }
                          disabled={isSavingProfile}
                          className={inputClassName}
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <label
                          className="text-sm font-medium text-foreground"
                          htmlFor="contact_email"
                        >
                          Contact email
                        </label>
                        <Input
                          id="contact_email"
                          type="email"
                          value={profileForm.contact_email}
                          onChange={(event) =>
                            handleProfileChange(
                              'contact_email',
                              event.target.value
                            )
                          }
                          disabled={isSavingProfile}
                          className={inputClassName}
                        />
                      </div>
                      <div className="space-y-2">
                        <label
                          className="text-sm font-medium text-foreground"
                          htmlFor="contact_phone"
                        >
                          Contact phone
                        </label>
                        <Input
                          id="contact_phone"
                          value={profileForm.contact_phone}
                          onChange={(event) =>
                            handleProfileChange(
                              'contact_phone',
                              event.target.value
                            )
                          }
                          disabled={isSavingProfile}
                          className={inputClassName}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label
                        className="text-sm font-medium text-foreground"
                        htmlFor="bio"
                      >
                        Bio
                      </label>
                      <textarea
                        id="bio"
                        className={textareaClassName}
                        value={profileForm.bio}
                        onChange={(event) =>
                          handleProfileChange('bio', event.target.value)
                        }
                        disabled={isSavingProfile}
                      />
                    </div>

                    <div className="flex justify-end">
                      <PrimaryButton type="submit" disabled={isSavingProfile}>
                        {isSavingProfile
                          ? 'Saving profile...'
                          : 'Save profile'}
                      </PrimaryButton>
                    </div>
                  </form>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className={metricCardClass}>
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">
                        Name
                      </p>
                      <p className="mt-2 text-base font-semibold text-foreground">
                        {summary.profile_summary.full_name}
                      </p>
                    </div>
                    <div className={metricCardClass}>
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">
                        Email
                      </p>
                      <p className="mt-2 text-base font-semibold text-foreground">
                        {summary.profile_summary.email || 'Not set'}
                      </p>
                    </div>
                    <div className={metricCardClass}>
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">
                        Program
                      </p>
                      <p className="mt-2 text-base font-semibold text-foreground">
                        {summary.profile_summary.program || 'Not set'}
                      </p>
                    </div>
                    <div className={metricCardClass}>
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">
                        Occupation
                      </p>
                      <p className="mt-2 text-base font-semibold text-foreground">
                        {summary.profile_summary.headline || 'Not set'}
                      </p>
                    </div>
                  </div>
                )}
              </SectionCard>

              <SectionCard
                title="Engagement summary"
                description="Live metrics from your account activity."
              >
                <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                  <MetricCard
                    label="Connected networks"
                    value={summary.metrics.connected_networks}
                  />
                  <MetricCard
                    label="Pending requests sent"
                    value={summary.metrics.pending_connection_requests.sent}
                  />
                  <MetricCard
                    label="Pending requests received"
                    value={summary.metrics.pending_connection_requests.received}
                  />
                  <MetricCard
                    label="Active mentorships"
                    value={summary.metrics.active_mentorships}
                  />
                  <MetricCard
                    label="Registered events"
                    value={summary.metrics.registered_events}
                  />
                  <MetricCard
                    label="CSR participation"
                    value={summary.metrics.csr_participation}
                  />
                </div>

                <div className={cn('mt-6', innerSurfaceClass)}>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Job applications ({totalJobApplications})
                  </p>
                  {jobApplicationRows.length === 0 ? (
                    <p className="mt-2 text-sm text-muted-foreground">
                      No job applications yet.
                    </p>
                  ) : (
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      {jobApplicationRows.map(([status, count]) => (
                        <div
                          key={status}
                          className="flex items-center justify-between rounded-lg border border-border bg-background/30 px-3 py-2 text-sm"
                        >
                          <span className="text-muted-foreground">
                            {formatStatusLabel(status)}
                          </span>
                          <span className="font-semibold text-foreground">
                            {count}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </SectionCard>

              <SectionCard
                title="Activity log"
                description="Recent sign-in and engagement activity for your account."
              >
                {activityItems.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No activity recorded yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {activityItems.map((item, index) => (
                      <div
                        key={`${item.activity_type}-${item.created_at}-${index}`}
                        className={itemRowClass}
                      >
                        <p className="text-sm font-medium text-foreground">
                          {item.description}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatStatusLabel(item.activity_type)} ·{' '}
                          {new Date(item.created_at).toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-6 flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">
                    Showing {activityItems.length} of {activityTotal} activity
                    items
                  </p>
                  {hasMoreActivity ? (
                    <SecondaryButton
                      type="button"
                      onClick={handleLoadMoreActivity}
                      disabled={isLoadingMoreActivity}
                    >
                      {isLoadingMoreActivity ? 'Loading...' : 'Load more'}
                    </SecondaryButton>
                  ) : null}
                </div>
              </SectionCard>

              <form className="space-y-6" onSubmit={handleSettingsSubmit}>
                <SectionCard
                  title="Notification preferences"
                  description="Control which account and feature updates you receive."
                >
                  <div className="space-y-3 text-sm text-muted-foreground">
                    <label className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 rounded border-border bg-background/60 text-primary-800"
                        checked={settings.email_notifications_enabled}
                        onChange={(event) =>
                          handleSettingsChange(
                            'email_notifications_enabled',
                            event.target.checked
                          )
                        }
                        disabled={isSavingSettings}
                      />
                      <span>Email notifications</span>
                    </label>
                    <label className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 rounded border-border bg-background/60 text-primary-800"
                        checked={settings.push_notifications_enabled}
                        onChange={(event) =>
                          handleSettingsChange(
                            'push_notifications_enabled',
                            event.target.checked
                          )
                        }
                        disabled={isSavingSettings}
                      />
                      <span>Push/in-app notifications</span>
                    </label>
                    <label className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 rounded border-border bg-background/60 text-primary-800"
                        checked={settings.event_notifications_enabled}
                        onChange={(event) =>
                          handleSettingsChange(
                            'event_notifications_enabled',
                            event.target.checked
                          )
                        }
                        disabled={isSavingSettings}
                      />
                      <span>Event updates</span>
                    </label>
                    <label className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 rounded border-border bg-background/60 text-primary-800"
                        checked={settings.mentorship_notifications_enabled}
                        onChange={(event) =>
                          handleSettingsChange(
                            'mentorship_notifications_enabled',
                            event.target.checked
                          )
                        }
                        disabled={isSavingSettings}
                      />
                      <span>Mentorship updates</span>
                    </label>
                    <label className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 rounded border-border bg-background/60 text-primary-800"
                        checked={settings.job_notifications_enabled}
                        onChange={(event) =>
                          handleSettingsChange(
                            'job_notifications_enabled',
                            event.target.checked
                          )
                        }
                        disabled={isSavingSettings}
                      />
                      <span>Job updates</span>
                    </label>
                    <label className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 rounded border-border bg-background/60 text-primary-800"
                        checked={settings.csr_notifications_enabled}
                        onChange={(event) =>
                          handleSettingsChange(
                            'csr_notifications_enabled',
                            event.target.checked
                          )
                        }
                        disabled={isSavingSettings}
                      />
                      <span>CSR updates</span>
                    </label>
                  </div>
                </SectionCard>

                <SectionCard
                  title="Privacy settings"
                  description="Control who can view your profile, network, and activity."
                >
                  <div className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="space-y-2">
                        <label
                          className="text-sm font-medium text-foreground"
                          htmlFor="profile_visibility"
                        >
                          Profile visibility
                        </label>
                        <select
                          id="profile_visibility"
                          className={selectClassName}
                          value={settings.profile_visibility}
                          onChange={(event) =>
                            handleSettingsChange(
                              'profile_visibility',
                              event.target
                                .value as AccountSettings['profile_visibility']
                            )
                          }
                          disabled={isSavingSettings}
                        >
                          <option value="alumni">Alumni only</option>
                          <option value="public">Public</option>
                          <option value="private">Private</option>
                        </select>
                      </div>

                      <div className="space-y-2">
                        <label
                          className="text-sm font-medium text-foreground"
                          htmlFor="network_visibility"
                        >
                          Network visibility
                        </label>
                        <select
                          id="network_visibility"
                          className={selectClassName}
                          value={settings.network_visibility}
                          onChange={(event) =>
                            handleSettingsChange(
                              'network_visibility',
                              event.target
                                .value as AccountSettings['network_visibility']
                            )
                          }
                          disabled={isSavingSettings}
                        >
                          <option value="alumni">Alumni only</option>
                          <option value="public">Public</option>
                          <option value="private">Private</option>
                        </select>
                      </div>

                      <div className="space-y-2">
                        <label
                          className="text-sm font-medium text-foreground"
                          htmlFor="activity_visibility"
                        >
                          Activity visibility
                        </label>
                        <select
                          id="activity_visibility"
                          className={selectClassName}
                          value={settings.activity_visibility}
                          onChange={(event) =>
                            handleSettingsChange(
                              'activity_visibility',
                              event.target
                                .value as AccountSettings['activity_visibility']
                            )
                          }
                          disabled={isSavingSettings}
                        >
                          <option value="alumni">Alumni only</option>
                          <option value="public">Public</option>
                          <option value="private">Private</option>
                        </select>
                      </div>
                    </div>

                    <label className="flex items-start gap-2 text-sm text-muted-foreground">
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 rounded border-border bg-background/60 text-primary-800"
                        checked={settings.allow_connection_requests}
                        onChange={(event) =>
                          handleSettingsChange(
                            'allow_connection_requests',
                            event.target.checked
                          )
                        }
                        disabled={isSavingSettings}
                      />
                      <span>
                        Allow other users to send me connection requests.
                      </span>
                    </label>
                  </div>
                </SectionCard>

                <div className="flex justify-end">
                  <PrimaryButton type="submit" disabled={isSavingSettings}>
                    {isSavingSettings ? 'Saving settings...' : 'Save settings'}
                  </PrimaryButton>
                </div>
              </form>
            </>
          )}
        </div>
      </DashboardLayout>
    </AppShell>
  );
}
