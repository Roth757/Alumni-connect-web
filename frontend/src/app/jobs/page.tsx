'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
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
      <section className="container mx-auto px-4 pb-12">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              Jobs and internships
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Discover career opportunities shared by alumni and partner employers.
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
            Loading job postings...
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
            <div className="space-y-4">
              {jobs.length === 0 ? (
                <Card>
                  <CardContent className="p-6 text-sm text-gray-600">
                    No approved job postings are available right now.
                  </CardContent>
                </Card>
              ) : (
                jobs.map((job) => (
                  <Card key={job.id} className="flex h-full flex-col">
                    <CardHeader>
                      <CardTitle className="text-lg text-primary-800">
                        {job.title}
                      </CardTitle>
                      <p className="text-sm text-gray-600">
                        {job.company} - {job.location || 'Location flexible'}
                      </p>
                      <p className="text-xs text-gray-500">
                        Applications: {job.application_count}
                      </p>
                    </CardHeader>
                    <CardContent className="flex h-full flex-col gap-4">
                      <p className="text-sm text-gray-700">{job.description}</p>
                      <div className="mt-auto">
                        {job.has_applied ? (
                          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold uppercase text-emerald-700">
                            Applied
                          </div>
                        ) : job.is_open ? (
                          <Button
                            className="bg-primary-800 hover:bg-primary-900"
                            onClick={() => setActiveJobId(job.id)}
                          >
                            Apply now
                          </Button>
                        ) : (
                          <div className="rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-semibold uppercase text-gray-600">
                            Closed
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>

            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Apply to a role</CardTitle>
                </CardHeader>
                <CardContent>
                  {activeJobId ? (
                    <form className="space-y-4" onSubmit={handleApply}>
                      {activeJob ? (
                        <div className="rounded-lg border border-primary-100 bg-primary-50 p-3 text-sm text-primary-900">
                          Applying to {activeJob.title} at {activeJob.company}
                        </div>
                      ) : null}
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-gray-700">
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
                        <label className="text-sm font-medium text-gray-700">
                          Cover letter (optional)
                        </label>
                        <textarea
                          className="min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          value={coverLetter}
                          onChange={(event) => setCoverLetter(event.target.value)}
                        />
                      </div>
                      <Button
                        type="submit"
                        className="w-full bg-primary-800 hover:bg-primary-900"
                        disabled={isSubmitting}
                      >
                        {isSubmitting ? 'Submitting...' : 'Submit application'}
                      </Button>
                    </form>
                  ) : (
                    <p className="text-sm text-gray-600">
                      Select a job posting to begin your application.
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Your applications</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {applications.length === 0 ? (
                    <p className="text-sm text-gray-500">
                      No applications submitted yet.
                    </p>
                  ) : (
                    applications.map((application) => (
                      <div
                        key={application.id}
                        className="rounded-lg border border-gray-200 p-4"
                      >
                        <p className="font-medium text-gray-900">
                          {application.job_detail?.title || 'Job application'}
                        </p>
                        <p className="text-xs text-gray-500">
                          Status: {application.status}
                        </p>
                        <p className="text-xs text-gray-500">
                          Submitted{' '}
                          {new Date(application.created_at).toLocaleDateString()}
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
