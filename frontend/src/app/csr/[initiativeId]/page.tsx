'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { isAxiosError } from 'axios';
import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { SectionCard } from '@/components/ui/section-card';
import { SkeletonLoader } from '@/components/ui/skeleton-loader';
import {
  cancelCsrInitiative,
  closeCsrInitiative,
  completeCsrInitiative,
  createCsrPaymentSession,
  deleteCsrInitiative,
  fetchCsrParticipants,
  publishCsrInitiative,
  registerVolunteerForCsr,
  type CsrAttendanceStatus,
  type CsrParticipation,
  type CsrVolunteerStatus,
  unpublishCsrInitiative,
  updateCsrParticipation,
  useCsrInitiative,
  useInvalidateCsr,
  withdrawVolunteerFromCsr,
} from '@/lib/hooks/use-api';
import { useProfileMe } from '@/lib/hooks/use-profile-me';
import {
  CSR_CATEGORY_LABELS,
  CSR_STATUS_LABELS,
  csrCategoryBadgeClass,
  csrStatusBadgeClass,
  formatCurrency,
  formatDateRange,
  fundingProgressPercent,
  isCsrInitiativeClosedForActions,
} from '@/lib/csr';
import { cn } from '@/lib/utils';

const isManagerRole = (role?: string | null) =>
  ['staff', 'admin', 'moderator'].includes(role || '');

const toDisplayName = (value?: {
  username?: string;
  first_name?: string;
  last_name?: string;
}) => {
  if (!value) return 'AUPP Team';
  const fullName = `${value.first_name || ''} ${value.last_name || ''}`.trim();
  return fullName || value.username || 'AUPP Team';
};

const errorMessageFromUnknown = (error: unknown, fallback: string) => {
  if (!isAxiosError(error)) return fallback;
  return (
    error.response?.data?.detail ||
    error.response?.data?.error ||
    fallback
  );
};

export default function CsrInitiativeDetailPage() {
  const router = useRouter();
  const params = useParams<{ initiativeId: string }>();
  const initiativeId = Number(params?.initiativeId || 0);
  const { data: profileMe } = useProfileMe();
  const invalidateCsr = useInvalidateCsr();

  const [donationAmount, setDonationAmount] = useState('');
  const [donationNotes, setDonationNotes] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [updatingParticipationId, setUpdatingParticipationId] = useState<number | null>(
    null
  );
  const [participantEdits, setParticipantEdits] = useState<
    Record<number, { volunteer_status: string; attendance_status: string; notes: string }>
  >({});

  const {
    data: initiative,
    isLoading: initiativeLoading,
    error: initiativeError,
  } = useCsrInitiative(initiativeId, Number.isFinite(initiativeId) && initiativeId > 0);

  const canManage = isManagerRole(profileMe?.profile?.role);

  const {
    data: participants = [],
    isLoading: participantsLoading,
    refetch: refetchParticipants,
  } = useQuery<CsrParticipation[]>({
    queryKey: ['csr', 'participants', initiativeId],
    queryFn: async () => fetchCsrParticipants(initiativeId),
    enabled: canManage && Boolean(initiativeId),
    staleTime: 30_000,
  });

  useEffect(() => {
    if (!participants.length) return;
    const edits: Record<
      number,
      { volunteer_status: string; attendance_status: string; notes: string }
    > = {};
    participants.forEach((item) => {
      edits[item.id] = {
        volunteer_status: item.volunteer_status || '',
        attendance_status: item.attendance_status || '',
        notes: item.notes || '',
      };
    });
    setParticipantEdits(edits);
  }, [participants]);

  const participationClosed = useMemo(() => {
    if (!initiative) return true;
    return (
      !initiative.can_participate ||
      isCsrInitiativeClosedForActions(initiative.status)
    );
  }, [initiative]);

  const fundingPercent = fundingProgressPercent(
    initiative?.amount_raised || 0,
    initiative?.funding_goal || 0
  );

  const participantRows = participants.filter(
    (item) => item.participation_type === 'volunteer'
  );

  const handleVolunteerRegistration = async () => {
    if (!initiative) return;
    setActionError('');
    setActionSuccess('');
    setIsActionLoading(true);
    try {
      if (initiative.user_is_volunteering) {
        await withdrawVolunteerFromCsr(initiative.id);
        setActionSuccess('Volunteer registration withdrawn.');
      } else {
        await registerVolunteerForCsr(initiative.id);
        setActionSuccess('Volunteer registration confirmed.');
      }
      await invalidateCsr();
      await refetchParticipants();
    } catch (error) {
      setActionError(
        String(errorMessageFromUnknown(error, 'Unable to update volunteer registration.'))
      );
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleDonate = async () => {
    if (!initiative) return;
    const amountValue = Number(donationAmount);
    if (!amountValue || Number.isNaN(amountValue) || amountValue <= 0) {
      setActionError('Enter a valid amount greater than 0.');
      return;
    }

    setActionError('');
    setActionSuccess('');
    setIsActionLoading(true);
    try {
      const response = await createCsrPaymentSession(initiative.id, {
        amount: amountValue,
        notes: donationNotes.trim(),
      });
      setActionSuccess('Redirecting to payment checkout...');
      await invalidateCsr();
      if (response.checkout_url) {
        window.location.assign(response.checkout_url);
        return;
      }
      setActionError('Payment checkout URL was not returned.');
    } catch (error) {
      setActionError(
        String(errorMessageFromUnknown(error, 'Unable to create payment session.'))
      );
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleLifecycleAction = async (
    action:
      | 'publish'
      | 'unpublish'
      | 'close'
      | 'complete'
      | 'cancel'
      | 'delete'
  ) => {
    if (!initiative) return;
    setActionError('');
    setActionSuccess('');
    setIsActionLoading(true);
    try {
      if (action === 'publish') await publishCsrInitiative(initiative.id);
      if (action === 'unpublish') await unpublishCsrInitiative(initiative.id);
      if (action === 'close') await closeCsrInitiative(initiative.id);
      if (action === 'complete') await completeCsrInitiative(initiative.id);
      if (action === 'cancel') await cancelCsrInitiative(initiative.id);
      if (action === 'delete') {
        await deleteCsrInitiative(initiative.id);
        await invalidateCsr();
        router.push('/csr');
        return;
      }
      await invalidateCsr();
      setActionSuccess('Initiative status updated.');
    } catch (error) {
      setActionError(
        String(errorMessageFromUnknown(error, 'Unable to update initiative status.'))
      );
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleParticipantUpdate = async (participationId: number) => {
    const edit = participantEdits[participationId];
    if (!edit) return;
    setUpdatingParticipationId(participationId);
    setActionError('');
    try {
      await updateCsrParticipation(participationId, {
        volunteer_status: edit.volunteer_status as CsrVolunteerStatus,
        attendance_status: edit.attendance_status as CsrAttendanceStatus,
        notes: edit.notes,
      });
      await invalidateCsr();
      await refetchParticipants();
    } catch (error) {
      setActionError(
        String(errorMessageFromUnknown(error, 'Unable to update participant record.'))
      );
    } finally {
      setUpdatingParticipationId(null);
    }
  };

  if (!Number.isFinite(initiativeId) || initiativeId <= 0) {
    return (
      <AppShell title="CSR initiative">
        <DashboardLayout>
          <EmptyState
            title="Invalid initiative"
            description="The requested CSR initiative ID is invalid."
          />
        </DashboardLayout>
      </AppShell>
    );
  }

  return (
    <AppShell title="CSR initiative details">
      <DashboardLayout>
        {initiativeLoading ? (
          <SkeletonLoader rows={5} />
        ) : initiativeError || !initiative ? (
          <AlertBanner variant="error" title="Unable to load initiative">
            This initiative could not be loaded.
          </AlertBanner>
        ) : (
          <>
            <PageHeader
              title={initiative.title}
              subtitle={formatDateRange(initiative.start_date, initiative.end_date)}
            />

            {actionError ? (
              <AlertBanner variant="error" title="Unable to continue">
                {actionError}
              </AlertBanner>
            ) : null}
            {actionSuccess ? <AlertBanner variant="success">{actionSuccess}</AlertBanner> : null}

            <SectionCard
              title="Initiative details"
              description={`Created by ${toDisplayName(initiative.created_by_detail?.user)}`}
              actions={
                <Link href="/csr">
                  <Button variant="outline" size="sm">
                    Back to list
                  </Button>
                </Link>
              }
            >
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <span
                    className={cn(
                      'rounded-full border px-2 py-0.5 text-xs font-medium',
                      csrCategoryBadgeClass(initiative.category)
                    )}
                  >
                    {CSR_CATEGORY_LABELS[initiative.category]}
                  </span>
                  <span
                    className={cn(
                      'rounded-full border px-2 py-0.5 text-xs font-medium',
                      csrStatusBadgeClass(initiative.status)
                    )}
                  >
                    {CSR_STATUS_LABELS[initiative.status]}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {initiative.description || 'No description provided.'}
                </p>
                <p className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">Objective:</span>{' '}
                  {initiative.objective || 'Not specified'}
                </p>
                <div className="grid gap-3 text-sm text-muted-foreground md:grid-cols-2">
                  <p>
                    <span className="font-medium text-foreground">Location:</span>{' '}
                    {initiative.location || 'Not specified'}
                  </p>
                  <p>
                    <span className="font-medium text-foreground">Date range:</span>{' '}
                    {formatDateRange(initiative.start_date, initiative.end_date)}
                  </p>
                </div>
              </div>
            </SectionCard>

            {initiative.category !== 'volunteer' ? (
              <SectionCard title="Funding progress">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      Raised {formatCurrency(initiative.amount_raised)}
                    </span>
                    <span className="font-medium text-foreground">
                      Goal {formatCurrency(initiative.funding_goal)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200">
                    <div
                      className="h-2 rounded-full bg-primary-700"
                      style={{ width: `${fundingPercent}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">{fundingPercent}% funded</p>
                </div>
              </SectionCard>
            ) : (
              <SectionCard title="Volunteer participation">
                <div className="space-y-1 text-sm text-muted-foreground">
                  <p>
                    <span className="font-medium text-foreground">Participants:</span>{' '}
                    {initiative.participant_count}
                    {initiative.max_participants
                      ? ` / ${initiative.max_participants}`
                      : ''}
                  </p>
                  <p>
                    <span className="font-medium text-foreground">Spots remaining:</span>{' '}
                    {initiative.spots_remaining ?? 'Unlimited'}
                  </p>
                </div>
              </SectionCard>
            )}

            <SectionCard title="Take action">
              {participationClosed ? (
                <AlertBanner variant="warning" title="Participation closed">
                  This initiative is not currently accepting participation.
                </AlertBanner>
              ) : initiative.category === 'volunteer' ? (
                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={handleVolunteerRegistration}
                    disabled={isActionLoading}
                  >
                    {initiative.user_is_volunteering
                      ? 'Withdraw volunteer registration'
                      : 'Register as volunteer'}
                  </Button>
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
                  <Input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={donationAmount}
                    onChange={(event) => setDonationAmount(event.target.value)}
                    placeholder="Amount (USD)"
                  />
                  <Input
                    value={donationNotes}
                    onChange={(event) => setDonationNotes(event.target.value)}
                    placeholder="Notes (optional)"
                  />
                  <Button onClick={handleDonate} disabled={isActionLoading}>
                    Donate securely
                  </Button>
                </div>
              )}
            </SectionCard>

            {canManage ? (
              <SectionCard title="Manager actions">
                <div className="flex flex-wrap gap-2">
                  <Link href={`/csr/manage/${initiative.id}`}>
                    <Button variant="outline">Edit initiative</Button>
                  </Link>
                  <Button
                    variant="outline"
                    onClick={() => handleLifecycleAction('publish')}
                    disabled={isActionLoading}
                  >
                    Publish
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleLifecycleAction('unpublish')}
                    disabled={isActionLoading}
                  >
                    Unpublish
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleLifecycleAction('close')}
                    disabled={isActionLoading}
                  >
                    Close
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleLifecycleAction('complete')}
                    disabled={isActionLoading}
                  >
                    Complete
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleLifecycleAction('cancel')}
                    disabled={isActionLoading}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => handleLifecycleAction('delete')}
                    disabled={isActionLoading}
                  >
                    Delete
                  </Button>
                </div>
              </SectionCard>
            ) : null}

            {canManage ? (
              <SectionCard title="Participants">
                {participantsLoading ? (
                  <SkeletonLoader rows={3} />
                ) : participants.length === 0 ? (
                  <EmptyState
                    title="No participants yet"
                    description="Participation records will appear here."
                  />
                ) : (
                  <div className="space-y-3">
                    {participants.map((participant) => {
                      const profile = participant.user_detail?.user;
                      const name = toDisplayName(profile);
                      const isVolunteerRow = participant.participation_type === 'volunteer';
                      const edit = participantEdits[participant.id];
                      return (
                        <Card
                          key={participant.id}
                          className="rounded-lg border border-[#E5E7EB] shadow-none"
                        >
                          <CardHeader className="pb-2">
                            <CardTitle className="text-base text-slate-900">
                              {name}
                            </CardTitle>
                            <p className="text-xs text-muted-foreground">
                              {participant.participation_type}
                              {participant.amount
                                ? ` • ${formatCurrency(participant.amount)}`
                                : ''}
                              {participant.payment_status
                                ? ` • payment: ${participant.payment_status}`
                                : ''}
                            </p>
                          </CardHeader>
                          <CardContent className="space-y-2 pt-0">
                            {isVolunteerRow ? (
                              <div className="grid gap-2 md:grid-cols-3">
                                <select
                                  className="h-9 rounded-lg border border-[#E5E7EB] px-2 text-sm"
                                  value={edit?.volunteer_status || ''}
                                  onChange={(event) =>
                                    setParticipantEdits((prev) => ({
                                      ...prev,
                                      [participant.id]: {
                                        ...(prev[participant.id] || {
                                          volunteer_status: '',
                                          attendance_status: '',
                                          notes: '',
                                        }),
                                        volunteer_status: event.target.value as CsrVolunteerStatus,
                                      },
                                    }))
                                  }
                                >
                                  <option value="">Volunteer status</option>
                                  <option value="registered">Registered</option>
                                  <option value="confirmed">Confirmed</option>
                                  <option value="withdrawn">Withdrawn</option>
                                  <option value="completed">Completed</option>
                                </select>
                                <select
                                  className="h-9 rounded-lg border border-[#E5E7EB] px-2 text-sm"
                                  value={edit?.attendance_status || ''}
                                  onChange={(event) =>
                                    setParticipantEdits((prev) => ({
                                      ...prev,
                                      [participant.id]: {
                                        ...(prev[participant.id] || {
                                          volunteer_status: '',
                                          attendance_status: '',
                                          notes: '',
                                        }),
                                        attendance_status:
                                          event.target.value as CsrAttendanceStatus,
                                      },
                                    }))
                                  }
                                >
                                  <option value="">Attendance</option>
                                  <option value="not_marked">Not marked</option>
                                  <option value="attended">Attended</option>
                                  <option value="no_show">No show</option>
                                  <option value="excused">Excused</option>
                                </select>
                                <Button
                                  size="sm"
                                  onClick={() => handleParticipantUpdate(participant.id)}
                                  disabled={updatingParticipationId === participant.id}
                                >
                                  {updatingParticipationId === participant.id
                                    ? 'Saving...'
                                    : 'Save'}
                                </Button>
                              </div>
                            ) : null}
                            {!isVolunteerRow ? (
                              <p className="text-xs text-muted-foreground">
                                Payment status updates must come from verified provider
                                confirmations.
                              </p>
                            ) : null}
                          </CardContent>
                        </Card>
                      );
                    })}
                    {participantRows.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No volunteer registrations yet.
                      </p>
                    ) : null}
                  </div>
                )}
              </SectionCard>
            ) : null}
          </>
        )}
      </DashboardLayout>
    </AppShell>
  );
}
