'use client';

import { useEffect, useMemo, useState } from 'react';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminPageShell } from '@/components/admin/admin-page-shell';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SectionCard } from '@/components/ui/section-card';
import { getSystemSettings, updateSystemSetting, type SystemSetting } from '@/lib/admin-api';

export default function SystemSettingsPage() {
  const queryClient = useQueryClient();
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  const { data: settings = [], isLoading, error } = useQuery({
    queryKey: ['admin', 'system-settings'],
    queryFn: getSystemSettings,
  });

  useEffect(() => {
    const nextDraft: Record<string, string> = {};
    settings.forEach((setting) => {
      if (setting.value_type === 'json') {
        nextDraft[setting.key] = JSON.stringify(setting.value ?? null);
      } else {
        nextDraft[setting.key] = String(setting.value ?? '');
      }
    });
    setDraftValues(nextDraft);
  }, [settings]);

  const updateMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: unknown }) =>
      updateSystemSetting(key, value),
    onSuccess: () => {
      setMessage({ type: 'success', text: 'Setting updated.' });
      queryClient.invalidateQueries({ queryKey: ['admin', 'system-settings'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-log'] });
    },
    onError: (error) => {
      setMessage({ type: 'error', text: extractError(error, 'Unable to update setting.') });
    },
  });

  const categorized = useMemo(() => {
    return settings.reduce<Record<string, SystemSetting[]>>((acc, setting) => {
      if (!acc[setting.category]) {
        acc[setting.category] = [];
      }
      acc[setting.category].push(setting);
      return acc;
    }, {});
  }, [settings]);

  const handleSave = (setting: SystemSetting) => {
    const draft = draftValues[setting.key];
    let parsedValue: unknown = draft;

    if (setting.value_type === 'integer') {
      const numberValue = Number(draft);
      if (!Number.isFinite(numberValue)) {
        setMessage({ type: 'error', text: `Setting ${setting.key} expects an integer value.` });
        return;
      }
      parsedValue = Math.trunc(numberValue);
    } else if (setting.value_type === 'boolean') {
      parsedValue = draft === 'true';
    } else if (setting.value_type === 'json') {
      try {
        parsedValue = JSON.parse(draft);
      } catch {
        setMessage({ type: 'error', text: `Setting ${setting.key} expects valid JSON.` });
        return;
      }
    }

    updateMutation.mutate({ key: setting.key, value: parsedValue });
  };

  return (
    <AdminPageShell
      title="System Settings"
      subtitle="Configure operational behavior such as job posting duration and profile approval workflow."
      requireAdmin
      sideContent={
        <SectionCard title="Settings Summary">
          <p className="text-sm text-muted-foreground">Total settings: {settings.length}</p>
        </SectionCard>
      }
    >
      <div className="space-y-4">
        {message ? (
          <AlertBanner variant={message.type === 'error' ? 'error' : 'success'}>
            {message.text}
          </AlertBanner>
        ) : null}

        {error ? (
          <AlertBanner variant="error" title="Unable to load settings">
            {extractError(error, 'Unable to fetch system settings.')}
          </AlertBanner>
        ) : null}

        {isLoading ? (
          <SectionCard>
            <p className="text-sm text-muted-foreground">Loading settings...</p>
          </SectionCard>
        ) : (
          Object.entries(categorized).map(([category, items]) => (
            <SectionCard
              key={category}
              title={category.replace('_', ' ')}
              description="Update values carefully. Changes are audited."
            >
              <div className="space-y-3">
                {items.map((setting) => (
                  <div key={setting.key} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-slate-900">{setting.key}</p>
                        <p className="text-xs text-slate-500">{setting.description || 'No description'}</p>
                        <p className="text-xs text-slate-500">Type: {setting.value_type}</p>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => handleSave(setting)}
                        disabled={!setting.is_editable || updateMutation.isPending}
                      >
                        Save
                      </Button>
                    </div>

                    <div className="mt-3">
                      {setting.value_type === 'boolean' ? (
                        <select
                          value={draftValues[setting.key] || 'false'}
                          onChange={(event) =>
                            setDraftValues((prev) => ({
                              ...prev,
                              [setting.key]: event.target.value,
                            }))
                          }
                          className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                        >
                          <option value="true">true</option>
                          <option value="false">false</option>
                        </select>
                      ) : setting.value_type === 'json' ? (
                        <textarea
                          className="min-h-[120px] w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                          value={draftValues[setting.key] || ''}
                          onChange={(event) =>
                            setDraftValues((prev) => ({
                              ...prev,
                              [setting.key]: event.target.value,
                            }))
                          }
                        />
                      ) : (
                        <Input
                          value={draftValues[setting.key] || ''}
                          onChange={(event) =>
                            setDraftValues((prev) => ({
                              ...prev,
                              [setting.key]: event.target.value,
                            }))
                          }
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </SectionCard>
          ))
        )}
      </div>
    </AdminPageShell>
  );
}

function extractError(error: unknown, fallback: string) {
  if (isAxiosError(error)) {
    return error.response?.data?.detail || error.response?.data?.error || fallback;
  }
  return fallback;
}
