'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import Image from 'next/image';
import { isAxiosError } from 'axios';
import {
  Bookmark,
  BriefcaseBusiness,
  ChevronRight,
  ClipboardCheck,
  Filter,
  LineChart,
  MapPin,
  MoreHorizontal,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { type ProfileMeResponse } from '@/lib/feed';
import { getAvatarSrc } from '@/lib/identity';
import api from '@/lib/api';
import { cn } from '@/lib/utils';
import { useProfileMe } from '@/lib/hooks/use-profile-me';
import { useJobs, useInvalidateJobs } from '@/lib/hooks/use-api';
import { useQuery, useQueryClient } from '@tanstack/react-query';

type JobPost = {
  id: number;
  title: string;
  company: string;
  location: string;
  description: string;
  status: string;
  expires_at: string | null;
  application_count: number;
  has_applied: boolean;
  is_open: boolean;
  created_at: string;
};

type JobApplication = {
  id: number;
  job: number;
  applicant: number;
  status: string;
  created_at: string;
  job_detail: JobPost;
};

type ViewerState = {
  id: number | null;
  name: string;
  role: string | null;
  headline: string;
  location: string;
  avatarUrl: string | null;
  avatarVersion: number | null;
};

type JobView = 'discover' | 'saved' | 'applied';

type Filters = {
  remote: boolean;
  internship: boolean;
  fullTime: boolean;
  location: boolean;
  company: boolean;
  datePosted: boolean;
};

type Toast = {
  id: number;
  tone: 'success' | 'info' | 'error';
  message: string;
} | null;

const FILTER_LABELS: Array<{ key: keyof Filters; label: string }> = [
  { key: 'remote', label: 'Remote' },
  { key: 'internship', label: 'Internship' },
  { key: 'fullTime', label: 'Full-time' },
  { key: 'location', label: 'Location' },
  { key: 'company', label: 'Company' },
  { key: 'datePosted', label: 'Date posted' },
];

const DEFAULT_FILTERS: Filters = {
  remote: false,
  internship: false,
  fullTime: false,
  location: false,
  company: false,
  datePosted: false,
};

const SAVED_KEY = 'jobs:saved:v1';
const RECENT_KEY = 'jobs:recent:v1';
const PAGE_SIZE = 12;

const normalize = (value?: string | null) => (value || '').trim().toLowerCase();
const includesAny = (value: string, terms: string[]) => terms.some((term) => value.includes(term));
const canPost = (role?: string | null) =>
  ['alumni', 'staff', 'admin', 'moderator'].includes(role || '');

const jobText = (job: JobPost) =>
  normalize(`${job.title} ${job.company} ${job.location} ${job.description}`);

const isRemote = (job: JobPost) =>
  includesAny(jobText(job), ['remote', 'hybrid', 'wfh', 'work from home']);

const isInternship = (job: JobPost) =>
  includesAny(jobText(job), ['internship', 'intern']);

const isFullTime = (job: JobPost) =>
  includesAny(jobText(job), ['full-time', 'full time', 'permanent']);

const isRecent = (job: JobPost, days = 14) => {
  const createdAt = new Date(job.created_at).getTime();
  if (Number.isNaN(createdAt)) return false;
  return Date.now() - createdAt <= days * 24 * 60 * 60 * 1000;
};

const postedTime = (value?: string) => {
  if (!value) return 'Recently posted';
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return 'Recently posted';
  const diff = Date.now() - time;
  const hour = 60 * 60 * 1000;
  const day = 24 * hour;
  if (diff < hour) return `${Math.max(1, Math.floor(diff / (60 * 1000)))}m ago`;
  if (diff < day) return `${Math.max(1, Math.floor(diff / hour))}h ago`;
  return `${Math.max(1, Math.floor(diff / day))}d ago`;
};

const monogram = (company: string) => {
  const words = company.split(/\s+/).filter(Boolean);
  if (!words.length) return 'CO';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
};

const viewerFromPayload = (payload: ProfileMeResponse): ViewerState => {
  const fullName = `${payload.user?.first_name || ''} ${payload.user?.last_name || ''}`.trim();
  const role = payload.profile?.role || null;
  return {
    id: payload.profile?.id ?? null,
    name: fullName || payload.user?.username || 'Alumni member',
    role,
    headline: payload.profile?.current_occupation || (role ? role.replace('_', ' ') : 'Alumni member'),
    location: payload.profile?.location || 'Location not set',
    avatarUrl: payload.profile?.profile_picture_url || null,
    avatarVersion: payload.profile?.avatar_version ?? null,
  };
};

export default function JobsPage() {
  // ---- Data hooks ----
  const {
    data: jobsData,
    isLoading: isJobsLoading,
    error: jobsError,
  } = useJobs();
  const invalidateJobs = useInvalidateJobs();
  const queryClient = useQueryClient();

  const {
    data: applicationsData,
  } = useQuery<JobApplication[]>({
    queryKey: ['job-applications'],
    queryFn: async () => {
      const res = await api.get('/job-applications/');
      return res.data || [];
    },
    staleTime: 60_000,
  });

  const { data: profileData } = useProfileMe();

  const jobs = useMemo(() => (jobsData ?? []) as JobPost[], [jobsData]);
  const applications = useMemo(() => (applicationsData ?? []) as JobApplication[], [applicationsData]);

  const viewer = useMemo<ViewerState>(() => {
    if (!profileData) {
      return {
        id: null,
        name: 'Alumni member',
        role: null,
        headline: 'Alumni member',
        location: 'Location not set',
        avatarUrl: null,
        avatarVersion: null,
      };
    }
    return viewerFromPayload(profileData);
  }, [profileData]);

  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!isJobsLoading) setIsLoading(false);
  }, [isJobsLoading]);

  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (jobsError) {
      setLoadError(
        isAxiosError(jobsError)
          ? (jobsError.response?.data?.detail || jobsError.response?.data?.error || 'Unable to load job postings.')
          : 'Unable to load job postings.'
      );
    }
  }, [jobsError]);

  const [jobsView, setJobsView] = useState<JobView>('discover');
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [keywordInput, setKeywordInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [companyFilter, setCompanyFilter] = useState('');
  const [activeKeyword, setActiveKeyword] = useState('');
  const [activeLocation, setActiveLocation] = useState('');
  const [savedJobIds, setSavedJobIds] = useState<number[]>([]);
  const [hiddenJobIds, setHiddenJobIds] = useState<number[]>([]);
  const [recentSearches, setRecentSearches] = useState<Array<{ keyword: string; location: string }>>([]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [applyError, setApplyError] = useState('');
  const [toast, setToast] = useState<Toast>(null);

  const [activeJobId, setActiveJobId] = useState<number | null>(null);
  const [isApplyOpen, setIsApplyOpen] = useState(false);
  const [isJobsMenuOpen, setIsJobsMenuOpen] = useState(false);
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [openAdvancedAbove, setOpenAdvancedAbove] = useState(false);
  const [showAllApplications, setShowAllApplications] = useState(false);
  const [overflowJobId, setOverflowJobId] = useState<number | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [coverLetter, setCoverLetter] = useState('');

  const searchRef = useRef<HTMLDivElement | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);
  const advancedTriggerRef = useRef<HTMLButtonElement | null>(null);
  const advancedPanelRef = useRef<HTMLDivElement | null>(null);
  const advancedMobileSheetRef = useRef<HTMLElement | null>(null);

  const selectedJob = useMemo(() => jobs.find((job) => job.id === activeJobId) || null, [jobs, activeJobId]);

  const pushToast = useCallback((message: string, tone: 'success' | 'info' | 'error' = 'info') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  const closeAdvancedPanel = useCallback((returnFocus = true) => {
    setIsAdvancedOpen(false);
    if (returnFocus) {
      window.requestAnimationFrame(() => {
        advancedTriggerRef.current?.focus();
      });
    }
  }, []);

  const updateAdvancedPlacement = useCallback(() => {
    if (!isAdvancedOpen || isMobileViewport) return;
    const triggerRect = advancedTriggerRef.current?.getBoundingClientRect();
    if (!triggerRect) return;

    const panelHeight = advancedPanelRef.current?.offsetHeight ?? 360;
    const spaceBelow = window.innerHeight - triggerRect.bottom;
    const spaceAbove = triggerRect.top;
    setOpenAdvancedAbove(spaceBelow < panelHeight + 16 && spaceAbove > spaceBelow);
  }, [isAdvancedOpen, isMobileViewport]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = JSON.parse(window.localStorage.getItem(SAVED_KEY) || '[]');
      if (Array.isArray(saved)) setSavedJobIds(saved.filter((id) => Number.isFinite(id)));
    } catch {
      setSavedJobIds([]);
    }
    try {
      const recent = JSON.parse(window.localStorage.getItem(RECENT_KEY) || '[]');
      if (Array.isArray(recent)) {
        setRecentSearches(recent.filter((entry) => typeof entry?.keyword === 'string' && typeof entry?.location === 'string'));
      }
    } catch {
      setRecentSearches([]);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(SAVED_KEY, JSON.stringify(savedJobIds));
  }, [savedJobIds]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(recentSearches.slice(0, 5)));
  }, [recentSearches]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setActiveKeyword(keywordInput.trim());
      setActiveLocation(locationInput.trim());
    }, 300);
    return () => window.clearTimeout(timeoutId);
  }, [keywordInput, locationInput]);

  useEffect(() => {
    if (!toast) return;
    const timeoutId = window.setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, 3000);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 767px)');
    const syncViewport = () => setIsMobileViewport(mediaQuery.matches);
    syncViewport();
    mediaQuery.addEventListener('change', syncViewport);
    return () => mediaQuery.removeEventListener('change', syncViewport);
  }, []);

  useEffect(() => {
    if (!isAdvancedOpen || isMobileViewport) return;

    const schedulePlacement = () => {
      window.requestAnimationFrame(updateAdvancedPlacement);
    };

    schedulePlacement();
    window.addEventListener('resize', schedulePlacement);
    window.addEventListener('scroll', schedulePlacement, true);
    return () => {
      window.removeEventListener('resize', schedulePlacement);
      window.removeEventListener('scroll', schedulePlacement, true);
    };
  }, [isAdvancedOpen, isMobileViewport, updateAdvancedPlacement]);

  useEffect(() => {
    if (!isAdvancedOpen || isMobileViewport) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (advancedPanelRef.current?.contains(target)) return;
      if (advancedTriggerRef.current?.contains(target)) return;
      closeAdvancedPanel();
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [closeAdvancedPanel, isAdvancedOpen, isMobileViewport]);

  useEffect(() => {
    if (!isAdvancedOpen || !isMobileViewport || !advancedMobileSheetRef.current) return;

    const sheet = advancedMobileSheetRef.current;
    const focusable = Array.from(
      sheet.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )
    ).filter((element) => !element.hasAttribute('disabled'));

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    first?.focus();

    const onTrap = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || focusable.length === 0) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
        return;
      }
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };

    sheet.addEventListener('keydown', onTrap);
    return () => sheet.removeEventListener('keydown', onTrap);
  }, [isAdvancedOpen, isMobileViewport]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsApplyOpen(false);
      if (isAdvancedOpen) {
        closeAdvancedPanel();
      }
      setIsJobsMenuOpen(false);
      setOverflowJobId(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [closeAdvancedPanel, isAdvancedOpen]);

  const myApplications = useMemo(() => {
    if (viewer.id) return applications.filter((item) => item.applicant === viewer.id);
    return applications.filter((item) => item.job_detail?.has_applied);
  }, [applications, viewer.id]);

  const appliedJobIds = useMemo(() => {
    const ids = new Set<number>();
    jobs.forEach((job) => job.has_applied && ids.add(job.id));
    myApplications.forEach((item) => item.job_detail?.id && ids.add(item.job_detail.id));
    return ids;
  }, [jobs, myApplications]);

  const filteredJobs = useMemo(() => {
    const keyword = normalize(activeKeyword);
    const location = normalize(activeLocation);
    const company = normalize(companyFilter);
    return jobs.filter((job) => {
      if (hiddenJobIds.includes(job.id)) return false;
      if (jobsView === 'saved' && !savedJobIds.includes(job.id)) return false;
      if (jobsView === 'applied' && !appliedJobIds.has(job.id)) return false;
      const text = jobText(job);
      if (keyword && !text.includes(keyword)) return false;
      if (location && !normalize(job.location).includes(location) && !text.includes(location)) return false;
      if (company && !normalize(job.company).includes(company)) return false;
      if (filters.remote && !isRemote(job)) return false;
      if (filters.internship && !isInternship(job)) return false;
      if (filters.fullTime && !isFullTime(job)) return false;
      if (filters.location && !Boolean(job.location?.trim())) return false;
      if (filters.company && !Boolean(job.company?.trim())) return false;
      if (filters.datePosted && !isRecent(job)) return false;
      return true;
    });
  }, [activeKeyword, activeLocation, appliedJobIds, companyFilter, filters, hiddenJobIds, jobs, jobsView, savedJobIds]);

  const visibleJobs = useMemo(() => filteredJobs.slice(0, visibleCount), [filteredJobs, visibleCount]);
  const applicationList = showAllApplications ? myApplications : myApplications.slice(0, 3);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [activeKeyword, activeLocation, companyFilter, filters, hiddenJobIds, jobsView, savedJobIds]);

  const rememberSearch = (keyword: string, location: string) => {
    if (!keyword && !location) return;
    setRecentSearches((previous) => {
      const deduped = previous.filter((item) => !(item.keyword === keyword && item.location === location));
      return [{ keyword, location }, ...deduped].slice(0, 5);
    });
  };

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const keyword = keywordInput.trim();
    const location = locationInput.trim();
    setActiveKeyword(keyword);
    setActiveLocation(location);
    rememberSearch(keyword, location);
  };

  const toggleFilter = (key: keyof Filters) =>
    setFilters((previous) => ({ ...previous, [key]: !previous[key] }));

  const clearFilters = () => {
    setJobsView('discover');
    setFilters(DEFAULT_FILTERS);
    setKeywordInput('');
    setLocationInput('');
    setActiveKeyword('');
    setActiveLocation('');
    setCompanyFilter('');
  };

  const openApply = (jobId: number) => {
    setActiveJobId(jobId);
    setApplyError('');
    setResumeFile(null);
    setCoverLetter('');
    setIsApplyOpen(true);
    setOverflowJobId(null);
  };

  const toggleSave = (jobId: number) => {
    setSavedJobIds((previous) => {
      const saved = previous.includes(jobId);
      pushToast(saved ? 'Removed from saved jobs.' : 'Saved to My jobs.', 'success');
      return saved ? previous.filter((id) => id !== jobId) : [jobId, ...previous];
    });
  };

  const hideJob = (jobId: number) => {
    setHiddenJobIds((previous) => (previous.includes(jobId) ? previous : [...previous, jobId]));
    setOverflowJobId(null);
    pushToast('Role hidden from this feed.', 'info');
  };

  const handleApply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeJobId || !resumeFile) {
      setApplyError('Please add your resume before submitting.');
      return;
    }
    setIsSubmitting(true);
    setApplyError('');
    try {
      const payload = new FormData();
      payload.append('job', String(activeJobId));
      payload.append('resume', resumeFile);
      payload.append('cover_letter', coverLetter);
      await api.post('/job-applications/', payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      pushToast('Application submitted successfully.', 'success');
      setIsApplyOpen(false);
      invalidateJobs();
      queryClient.invalidateQueries({ queryKey: ['job-applications'] });
    } catch (error) {
      let message = 'Unable to submit application.';
      if (isAxiosError(error)) {
        message = error.response?.data?.detail || error.response?.data?.error || message;
      }
      setApplyError(message);
      pushToast(message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeFilterCount = Object.values(filters).filter(Boolean).length;

  const leftRail = (
    <div className="space-y-4">
      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardContent className="p-5">
          <div className="flex items-center gap-3">
            <Image
              src={getAvatarSrc(viewer.avatarUrl, viewer.avatarVersion)}
              alt={`${viewer.name} profile`}
              width={48}
              height={48}
              className="h-12 w-12 rounded-full border border-[#E5E7EB] object-cover"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{viewer.name}</p>
              <p className="truncate text-xs text-slate-500">{viewer.headline}</p>
              <p className="truncate text-xs text-slate-500">{viewer.location}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">Jobs menu</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0">
          <button
            type="button"
            onClick={() => {
              setJobsView('discover');
              searchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              setIsJobsMenuOpen(false);
            }}
            className={cn(
              'relative flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors',
              jobsView === 'discover'
                ? 'bg-primary-50 font-medium text-primary-900'
                : 'text-slate-700 hover:bg-slate-100'
            )}
          >
            <span
              className={cn(
                'absolute left-0 top-0 h-full w-1 rounded-r bg-primary-700 transition-opacity',
                jobsView === 'discover' ? 'opacity-100' : 'opacity-0'
              )}
            />
            <SlidersHorizontal className="h-4 w-4 text-slate-500" />
            Preferences
          </button>

          <button
            type="button"
            onClick={() => {
              setJobsView('saved');
              feedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              setIsJobsMenuOpen(false);
            }}
            className={cn(
              'relative flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors',
              jobsView === 'saved'
                ? 'bg-primary-50 font-medium text-primary-900'
                : 'text-slate-700 hover:bg-slate-100'
            )}
          >
            <span
              className={cn(
                'absolute left-0 top-0 h-full w-1 rounded-r bg-primary-700 transition-opacity',
                jobsView === 'saved' ? 'opacity-100' : 'opacity-0'
              )}
            />
            <span className="flex items-center gap-2">
              <Bookmark className="h-4 w-4 text-slate-500" />
              My jobs (Saved)
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              {savedJobIds.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setJobsView('applied');
              feedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              setIsJobsMenuOpen(false);
            }}
            className={cn(
              'relative flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors',
              jobsView === 'applied'
                ? 'bg-primary-50 font-medium text-primary-900'
                : 'text-slate-700 hover:bg-slate-100'
            )}
          >
            <span
              className={cn(
                'absolute left-0 top-0 h-full w-1 rounded-r bg-primary-700 transition-opacity',
                jobsView === 'applied' ? 'opacity-100' : 'opacity-0'
              )}
            />
            <span className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-slate-500" />
              My jobs (Applied)
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              {myApplications.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => pushToast('Career insights module is coming soon.', 'info')}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100"
          >
            <LineChart className="h-4 w-4 text-slate-500" />
            Career insights
          </button>

          <button
            type="button"
            onClick={() => {
              if (!canPost(viewer.role)) {
                pushToast('Posting is available for approved alumni and staff.', 'info');
                return;
              }
              pushToast('Post-a-job workflow is coming soon.', 'info');
            }}
            className={cn(
              'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors',
              canPost(viewer.role)
                ? 'text-primary-800 hover:bg-primary-50'
                : 'cursor-not-allowed text-slate-400'
            )}
          >
            <BriefcaseBusiness className="h-4 w-4" />
            Post a job
          </button>
        </CardContent>
      </Card>
    </div>
  );

  return (
    <AppShell title="Jobs board">
      <div className="min-h-full bg-[#F3F4F6] px-4 pb-10 md:px-6 xl:px-8">
        <div className="mx-auto mt-6 w-full max-w-[1408px]">
          <div className="grid gap-6 xl:grid-cols-[300px_minmax(640px,760px)_300px]">
            <aside className="hidden xl:block">
              <div className="sticky top-20">{leftRail}</div>
            </aside>

            <main className="min-w-0 space-y-4">
              <Card className="rounded-xl border border-[#E5E7EB] shadow-none" ref={searchRef}>
                <CardContent className="space-y-4 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h1 className="text-[20px] font-semibold text-slate-900">Jobs and internships</h1>
                      <p className="mt-1 text-sm text-slate-500">Discover career opportunities shared by alumni and staff.</p>
                    </div>
                    <Button type="button" variant="outline" className="h-10 rounded-full border-[#E5E7EB] text-slate-700 xl:hidden" onClick={() => setIsJobsMenuOpen(true)}>
                      Jobs menu
                      <ChevronRight className="ml-1 h-4 w-4" />
                    </Button>
                  </div>

                  <form className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,240px)_auto_auto]" onSubmit={submitSearch}>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <Input value={keywordInput} onChange={(event) => setKeywordInput(event.target.value)} placeholder="Keyword or title" aria-label="Keyword or title" className="h-10 rounded-full border-[#E5E7EB] bg-white pl-9 pr-9" />
                      {keywordInput ? (
                        <button type="button" aria-label="Clear keyword search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600" onClick={() => setKeywordInput('')}>
                          <X className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>

                    <div className="relative">
                      <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <Input value={locationInput} onChange={(event) => setLocationInput(event.target.value)} placeholder="Location" aria-label="Location" className="h-10 rounded-full border-[#E5E7EB] bg-white pl-9 pr-9" />
                      {locationInput ? (
                        <button type="button" aria-label="Clear location search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600" onClick={() => setLocationInput('')}>
                          <X className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>

                    <div className="relative">
                      <Button
                        ref={advancedTriggerRef}
                        type="button"
                        variant="outline"
                        className="h-10 rounded-full border-[#E5E7EB]"
                        aria-label="Open advanced filters"
                        aria-haspopup="dialog"
                        aria-expanded={isAdvancedOpen}
                        aria-controls="jobs-advanced-filters-panel"
                        onClick={() => {
                          if (isAdvancedOpen) {
                            closeAdvancedPanel(false);
                            return;
                          }
                          setIsAdvancedOpen(true);
                        }}
                      >
                        <Filter className="mr-2 h-4 w-4" />
                        Filters
                        {activeFilterCount ? <span className="ml-2 rounded-full bg-primary-50 px-2 py-0.5 text-xs text-primary-700">{activeFilterCount}</span> : null}
                      </Button>

                      {isAdvancedOpen && !isMobileViewport ? (
                        <section
                          id="jobs-advanced-filters-panel"
                          ref={advancedPanelRef}
                          role="dialog"
                          aria-modal="false"
                          aria-label="Advanced filters"
                          className={cn(
                            'absolute right-0 z-40 w-[340px] max-w-[calc(100vw-2rem)] rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-[0_18px_40px_rgba(15,23,42,0.14)]',
                            openAdvancedAbove ? 'bottom-[calc(100%+8px)]' : 'top-[calc(100%+8px)]'
                          )}
                        >
                          <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-base font-semibold text-slate-900">Advanced filters</h2>
                            <Button type="button" variant="ghost" size="icon" aria-label="Close advanced filters" onClick={() => closeAdvancedPanel()}>
                              <X className="h-4 w-4" />
                            </Button>
                          </div>

                          <div className="space-y-3">
                            {FILTER_LABELS.map((chip) => (
                              <label key={`desktop-advanced-${chip.key}`} className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-slate-700">
                                <span>{chip.label}</span>
                                <input type="checkbox" checked={filters[chip.key]} onChange={() => toggleFilter(chip.key)} className="h-4 w-4 accent-[#003366]" />
                              </label>
                            ))}
                          </div>

                          <div className="mt-4 space-y-2">
                            <label className="text-sm font-medium text-slate-700">Company contains</label>
                            <Input value={companyFilter} onChange={(event) => setCompanyFilter(event.target.value)} placeholder="Type a company name" className="h-10 rounded-xl border-[#E5E7EB]" />
                          </div>

                          <div className="mt-5 flex gap-2">
                            <Button type="button" className="h-10 flex-1 rounded-full bg-primary-800 text-white hover:bg-primary-900" onClick={() => closeAdvancedPanel()}>
                              Apply filters
                            </Button>
                            <Button type="button" variant="outline" className="h-10 flex-1 rounded-full border-[#E5E7EB]" onClick={clearFilters}>
                              Reset
                            </Button>
                          </div>
                        </section>
                      ) : null}
                    </div>

                    <Button type="submit" className="h-10 rounded-full bg-primary-800 text-white hover:bg-primary-900">Search</Button>
                  </form>

                  {recentSearches.length ? (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-slate-500">Recent searches:</span>
                      {recentSearches.map((item, index) => (
                        <button key={`${item.keyword}-${item.location}-${index}`} type="button" className="rounded-full border border-[#E5E7EB] px-3 py-1 text-slate-600 hover:border-primary-200 hover:text-primary-700" onClick={() => { setKeywordInput(item.keyword); setLocationInput(item.location); setActiveKeyword(item.keyword); setActiveLocation(item.location); }}>
                          {[item.keyword, item.location].filter(Boolean).join(' | ')}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {FILTER_LABELS.map((chip) => (
                      <button key={chip.key} type="button" aria-pressed={filters[chip.key]} onClick={() => toggleFilter(chip.key)} className={cn('whitespace-nowrap rounded-full border px-3 py-1.5 text-sm transition-colors', filters[chip.key] ? 'border-primary-200 bg-primary-50 text-primary-800' : 'border-[#E5E7EB] bg-white text-slate-600 hover:border-slate-300')}>
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {loadError ? (
                <AlertBanner variant="error" title="Failed to load jobs">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p>{loadError}</p>
                    <Button type="button" variant="outline" className="h-9 border-red-200 bg-white text-red-700 hover:bg-red-50" onClick={() => { invalidateJobs(); queryClient.invalidateQueries({ queryKey: ['job-applications'] }); }}>
                      Retry
                    </Button>
                  </div>
                </AlertBanner>
              ) : null}

              <Card ref={feedRef} className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-3">
                    <CardTitle className="text-[18px] font-semibold text-slate-900">Job feed</CardTitle>
                    <div className="flex items-center gap-3 text-sm text-slate-500">
                      <span>{filteredJobs.length} results</span>
                      {filteredJobs.length > PAGE_SIZE ? (
                        <button type="button" className="text-primary-700 hover:underline" onClick={() => setVisibleCount(filteredJobs.length)}>
                          Show all
                        </button>
                      ) : null}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  {isLoading ? (
                    <>
                      <Card className="rounded-xl border border-[#E5E7EB] shadow-none"><CardContent className="h-24 animate-pulse rounded-xl bg-slate-100" /></Card>
                      <Card className="rounded-xl border border-[#E5E7EB] shadow-none"><CardContent className="h-24 animate-pulse rounded-xl bg-slate-100" /></Card>
                    </>
                  ) : jobs.length === 0 ? (
                    <Card className="rounded-xl border border-dashed border-[#CBD5E1] bg-white shadow-none">
                      <CardContent className="space-y-4 p-6 text-center">
                        <Sparkles className="mx-auto h-5 w-5 text-slate-400" />
                        <div>
                          <p className="text-base font-semibold text-slate-900">No approved job postings right now</p>
                          <p className="mt-1 text-sm text-slate-500">Check back soon for new roles.</p>
                        </div>
                        <Button type="button" variant={canPost(viewer.role) ? 'default' : 'outline'} className={cn('h-10 rounded-full', canPost(viewer.role) ? 'bg-primary-800 text-white hover:bg-primary-900' : 'border-primary-200 text-primary-800 hover:bg-primary-50')} onClick={() => pushToast(canPost(viewer.role) ? 'Post-a-job workflow is coming soon.' : 'Job alerts will be available soon.', 'info')}>
                          {canPost(viewer.role) ? 'Post a job' : 'Set job alerts'}
                        </Button>
                      </CardContent>
                    </Card>
                  ) : filteredJobs.length === 0 ? (
                    <EmptyState
                      title="No jobs match your current filters"
                      description="Try clearing filters to widen results."
                      action={
                        <Button type="button" variant="outline" className="rounded-full border-primary-200 text-primary-800 hover:bg-primary-50" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      }
                    />
                  ) : (
                    <>
                      {visibleJobs.map((job) => {
                        const saved = savedJobIds.includes(job.id);
                        const applied = appliedJobIds.has(job.id);
                        const tags = [isRemote(job) ? 'Remote' : null, isInternship(job) ? 'Internship' : null, isFullTime(job) ? 'Full-time' : null].filter(Boolean) as string[];
                        return (
                          <Card key={job.id} className="rounded-xl border border-[#E5E7EB] shadow-none transition-shadow hover:shadow-[0_6px_20px_rgba(15,23,42,0.06)]">
                            <CardContent className="p-5">
                              <div className="flex gap-4">
                                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5E7EB] bg-slate-50 text-xs font-semibold text-slate-600">{monogram(job.company)}</div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0">
                                      <button type="button" className="truncate text-left text-base font-semibold text-primary-800 hover:underline" onClick={() => setActiveJobId(job.id)}>{job.title}</button>
                                      <p className="mt-1 text-sm font-medium text-slate-700">{job.company}</p>
                                      <p className="mt-1 text-sm text-slate-500">{job.location || 'Location flexible'}</p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      {applied ? (
                                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">Applied</span>
                                      ) : job.is_open ? (
                                        <Button type="button" className="h-9 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900" onClick={() => openApply(job.id)}>Apply</Button>
                                      ) : (
                                        <span className="rounded-full border border-[#E5E7EB] bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500">Closed</span>
                                      )}
                                      <Button type="button" variant="outline" className={cn('h-9 rounded-full border-[#E5E7EB] px-4', saved && 'border-primary-200 bg-primary-50 text-primary-800')} onClick={() => toggleSave(job.id)}>Save</Button>
                                      <div className="relative">
                                        <Button type="button" variant="ghost" size="icon" aria-label="More actions" title="More actions" className="h-9 w-9 rounded-full" onClick={() => setOverflowJobId((current) => (current === job.id ? null : job.id))}><MoreHorizontal className="h-4 w-4" /></Button>
                                        {overflowJobId === job.id ? (
                                          <div className="absolute right-0 top-10 z-20 w-44 rounded-xl border border-[#E5E7EB] bg-white p-1 shadow-lg">
                                            <button type="button" className="w-full rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50" onClick={async () => { setOverflowJobId(null); try { if (typeof window !== 'undefined') { await window.navigator.clipboard.writeText(`${window.location.origin}/jobs?job=${job.id}`); } pushToast('Link copied.', 'success'); } catch { pushToast('Unable to copy link.', 'error'); } }}>Copy link</button>
                                            <button type="button" className="w-full rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50" onClick={() => hideJob(job.id)}>Hide role</button>
                                            <button type="button" className="w-full rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50" onClick={() => { setOverflowJobId(null); pushToast('Thanks. We will review this listing.', 'info'); }}>Report listing</button>
                                          </div>
                                        ) : null}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                                    {tags.map((tag) => <span key={`${job.id}-${tag}`} className="rounded-full border border-[#E5E7EB] bg-slate-50 px-2 py-0.5 text-slate-600">{tag}</span>)}
                                    <span className="text-slate-500">Posted {postedTime(job.created_at)}</span>
                                    <span className="text-slate-400">|</span>
                                    <span className="text-slate-500">{job.application_count} applications</span>
                                  </div>
                                  <p className="mt-3 text-sm text-slate-600">{job.description.length > 180 ? `${job.description.slice(0, 180)}...` : job.description}</p>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        );
                      })}
                      {visibleCount < filteredJobs.length ? (
                        <div className="pt-2 text-center">
                          <Button type="button" variant="outline" className="h-10 rounded-full border-[#E5E7EB] px-6 text-slate-700" onClick={() => setVisibleCount((current) => current + PAGE_SIZE)}>
                            Show more
                          </Button>
                        </div>
                      ) : null}
                    </>
                  )}
                </CardContent>
              </Card>

              <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                <CardHeader className="pb-3">
                  <CardTitle className="text-[18px] font-semibold text-slate-900">Apply to a role</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  {selectedJob ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white p-4">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{selectedJob.title}</p>
                        <p className="text-sm text-slate-500">{selectedJob.company} | {selectedJob.location || 'Location flexible'}</p>
                      </div>
                      <Button type="button" className="h-10 rounded-full bg-primary-800 px-5 text-white hover:bg-primary-900" onClick={() => openApply(selectedJob.id)} disabled={appliedJobIds.has(selectedJob.id) || !selectedJob.is_open}>
                        {appliedJobIds.has(selectedJob.id) ? 'Already applied' : selectedJob.is_open ? 'Apply now' : 'Not accepting applications'}
                      </Button>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">Select a job from the feed to review the role and submit your resume.</p>
                  )}
                </CardContent>
              </Card>
            </main>

            <aside className="hidden xl:block">
              <div className="sticky top-20 space-y-4">
                {isLoading ? (
                  <>
                    <Card className="rounded-xl border border-[#E5E7EB] shadow-none"><CardContent className="h-24 animate-pulse rounded-xl bg-slate-100" /></Card>
                    <Card className="rounded-xl border border-[#E5E7EB] shadow-none"><CardContent className="h-24 animate-pulse rounded-xl bg-slate-100" /></Card>
                  </>
                ) : (
                  <>
                    <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle className="text-base font-semibold text-slate-900">Your applications</CardTitle>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{myApplications.length}</span>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3 pt-0">
                        {myApplications.length === 0 ? (
                          <EmptyState
                            title="No applications yet"
                            description="Apply to a role to track it here."
                            action={
                              <Button type="button" variant="outline" className="rounded-full border-primary-200 text-primary-800 hover:bg-primary-50" onClick={() => { setJobsView('discover'); feedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
                                Browse jobs
                              </Button>
                            }
                          />
                        ) : (
                          <>
                            {applicationList.map((item) => (
                              <div key={item.id} className="rounded-lg border border-[#E5E7EB] p-3">
                                <p className="text-sm font-medium text-slate-900">{item.job_detail?.title || 'Job application'}</p>
                                <p className="text-xs text-slate-500">{item.status.replace('_', ' ')}</p>
                                <p className="text-xs text-slate-400">{new Date(item.created_at).toLocaleDateString()}</p>
                              </div>
                            ))}
                            {myApplications.length > 3 ? (
                              <button type="button" className="text-sm font-medium text-primary-700 hover:underline" onClick={() => setShowAllApplications((current) => !current)}>
                                {showAllApplications ? 'Show fewer' : 'Show all'}
                              </button>
                            ) : null}
                          </>
                        )}
                      </CardContent>
                    </Card>

                    <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-base font-semibold text-slate-900">Posting tips</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2 pt-0 text-sm text-slate-600">
                        <p>Add responsibilities, timeline, and expected outcomes.</p>
                        <p>Include location flexibility and visa expectations upfront.</p>
                        <p>Review your role before posting to avoid approval delays.</p>
                        <p className="rounded-lg border border-[#E5E7EB] bg-slate-50 p-2 text-xs text-slate-500">
                          Posting is available for approved alumni, staff, and admin members.
                        </p>
                      </CardContent>
                    </Card>
                  </>
                )}
              </div>
            </aside>
          </div>
        </div>
      </div>

      <div className="sr-only" aria-live="polite">{toast?.message || ''}</div>

      {toast ? (
        <div className="fixed bottom-4 right-4 z-[80]">
          <div className={cn('rounded-xl border px-4 py-3 text-sm shadow-lg', toast.tone === 'success' && 'border-emerald-200 bg-emerald-50 text-emerald-800', toast.tone === 'info' && 'border-[#E5E7EB] bg-white text-slate-700', toast.tone === 'error' && 'border-red-200 bg-red-50 text-red-700')}>
            {toast.message}
          </div>
        </div>
      ) : null}

      {isJobsMenuOpen ? <div className="fixed inset-0 z-40 bg-slate-900/40 xl:hidden" role="presentation" onClick={() => setIsJobsMenuOpen(false)} /> : null}
      <aside aria-label="Jobs navigation" className={cn('fixed inset-y-0 left-0 z-50 w-[320px] max-w-[88vw] overflow-y-auto border-r border-[#E5E7EB] bg-white p-4 transition-transform xl:hidden', isJobsMenuOpen ? 'translate-x-0' : '-translate-x-full')}>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-900">Jobs navigation</p>
          <Button type="button" variant="ghost" size="icon" aria-label="Close jobs navigation" onClick={() => setIsJobsMenuOpen(false)}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        {leftRail}
      </aside>

      {isAdvancedOpen && isMobileViewport ? <div className="fixed inset-0 z-50 bg-slate-900/40 md:hidden" role="presentation" onClick={() => closeAdvancedPanel()} /> : null}
      {isAdvancedOpen && isMobileViewport ? (
        <section
          id="jobs-advanced-filters-panel"
          ref={advancedMobileSheetRef}
          role="dialog"
          aria-modal="true"
          aria-label="Advanced filters"
          tabIndex={-1}
          className="fixed inset-0 z-[60] overflow-y-auto bg-white p-5 md:hidden"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Advanced filters</h2>
            <Button type="button" variant="ghost" size="icon" aria-label="Close advanced filters" onClick={() => closeAdvancedPanel()}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="space-y-3">
            {FILTER_LABELS.map((chip) => (
              <label key={`mobile-advanced-${chip.key}`} className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-slate-700">
                <span>{chip.label}</span>
                <input type="checkbox" checked={filters[chip.key]} onChange={() => toggleFilter(chip.key)} className="h-4 w-4 accent-[#003366]" />
              </label>
            ))}
          </div>
          <div className="mt-4 space-y-2">
            <label className="text-sm font-medium text-slate-700">Company contains</label>
            <Input value={companyFilter} onChange={(event) => setCompanyFilter(event.target.value)} placeholder="Type a company name" className="h-10 rounded-xl border-[#E5E7EB]" />
          </div>
          <div className="mt-5 flex gap-2">
            <Button type="button" className="h-10 flex-1 rounded-full bg-primary-800 text-white hover:bg-primary-900" onClick={() => closeAdvancedPanel()}>
              Apply filters
            </Button>
            <Button type="button" variant="outline" className="h-10 flex-1 rounded-full border-[#E5E7EB]" onClick={clearFilters}>
              Reset
            </Button>
          </div>
        </section>
      ) : null}

      {isApplyOpen ? <div className="fixed inset-0 z-[70] bg-slate-900/40" role="presentation" onClick={() => setIsApplyOpen(false)} /> : null}
      <aside aria-label="Apply to job" className={cn('fixed inset-y-0 right-0 z-[75] w-full max-w-[540px] overflow-y-auto border-l border-[#E5E7EB] bg-white p-5 transition-transform', isApplyOpen ? 'translate-x-0' : 'translate-x-full')}>
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Apply to role</h2>
            <p className="mt-1 text-sm text-slate-500">{selectedJob ? `${selectedJob.title} at ${selectedJob.company}` : 'Select a role from the feed first.'}</p>
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label="Close application panel" onClick={() => setIsApplyOpen(false)}><X className="h-4 w-4" /></Button>
        </div>
        {selectedJob ? (
          <form className="space-y-4" onSubmit={handleApply}>
            {applyError ? <AlertBanner variant="error" title="Unable to submit application">{applyError}</AlertBanner> : null}
            {appliedJobIds.has(selectedJob.id) ? <AlertBanner variant="success">You already applied to this role.</AlertBanner> : null}
            <div className="rounded-xl border border-[#E5E7EB] bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-900">{selectedJob.title}</p>
              <p className="text-sm text-slate-600">{selectedJob.company}</p>
              <p className="text-xs text-slate-500">{selectedJob.location || 'Location flexible'} | Posted {postedTime(selectedJob.created_at)}</p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Resume</label>
              <Input type="file" required onChange={(event) => setResumeFile(event.target.files?.[0] || null)} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Cover letter (optional)</label>
              <textarea className="min-h-[140px] w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700" value={coverLetter} onChange={(event) => setCoverLetter(event.target.value)} />
            </div>
            <Button type="submit" className="h-10 w-full rounded-full bg-primary-800 text-white hover:bg-primary-900" disabled={isSubmitting || appliedJobIds.has(selectedJob.id)}>
              {isSubmitting ? 'Submitting...' : 'Submit application'}
            </Button>
          </form>
        ) : (
          <p className="text-sm text-slate-500">Pick a role and click Apply to open the form.</p>
        )}
      </aside>
    </AppShell>
  );
}
