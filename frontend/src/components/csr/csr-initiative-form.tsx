'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { isAxiosError } from 'axios';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { CsrCategory, CsrStatus } from '@/lib/hooks/use-api';

export type CsrInitiativeFormPayload = {
  title: string;
  description: string;
  objective: string;
  category: CsrCategory;
  funding_goal: string | null;
  start_date: string | null;
  end_date: string | null;
  status: CsrStatus;
  cover_image: string;
  location: string;
  max_participants: number | null;
};

type CsrInitiativeFormProps = {
  mode: 'create' | 'edit';
  initialValue?: Partial<CsrInitiativeFormPayload>;
  onSubmit: (payload: CsrInitiativeFormPayload) => Promise<void>;
  onCancel?: () => void;
};

const CATEGORY_OPTIONS: Array<{ value: CsrCategory; label: string }> = [
  { value: 'donation', label: 'Donation' },
  { value: 'fundraising', label: 'Fundraising' },
  { value: 'volunteer', label: 'Volunteer' },
];

const STATUS_OPTIONS: Array<{ value: CsrStatus; label: string }> = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'closed', label: 'Closed' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const toDateInputValue = (value?: string | null) => {
  if (!value) return '';
  return value.slice(0, 10);
};

const defaultPayload: CsrInitiativeFormPayload = {
  title: '',
  description: '',
  objective: '',
  category: 'donation',
  funding_goal: '',
  start_date: null,
  end_date: null,
  status: 'draft',
  cover_image: '',
  location: '',
  max_participants: null,
};

export function CsrInitiativeForm({
  mode,
  initialValue,
  onSubmit,
  onCancel,
}: CsrInitiativeFormProps) {
  const [form, setForm] = useState<CsrInitiativeFormPayload>({
    ...defaultPayload,
    ...initialValue,
    start_date: initialValue?.start_date || null,
    end_date: initialValue?.end_date || null,
  });
  const [maxParticipantsInput, setMaxParticipantsInput] = useState(
    initialValue?.max_participants ? String(initialValue.max_participants) : ''
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const modeTitle = useMemo(
    () => (mode === 'create' ? 'Create CSR initiative' : 'Edit CSR initiative'),
    [mode]
  );

  const validate = () => {
    if (!form.title.trim()) return 'Title is required.';
    if (!form.objective.trim()) return 'Objective is required.';
    if (!form.start_date) return 'Start date is required.';
    if (!form.end_date) return 'End date is required.';
    if (form.end_date < form.start_date) {
      return 'End date must be after start date.';
    }
    if (
      form.category !== 'volunteer' &&
      (!form.funding_goal || Number(form.funding_goal) <= 0)
    ) {
      return 'Funding goal is required and must be greater than 0.';
    }
    if (
      form.category === 'volunteer' &&
      maxParticipantsInput.trim() &&
      Number(maxParticipantsInput) <= 0
    ) {
      return 'Max participants must be greater than 0.';
    }
    return '';
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const validationError = validate();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    const payload: CsrInitiativeFormPayload = {
      ...form,
      title: form.title.trim(),
      description: form.description.trim(),
      objective: form.objective.trim(),
      funding_goal:
        form.category === 'volunteer' ? null : String(form.funding_goal || '').trim(),
      cover_image: form.cover_image.trim(),
      location: form.location.trim(),
      max_participants:
        form.category === 'volunteer' && maxParticipantsInput.trim()
          ? Number(maxParticipantsInput)
          : null,
    };

    setIsSaving(true);
    try {
      await onSubmit(payload);
      setSuccessMessage(
        mode === 'create' ? 'Initiative created successfully.' : 'Initiative updated.'
      );
    } catch (error) {
      const fallback =
        mode === 'create'
          ? 'Unable to create initiative.'
          : 'Unable to update initiative.';
      const message = isAxiosError(error)
        ? error.response?.data?.detail || error.response?.data?.error || fallback
        : fallback;
      setErrorMessage(String(message));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className="rounded-xl border border-[#E5E7EB] shadow-none">
      <CardHeader>
        <CardTitle className="text-xl font-semibold text-slate-900">{modeTitle}</CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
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

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-1">
            <label className="text-sm font-medium text-slate-700">Title</label>
            <Input
              value={form.title}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, title: event.target.value }))
              }
              placeholder="e.g. AUPP Scholarship Drive"
            />
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Category</label>
              <select
                className="h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-sm"
                value={form.category}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    category: event.target.value as CsrCategory,
                  }))
                }
              >
                {CATEGORY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Status</label>
              <select
                className="h-10 w-full rounded-xl border border-[#E5E7EB] px-3 text-sm"
                value={form.status}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    status: event.target.value as CsrStatus,
                  }))
                }
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium text-slate-700">Objective</label>
            <textarea
              value={form.objective}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, objective: event.target.value }))
              }
              className="min-h-[100px] w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm"
              placeholder="What is the core outcome for this initiative?"
            />
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium text-slate-700">Description</label>
            <textarea
              value={form.description}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, description: event.target.value }))
              }
              className="min-h-[140px] w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm"
              placeholder="Provide initiative details for participants."
            />
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Start date</label>
              <Input
                type="date"
                value={toDateInputValue(form.start_date)}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    start_date: event.target.value || null,
                  }))
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">End date</label>
              <Input
                type="date"
                value={toDateInputValue(form.end_date)}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    end_date: event.target.value || null,
                  }))
                }
              />
            </div>
          </div>

          {form.category === 'volunteer' ? (
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">
                Max participants (optional)
              </label>
              <Input
                type="number"
                min={1}
                value={maxParticipantsInput}
                onChange={(event) => setMaxParticipantsInput(event.target.value)}
                placeholder="e.g. 40"
              />
            </div>
          ) : (
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Funding goal (USD)</label>
              <Input
                type="number"
                min="0.01"
                step="0.01"
                value={form.funding_goal || ''}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, funding_goal: event.target.value }))
                }
                placeholder="e.g. 5000"
              />
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Location (optional)</label>
              <Input
                value={form.location}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, location: event.target.value }))
                }
                placeholder="e.g. AUPP Campus"
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">
                Cover image URL (optional)
              </label>
              <Input
                value={form.cover_image}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, cover_image: event.target.value }))
                }
                placeholder="https://..."
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={isSaving}>
              {isSaving
                ? 'Saving...'
                : mode === 'create'
                  ? 'Create initiative'
                  : 'Save changes'}
            </Button>
            {onCancel ? (
              <Button type="button" variant="outline" onClick={onCancel}>
                Cancel
              </Button>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
