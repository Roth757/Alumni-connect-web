'use client';

import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useQuery } from '@tanstack/react-query';
import { AdminPageShell } from '@/components/admin/admin-page-shell';
import { formatDateTime } from '@/components/admin/admin-utils';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Input } from '@/components/ui/input';
import { SectionCard } from '@/components/ui/section-card';
import { getAuditLogs } from '@/lib/admin-api';

export default function AuditLogPage() {
  const [moduleFilter, setModuleFilter] = useState('');
  const [resultFilter, setResultFilter] = useState('');
  const [queryFilter, setQueryFilter] = useState('');

  const { data: logs = [], isLoading, error } = useQuery({
    queryKey: ['admin', 'audit-log', { moduleFilter, resultFilter, queryFilter }],
    queryFn: () =>
      getAuditLogs({
        module: moduleFilter || undefined,
        result: resultFilter || undefined,
        q: queryFilter || undefined,
        limit: 200,
      }),
  });

  return (
    <AdminPageShell
      title="Audit Log"
      subtitle="Track sensitive admin actions, moderation outcomes, and configuration changes."
      requireAdmin
      sideContent={
        <SectionCard title="Audit Summary">
          <p className="text-sm text-muted-foreground">Loaded records: {logs.length}</p>
        </SectionCard>
      }
    >
      <div className="space-y-4">
        {error ? (
          <AlertBanner variant="error" title="Unable to load audit logs">
            {extractError(error, 'Unable to fetch audit records.')}
          </AlertBanner>
        ) : null}

        <SectionCard title="Filters">
          <div className="grid gap-3 md:grid-cols-3">
            <Input
              value={moduleFilter}
              onChange={(event) => setModuleFilter(event.target.value)}
              placeholder="Filter by module"
            />
            <select
              className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
              value={resultFilter}
              onChange={(event) => setResultFilter(event.target.value)}
            >
              <option value="">All results</option>
              <option value="success">Success</option>
              <option value="denied">Denied</option>
              <option value="failed">Failed</option>
            </select>
            <Input
              value={queryFilter}
              onChange={(event) => setQueryFilter(event.target.value)}
              placeholder="Search message/target"
            />
          </div>
        </SectionCard>

        <SectionCard title="Audit Records">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading audit logs...</p>
          ) : logs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No audit records match your filters.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                    <th className="px-2 py-2">Time</th>
                    <th className="px-2 py-2">Actor</th>
                    <th className="px-2 py-2">Module</th>
                    <th className="px-2 py-2">Action</th>
                    <th className="px-2 py-2">Target</th>
                    <th className="px-2 py-2">Result</th>
                    <th className="px-2 py-2">Message</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((entry) => (
                    <tr key={entry.id} className="border-b border-slate-100">
                      <td className="px-2 py-3 text-xs text-slate-600">
                        {formatDateTime(entry.created_at)}
                      </td>
                      <td className="px-2 py-3">{entry.actor_username || 'System'}</td>
                      <td className="px-2 py-3">{entry.module}</td>
                      <td className="px-2 py-3">{entry.action}</td>
                      <td className="px-2 py-3">
                        {entry.target_type}
                        {entry.target_id ? `:${entry.target_id}` : ''}
                      </td>
                      <td className="px-2 py-3">
                        <span
                          className={`rounded-full px-2 py-1 text-xs ${
                            entry.result === 'success'
                              ? 'bg-emerald-100 text-emerald-700'
                              : entry.result === 'denied'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {entry.result}
                        </span>
                      </td>
                      <td className="px-2 py-3 text-xs text-slate-600">{entry.message || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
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
