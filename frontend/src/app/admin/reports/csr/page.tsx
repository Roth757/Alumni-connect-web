'use client';

import { useQuery } from '@tanstack/react-query';
import { AdminPageShell } from '@/components/admin/admin-page-shell';
import { AlertBanner } from '@/components/ui/alert-banner';
import { SectionCard } from '@/components/ui/section-card';
import { getCsrReport } from '@/lib/admin-api';

export default function CsrReportsPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'reports', 'csr'],
    queryFn: getCsrReport,
    staleTime: 60_000,
  });

  return (
    <AdminPageShell
      title="CSR Participation Reports"
      subtitle="Review initiative-level participation and engagement distribution across CSR activities."
      requireAdmin
      sideContent={
        <SectionCard title="CSR Totals">
          <p className="text-sm text-muted-foreground">Total: {data?.totals.total || 0}</p>
          <p className="text-sm text-muted-foreground">Donation: {data?.totals.donation || 0}</p>
          <p className="text-sm text-muted-foreground">Fundraising: {data?.totals.fundraising || 0}</p>
          <p className="text-sm text-muted-foreground">Volunteer: {data?.totals.volunteer || 0}</p>
        </SectionCard>
      }
    >
      {error ? (
        <AlertBanner variant="error" title="Unable to load CSR report">
          Please refresh and try again.
        </AlertBanner>
      ) : isLoading ? (
        <SectionCard>
          <p className="text-sm text-muted-foreground">Loading CSR report...</p>
        </SectionCard>
      ) : (
        <SectionCard title="CSR Participation Rows">
          {data?.rows.length ? (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                    <th className="px-2 py-2">Initiative</th>
                    <th className="px-2 py-2">Type</th>
                    <th className="px-2 py-2">Payment Status</th>
                    <th className="px-2 py-2">Volunteer Status</th>
                    <th className="px-2 py-2">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row, index) => (
                    <tr key={`${row.initiative_id}-${index}`} className="border-b border-slate-100">
                      <td className="px-2 py-3">{row.initiative__title}</td>
                      <td className="px-2 py-3 capitalize">{row.participation_type}</td>
                      <td className="px-2 py-3">{row.payment_status || '-'}</td>
                      <td className="px-2 py-3">{row.volunteer_status || '-'}</td>
                      <td className="px-2 py-3 font-semibold text-slate-900">{row.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No CSR participation data available.</p>
          )}
        </SectionCard>
      )}
    </AdminPageShell>
  );
}
