'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { isAxiosError } from 'axios';
import type { JSONContent } from '@tiptap/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/app-shell';
import { RichTextInput } from '@/components/rich-text/rich-text-input';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { extractTextFromTiptap } from '@/lib/article';
import api from '@/lib/api';
import {
  COMPANIES_QUERY_KEY,
  createCompany,
  createJob,
  JOBS_QUERY_KEY,
  submitJob,
  type Company,
  type JobPost,
  updateCompany as updateCompanyRecord,
  updateJob,
  useCompanies,
} from '@/lib/hooks/use-api';
import { useProfileMe } from '@/lib/hooks/use-profile-me';
import { hasRichTextContent, richTextFromPlainText } from '@/lib/rich-text';

type CompanySource = 'alumni' | 'partner';
type SubmitMode = 'draft' | 'submit';

type JobFormState = {
  title: string;
  companySource: CompanySource;
  companyName: string;
  partnerCompanyId: string;
  descriptionRich: JSONContent;
  jobType: 'full_time' | 'part_time' | 'internship';
  location: string;
  applicationDeadline: string;
  contactEmail: string;
};

const initialForm: JobFormState = {
  title: '',
  companySource: 'alumni',
  companyName: '',
  partnerCompanyId: '',
  descriptionRich: richTextFromPlainText(''),
  jobType: 'full_time',
  location: '',
  applicationDeadline: '',
  contactEmail: '',
};

export default function NewJobPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const jobId = Number(searchParams.get('jobId') || 0);
  const isEditing = Number.isFinite(jobId) && jobId > 0;
  const { data: profileMe } = useProfileMe();
  const canCreatePartnerCompanies = ['admin', 'moderator'].includes(profileMe?.profile?.role || '');

  const [form, setForm] = useState<JobFormState>(initialForm);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [companyActionId, setCompanyActionId] = useState<number | null>(null);

  const [showCompanyCreate, setShowCompanyCreate] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newCompanyEmail, setNewCompanyEmail] = useState('');
  const [newCompanyWebsite, setNewCompanyWebsite] = useState('');

  const { data: companies = [] } = useCompanies(true);

  const { data: existingJob } = useQuery<JobPost | null>({
    queryKey: ['jobs', 'edit', jobId],
    queryFn: async () => {
      if (!isEditing) return null;
      const response = await api.get(`/jobs/${jobId}/`);
      return (response.data || null) as JobPost | null;
    },
    enabled: isEditing,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (!existingJob) return;
    setForm({
      title: existingJob.title,
      companySource: existingJob.company ? 'partner' : 'alumni',
      companyName: existingJob.company_name || '',
      partnerCompanyId: existingJob.company ? String(existingJob.company) : '',
      descriptionRich: (existingJob.description_rich as JSONContent) || richTextFromPlainText(existingJob.description),
      jobType: existingJob.job_type,
      location: existingJob.location,
      applicationDeadline: existingJob.application_deadline || '',
      contactEmail: existingJob.contact_email || '',
    });
  }, [existingJob]);

  const selectedCompany = useMemo<Company | undefined>(() => {
    if (!form.partnerCompanyId) return undefined;
    return companies.find((company) => String(company.id) === form.partnerCompanyId);
  }, [companies, form.partnerCompanyId]);

  const approvedPartnerCompanies = useMemo(
    () => companies.filter((company) => company.status === 'approved' && company.is_partner),
    [companies]
  );

  const partnerCompanyOptions = useMemo(() => {
    if (!selectedCompany || approvedPartnerCompanies.some((company) => company.id === selectedCompany.id)) {
      return approvedPartnerCompanies;
    }
    return [selectedCompany, ...approvedPartnerCompanies];
  }, [approvedPartnerCompanies, selectedCompany]);

  const validate = () => {
    if (!form.title.trim()) return 'Title is required.';
    if (!hasRichTextContent(form.descriptionRich)) return 'Description is required.';
    if (!form.location.trim()) return 'Location is required.';
    if (!form.applicationDeadline) return 'Application deadline is required.';

    if (form.companySource === 'alumni' && !form.companyName.trim()) {
      return 'Company name is required for alumni posts.';
    }
    if (form.companySource === 'partner' && !form.partnerCompanyId) {
      return 'Please select a partner company or create one.';
    }
    return '';
  };

  const handleCreateCompanyInline = async () => {
    setErrorMessage('');
    if (!newCompanyName.trim()) {
      setErrorMessage('Company name is required to create a partner company.');
      return;
    }
    if (!newCompanyEmail.trim()) {
      setErrorMessage('Company contact email is required.');
      return;
    }

    try {
      const created = await createCompany({
        name: newCompanyName.trim(),
        contact_email: newCompanyEmail.trim(),
        website: newCompanyWebsite.trim(),
        is_partner: true,
      });
      if (created.status === 'approved') {
        setForm((previous) => ({
          ...previous,
          companySource: 'partner',
          partnerCompanyId: String(created.id),
        }));
      } else {
        setSuccessMessage(
          'Partner company registration submitted for admin approval. You can post as alumni while it is pending.'
        );
        setForm((previous) => ({
          ...previous,
          companySource: 'alumni',
          partnerCompanyId: '',
        }));
      }
      setNewCompanyName('');
      setNewCompanyEmail('');
      setNewCompanyWebsite('');
      setShowCompanyCreate(false);
      queryClient.invalidateQueries({ queryKey: COMPANIES_QUERY_KEY });
    } catch (error) {
      const fallback = 'Unable to create partner company.';
      const nextMessage = isAxiosError(error)
        ? error.response?.data?.detail || error.response?.data?.error || fallback
        : fallback;
      setErrorMessage(String(nextMessage));
    }
  };

  const handleRemovePartnerCompany = async () => {
    if (!selectedCompany || !selectedCompany.is_partner) return;
    const shouldRemove = window.confirm(
      `Remove ${selectedCompany.name} from the partner company dropdown?`
    );
    if (!shouldRemove) return;

    setErrorMessage('');
    setSuccessMessage('');
    setCompanyActionId(selectedCompany.id);

    try {
      await updateCompanyRecord(selectedCompany.id, { is_partner: false });
      setForm((previous) => ({ ...previous, partnerCompanyId: '' }));
      setSuccessMessage('Partner company removed from the dropdown.');
      queryClient.invalidateQueries({ queryKey: COMPANIES_QUERY_KEY });
    } catch (error) {
      const fallback = 'Unable to remove this partner company.';
      const nextMessage = isAxiosError(error)
        ? error.response?.data?.detail || error.response?.data?.error || fallback
        : fallback;
      setErrorMessage(String(nextMessage));
    } finally {
      setCompanyActionId(null);
    }
  };

  const persistJob = async (mode: SubmitMode) => {
    setErrorMessage('');
    setSuccessMessage('');

    const validation = validate();
    if (validation) {
      setErrorMessage(validation);
      return;
    }

    const payload = {
      title: form.title.trim(),
      description: extractTextFromTiptap(form.descriptionRich).trim(),
      description_rich: form.descriptionRich,
      job_type: form.jobType,
      location: form.location.trim(),
      application_deadline: form.applicationDeadline,
      contact_email: form.contactEmail.trim(),
      company:
        form.companySource === 'partner' && form.partnerCompanyId
          ? Number(form.partnerCompanyId)
          : null,
      company_name:
        form.companySource === 'partner'
          ? selectedCompany?.name || ''
          : form.companyName.trim(),
      status: !isEditing
        ? (mode === 'draft' ? ('draft' as const) : ('pending' as const))
        : mode === 'draft'
          ? ('draft' as const)
          : undefined,
    };

    setIsSaving(true);
    try {
      if (!isEditing) {
        await createJob(payload);
      } else {
        await updateJob(jobId, payload);
        if (
          mode === 'submit' &&
          (existingJob?.status === 'needs_revision' || existingJob?.status === 'draft')
        ) {
          await submitJob(jobId);
        }
      }

      queryClient.invalidateQueries({ queryKey: JOBS_QUERY_KEY });
      setSuccessMessage(
        mode === 'draft'
          ? 'Draft saved successfully.'
          : 'Submitted for approval. You will be notified after moderation.'
      );
      if (mode === 'submit') {
        window.setTimeout(() => {
          router.push('/jobs/hiring');
        }, 900);
      }
    } catch (error) {
      const fallback =
        mode === 'draft' ? 'Unable to save draft.' : 'Unable to submit this job for approval.';
      const nextMessage = isAxiosError(error)
        ? error.response?.data?.detail || error.response?.data?.error || fallback
        : fallback;
      setErrorMessage(String(nextMessage));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppShell title={isEditing ? 'Edit job' : 'Post a job'}>
      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 pb-10 md:px-6">
        <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
          <CardHeader>
            <CardTitle className="text-xl font-semibold text-slate-900">
              {isEditing ? 'Edit Job Posting' : 'Create Job Posting'}
            </CardTitle>
            <p className="text-sm text-slate-500">
              Jobs are only visible after approval by authorized personnel.
            </p>
          </CardHeader>
          <CardContent className="space-y-4 pt-0">
            {errorMessage ? (
              <AlertBanner variant="error" title="Unable to continue">
                {errorMessage}
              </AlertBanner>
            ) : null}
            {successMessage ? (
              <AlertBanner variant="success" title="Saved">
                {successMessage}
              </AlertBanner>
            ) : null}

            {existingJob?.status === 'needs_revision' && existingJob.review_feedback ? (
              <AlertBanner variant="warning" title="Revision requested">
                {existingJob.review_feedback}
              </AlertBanner>
            ) : null}

            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                void persistJob('submit');
              }}
            >
              <div className="space-y-1">
                <label className="text-sm font-medium text-slate-700">Title</label>
                <Input
                  value={form.title}
                  onChange={(event) => setForm((previous) => ({ ...previous, title: event.target.value }))}
                  placeholder="e.g. Frontend Developer"
                  className="h-10 rounded-xl border-[#E5E7EB]"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Company source</label>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant={form.companySource === 'alumni' ? 'default' : 'outline'}
                    className="h-9 rounded-full"
                    onClick={() => setForm((previous) => ({ ...previous, companySource: 'alumni' }))}
                  >
                    My company post
                  </Button>
                  <Button
                    type="button"
                    variant={form.companySource === 'partner' ? 'default' : 'outline'}
                    className="h-9 rounded-full"
                    onClick={() => setForm((previous) => ({ ...previous, companySource: 'partner' }))}
                  >
                    Partner company
                  </Button>
                </div>

                {form.companySource === 'alumni' ? (
                  <Input
                    value={form.companyName}
                    onChange={(event) =>
                      setForm((previous) => ({ ...previous, companyName: event.target.value }))
                    }
                    placeholder="Company name"
                    className="h-10 rounded-xl border-[#E5E7EB]"
                  />
                ) : (
                  <div className="space-y-2">
                    <select
                      value={form.partnerCompanyId}
                      onChange={(event) =>
                        setForm((previous) => ({ ...previous, partnerCompanyId: event.target.value }))
                      }
                      className="h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-sm"
                    >
                      <option value="">Select partner company</option>
                      {partnerCompanyOptions.map((company) => (
                        <option key={company.id} value={String(company.id)}>
                          {company.name}
                        </option>
                      ))}
                    </select>
                    {approvedPartnerCompanies.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        {canCreatePartnerCompanies
                          ? 'No approved partner companies yet. Create one below to start the approval process.'
                          : 'No approved partner companies are available yet.'}
                      </p>
                    ) : null}

                    {canCreatePartnerCompanies ? (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="h-9 rounded-full"
                          onClick={() => setShowCompanyCreate((previous) => !previous)}
                        >
                          {showCompanyCreate ? 'Cancel new company' : 'Create partner company'}
                        </Button>
                        {selectedCompany?.is_partner ? (
                          <Button
                            type="button"
                            variant="outline"
                            className="h-9 rounded-full border-rose-300 text-rose-700 hover:bg-rose-50"
                            disabled={companyActionId === selectedCompany.id}
                            onClick={() => {
                              void handleRemovePartnerCompany();
                            }}
                          >
                            Remove from partner companies
                          </Button>
                        ) : null}
                      </div>
                    ) : null}

                    {canCreatePartnerCompanies && showCompanyCreate ? (
                      <div className="space-y-2 rounded-xl border border-[#E5E7EB] p-3">
                        <Input
                          value={newCompanyName}
                          onChange={(event) => setNewCompanyName(event.target.value)}
                          placeholder="Company name"
                          className="h-10 rounded-xl border-[#E5E7EB]"
                        />
                        <Input
                          type="email"
                          value={newCompanyEmail}
                          onChange={(event) => setNewCompanyEmail(event.target.value)}
                          placeholder="Company contact email"
                          className="h-10 rounded-xl border-[#E5E7EB]"
                        />
                        <Input
                          value={newCompanyWebsite}
                          onChange={(event) => setNewCompanyWebsite(event.target.value)}
                          placeholder="Website (optional)"
                          className="h-10 rounded-xl border-[#E5E7EB]"
                        />
                        <Button
                          type="button"
                          className="h-9 rounded-full bg-primary-800 text-white hover:bg-primary-900"
                          onClick={handleCreateCompanyInline}
                        >
                          Save company
                        </Button>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium text-slate-700">Description</label>
                <RichTextInput
                  value={form.descriptionRich}
                  onChange={(nextValue) =>
                    setForm((previous) => ({ ...previous, descriptionRich: nextValue }))
                  }
                />
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Job type</label>
                  <select
                    value={form.jobType}
                    onChange={(event) =>
                      setForm((previous) => ({
                        ...previous,
                        jobType: event.target.value as JobFormState['jobType'],
                      }))
                    }
                    className="h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-sm"
                  >
                    <option value="full_time">Full-time</option>
                    <option value="part_time">Part-time</option>
                    <option value="internship">Internship</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Location</label>
                  <Input
                    value={form.location}
                    onChange={(event) =>
                      setForm((previous) => ({ ...previous, location: event.target.value }))
                    }
                    className="h-10 rounded-xl border-[#E5E7EB]"
                    placeholder="e.g. Phnom Penh / Remote"
                  />
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Application deadline</label>
                  <Input
                    type="date"
                    value={form.applicationDeadline}
                    onChange={(event) =>
                      setForm((previous) => ({
                        ...previous,
                        applicationDeadline: event.target.value,
                      }))
                    }
                    className="h-10 rounded-xl border-[#E5E7EB]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Contact email (optional)</label>
                  <Input
                    type="email"
                    value={form.contactEmail}
                    onChange={(event) =>
                      setForm((previous) => ({ ...previous, contactEmail: event.target.value }))
                    }
                    placeholder="Recruiter or hiring manager email"
                    className="h-10 rounded-xl border-[#E5E7EB]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 rounded-full border-[#D1D5DB]"
                  disabled={isSaving}
                  onClick={() => {
                    void persistJob('draft');
                  }}
                >
                  Save draft
                </Button>
                <Button
                  type="submit"
                  className="h-10 rounded-full bg-primary-800 text-white hover:bg-primary-900"
                  disabled={isSaving}
                >
                  Submit for approval
                </Button>
                <Link href="/jobs/hiring" className="ml-auto">
                  <Button type="button" variant="ghost" className="h-10 rounded-full">
                    Back
                  </Button>
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
