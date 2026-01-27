'use client';

import { useEffect, useState, type FormEvent } from 'react';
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
};

type JobApplication = {
  id: number;
  status: string;
  created_at: string;
  job_detail: JobPost;
};

export default function JobsPage() {
  const [jobs, setJobs] = useState<JobPost[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [activeJobId, setActiveJobId] = useState<number | null>(null);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const activeJob = jobs.find((job) => job.id === activeJobId) || null;
  const recentApplications = applications.slice(0, 4);

  const loadJobs = async () => {
    try {
      const response = await api.get('/jobs/');
      setJobs(response.data || []);
    } catch (error) {
      let message = 'Unable to load job postings.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    }
  };

  const loadApplications = async () => {
    try {
      const response = await api.get('/job-applications/');
      setApplications(response.data || []);
    } catch (error) {
      // Applications are optional for the job listing.
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      setErrorMessage('');
      await Promise.all([loadJobs(), loadApplications()]);
      setIsLoading(false);
    };
    loadData();
  }, []);

  const handleApply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeJobId || !resumeFile) {
      setErrorMessage('Please select a resume before applying.');
      return;
    }
    setIsSubmitting(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      const formData = new FormData();
      formData.append('job', String(activeJobId));
      formData.append('resume', resumeFile);
      formData.append('cover_letter', coverLetter);
      await api.post('/job-applications/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSuccessMessage('Application submitted successfully.');
      setActiveJobId(null);
      setResumeFile(null);
      setCoverLetter('');
      await Promise.all([loadJobs(), loadApplications()]);
    } catch (error) {
      let message = 'Unable to submit application.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell title="Jobs board">
      <DashboardLayout
        rightSidebar={
          <div className="space-y-6">
            <SectionCard title="Your applications">
              <div className="space-y-3">
                {applications.length === 0 ? (
                  <EmptyState
                    title="No applications yet"
                    description="Apply to a role to track it here."
                  />
                ) : (
                  recentApplications.map((application) => (
                    <div
                      key={application.id}
                      className="rounded-lg border border-border p-4"
                    >
                      <p className="text-sm font-medium text-foreground">
                        {application.job_detail?.title || 'Job application'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Status: {application.status}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Submitted{' '}
                        {new Date(application.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </SectionCard>

            <SectionCard title="Posting tips">
              <div className="space-y-3 text-sm text-muted-foreground">
                <p>Share clear role details and include location preferences.</p>
                <p>Highlight application deadlines to help alumni plan.</p>
                <SecondaryButton className="w-full" type="button" disabled>
                  Posting available for approved alumni and staff
                </SecondaryButton>
              </div>
            </SectionCard>
          </div>
        }
      >
        <PageHeader
          title="Jobs and internships"
          subtitle="Discover career opportunities shared by alumni and faculty/staff."
        />

        {errorMessage ? (
          <AlertBanner variant="error" title="Unable to load jobs">
            {errorMessage}
          </AlertBanner>
        ) : null}

        {successMessage ? (
          <AlertBanner variant="success">{successMessage}</AlertBanner>
        ) : null}

        {isLoading ? (
          <SkeletonLoader rows={4} />
        ) : jobs.length === 0 ? (
          <EmptyState
            title="No approved job postings are available right now"
            description="Check back soon for new alumni opportunities."
          />
        ) : (
          <SectionCard title="Open roles">
            <div className="space-y-4">
              {jobs.map((job) => (
                <Card key={job.id} className="flex h-full flex-col border-border">
                  <CardHeader>
                    <CardTitle className="text-lg text-primary-800">
                      {job.title}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">
                      {job.company} - {job.location || 'Location flexible'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Applications: {job.application_count}
                    </p>
                  </CardHeader>
                  <CardContent className="flex h-full flex-col gap-4">
                    <p className="text-sm text-muted-foreground">
                      {job.description}
                    </p>
                    <div className="mt-auto">
                      {job.has_applied ? (
                        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold uppercase text-emerald-700">
                          Applied
                        </div>
                      ) : job.is_open ? (
                        <PrimaryButton onClick={() => setActiveJobId(job.id)}>
                          Apply now
                        </PrimaryButton>
                      ) : (
                        <div className="rounded-md border border-border bg-accent px-3 py-2 text-xs font-semibold uppercase text-muted-foreground">
                          Closed
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </SectionCard>
        )}

        <SectionCard title="Apply to a role">
          {activeJobId ? (
            <form className="space-y-4" onSubmit={handleApply}>
              {activeJob ? (
                <AlertBanner variant="info">
                  Applying to {activeJob.title} at {activeJob.company}
                </AlertBanner>
              ) : null}
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">
                  Resume
                </label>
                <Input
                  type="file"
                  onChange={(event) =>
                    setResumeFile(event.target.files?.[0] || null)
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">
                  Cover letter (optional)
                </label>
                <textarea
                  className="min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={coverLetter}
                  onChange={(event) => setCoverLetter(event.target.value)}
                />
              </div>
              <PrimaryButton
                type="submit"
                className="w-full"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Submitting...' : 'Submit application'}
              </PrimaryButton>
            </form>
          ) : (
            <p className="text-sm text-muted-foreground">
              Select a job posting to begin your application.
            </p>
          )}
        </SectionCard>
      </DashboardLayout>
    </AppShell>
  );
}
