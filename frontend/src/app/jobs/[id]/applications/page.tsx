'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { isAxiosError } from 'axios';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/app-shell';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import api from '@/lib/api';
import {
  contactApplication,
  getJobApplications,
  JOBS_QUERY_KEY,
  type ApplicationStatus,
  type JobApplication,
  type JobPost,
  updateApplication,
} from '@/lib/hooks/use-api';

type ActionType = 'viewed' | 'contacted' | 'rejected' | 'hired';

const statusMap: Record<ActionType, ApplicationStatus> = {
  viewed: 'viewed',
  contacted: 'contacted',
  rejected: 'rejected',
  hired: 'hired',
};

const formatDateTime = (value: string) => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const fullName = (application: JobApplication) => {
  const first = application.applicant_detail?.user?.first_name || '';
  const last = application.applicant_detail?.user?.last_name || '';
  const joined = `${first} ${last}`.trim();
  return joined || application.applicant_detail?.user?.username || `Applicant #${application.applicant_profile}`;
};

export default function JobApplicationsPage() {
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const jobId = Number(params.id || 0);

  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [notesById, setNotesById] = useState<Record<number, string>>({});
  const [actionId, setActionId] = useState<number | null>(null);

  const { data: job } = useQuery<JobPost | null>({
    queryKey: ['jobs', 'detail', jobId],
    queryFn: async () => {
      const response = await api.get(`/jobs/${jobId}/`);
      return (response.data || null) as JobPost | null;
    },
    enabled: jobId > 0,
    staleTime: 30_000,
  });

  const { data: applications = [], isLoading } = useQuery<JobApplication[]>({
    queryKey: ['jobs', 'applications', jobId],
    queryFn: () => getJobApplications(jobId),
    enabled: jobId > 0,
    staleTime: 30_000,
  });

  const contactableCount = useMemo(
    () =>
      applications.filter(
        (item) =>
          Boolean(item.applicant_detail?.contact_email) ||
          Boolean(item.applicant_detail?.contact_phone)
      ).length,
    [applications]
  );

  const runAction = async (application: JobApplication, action: ActionType) => {
    setErrorMessage('');
    setSuccessMessage('');
    setActionId(application.id);

    try {
      const note = notesById[application.id]?.trim();
      const nextStatus = statusMap[action];

      if (action === 'contacted') {
        await contactApplication(application.id, note || undefined);
      } else {
        await updateApplication(application.id, {
          status: nextStatus,
          employer_notes: note || application.employer_notes || '',
        });
      }

      setSuccessMessage(`Application marked as ${nextStatus.replace('_', ' ')}.`);
      queryClient.invalidateQueries({ queryKey: ['jobs', 'applications', jobId] });
      queryClient.invalidateQueries({ queryKey: ['jobs', 'detail', jobId] });
      queryClient.invalidateQueries({ queryKey: JOBS_QUERY_KEY });
    } catch (error) {
      const fallback = 'Unable to update application.';
      const message = isAxiosError(error)
        ? error.response?.data?.detail || error.response?.data?.error || fallback
        : fallback;
      setErrorMessage(String(message));
    } finally {
      setActionId(null);
    }
  };

  return (
    <AppShell title="Job applications">
      <div className="mx-auto w-full max-w-5xl space-y-4 px-4 pb-10 md:px-6">
        <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="text-xl font-semibold text-slate-900">
                  Applications for {job?.title || 'Job'}
                </CardTitle>
                <p className="text-sm text-slate-500">
                  {applications.length} applications • {contactableCount} with visible direct contact details.
                </p>
              </div>
              <Link href="/jobs/hiring">
                <Button variant="outline" className="h-10 rounded-full border-[#D1D5DB]">
                  Back to hiring dashboard
                </Button>
              </Link>
            </div>
          </CardHeader>
        </Card>

        {errorMessage ? (
          <AlertBanner variant="error" title="Update failed">
            {errorMessage}
          </AlertBanner>
        ) : null}
        {successMessage ? (
          <AlertBanner variant="success" title="Updated">
            {successMessage}
          </AlertBanner>
        ) : null}

        <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-slate-900">Applicant list</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pt-0">
            {isLoading ? (
              <p className="text-sm text-slate-500">Loading applications...</p>
            ) : applications.length === 0 ? (
              <EmptyState
                title="No applications yet"
                description="Applications submitted to this job will appear here."
              />
            ) : (
              applications.map((application) => {
                const applicantEmail = application.applicant_detail?.contact_email || '';
                const applicantPhone = application.applicant_detail?.contact_phone || '';

                return (
                  <article key={application.id} className="rounded-xl border border-[#E5E7EB] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="text-base font-semibold text-slate-900">{fullName(application)}</h2>
                        <p className="text-xs text-slate-500">
                          Submitted {formatDateTime(application.created_at)}
                        </p>
                      </div>
                      <span className="rounded-full border border-[#D1D5DB] bg-slate-50 px-2 py-1 text-xs text-slate-700">
                        {application.status.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="mt-2 text-sm text-slate-600">
                      <p className="font-medium text-slate-700">Message</p>
                      <p>{application.message || 'No message provided.'}</p>
                    </div>

                    <div className="mt-2 space-y-1 text-sm text-slate-600">
                      <p>
                        <span className="font-medium text-slate-700">Contact:</span>{' '}
                        {applicantEmail || applicantPhone
                          ? [applicantEmail, applicantPhone].filter(Boolean).join(' | ')
                          : 'Contact via platform'}
                      </p>
                      <div className="space-y-1">
                        <p className="font-medium text-slate-700">Attachments</p>
                        {(application.attachments && application.attachments.length > 0) ||
                        application.resume ? (
                          <ul className="space-y-1">
                            {(application.attachments && application.attachments.length > 0
                              ? application.attachments
                              : application.resume
                                ? [
                                    {
                                      id: null,
                                      file: application.resume,
                                      original_name: 'resume',
                                    },
                                  ]
                                : []
                            ).map((attachment) => (
                              <li key={`${attachment.id ?? 'legacy'}-${attachment.file}`}>
                                <a
                                  href={attachment.file}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex text-sm font-medium text-primary-800 hover:underline"
                                >
                                  {attachment.original_name || 'Download attachment'}
                                </a>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-xs text-slate-500">No attachments uploaded.</p>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 space-y-2">
                      <Input
                        value={notesById[application.id] ?? application.employer_notes ?? ''}
                        onChange={(event) =>
                          setNotesById((previous) => ({
                            ...previous,
                            [application.id]: event.target.value,
                          }))
                        }
                        placeholder="Hiring notes"
                        className="h-10 rounded-xl border-[#E5E7EB]"
                      />

                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          className="h-9 rounded-full border-[#D1D5DB]"
                          disabled={actionId === application.id}
                          onClick={() => runAction(application, 'viewed')}
                        >
                          Mark viewed
                        </Button>
                        <Button
                          variant="outline"
                          className="h-9 rounded-full border-[#D1D5DB]"
                          disabled={actionId === application.id}
                          onClick={() => runAction(application, 'contacted')}
                        >
                          Mark contacted
                        </Button>
                        <Button
                          variant="outline"
                          className="h-9 rounded-full border-[#D1D5DB]"
                          disabled={actionId === application.id}
                          onClick={() => runAction(application, 'rejected')}
                        >
                          Reject
                        </Button>
                        <Button
                          className="h-9 rounded-full bg-emerald-700 text-white hover:bg-emerald-800"
                          disabled={actionId === application.id}
                          onClick={() => runAction(application, 'hired')}
                        >
                          Mark hired
                        </Button>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
