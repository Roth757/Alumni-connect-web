'use client';

import { useEffect, useMemo, useState } from 'react';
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

type CsrInitiative = {
  id: number;
  title: string;
  description: string;
  goal_amount: number | null;
  starts_on: string | null;
  ends_on: string | null;
  status: string;
  donation_total: number;
  volunteer_count: number;
  has_donated: boolean;
  is_volunteering: boolean;
};

type CsrDonation = {
  id: number;
  amount: number;
  status: string;
  created_at: string;
  initiative_detail: CsrInitiative;
};

type CsrVolunteerSignup = {
  id: number;
  initiative: number;
  status: string;
};

export default function CsrPage() {
  const [initiatives, setInitiatives] = useState<CsrInitiative[]>([]);
  const [donations, setDonations] = useState<CsrDonation[]>([]);
  const [volunteers, setVolunteers] = useState<CsrVolunteerSignup[]>([]);
  const [donationAmounts, setDonationAmounts] = useState<Record<number, string>>(
    {}
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const loadInitiatives = async () => {
    try {
      const response = await api.get('/csr/initiatives/');
      setInitiatives(response.data || []);
    } catch (error) {
      let message = 'Unable to load CSR initiatives.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    }
  };

  const loadDonations = async () => {
    try {
      const response = await api.get('/csr/donations/');
      setDonations(response.data || []);
    } catch (error) {
      // Donation list is optional.
    }
  };

  const loadVolunteers = async () => {
    try {
      const response = await api.get('/csr/volunteers/');
      setVolunteers(response.data || []);
    } catch (error) {
      // Volunteer list is optional.
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      setErrorMessage('');
      await Promise.all([loadInitiatives(), loadDonations(), loadVolunteers()]);
      setIsLoading(false);
    };
    loadData();
  }, []);

  const volunteerMap = useMemo(() => {
    const map: Record<number, CsrVolunteerSignup> = {};
    volunteers.forEach((volunteer) => {
      if (volunteer.status !== 'canceled') {
        map[volunteer.initiative] = volunteer;
      }
    });
    return map;
  }, [volunteers]);

  const featuredInitiative = initiatives[0] || null;

  const handleDonate = async (initiativeId: number) => {
    const amountValue = Number(donationAmounts[initiativeId] || 0);
    if (!amountValue || Number.isNaN(amountValue)) {
      setErrorMessage('Enter a valid donation amount.');
      return;
    }
    setIsUpdating(initiativeId);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      await api.post('/csr/donations/', {
        initiative: initiativeId,
        amount: amountValue,
      });
      setDonationAmounts((prev) => ({ ...prev, [initiativeId]: '' }));
      await Promise.all([loadInitiatives(), loadDonations()]);
      setSuccessMessage('Thank you for supporting this initiative.');
    } catch (error) {
      let message = 'Unable to process donation.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsUpdating(null);
    }
  };

  const handleVolunteer = async (initiativeId: number) => {
    setIsUpdating(initiativeId);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      await api.post('/csr/volunteers/', { initiative: initiativeId });
      await Promise.all([loadInitiatives(), loadVolunteers()]);
      setSuccessMessage('Volunteer sign-up confirmed.');
    } catch (error) {
      let message = 'Unable to sign up as volunteer.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsUpdating(null);
    }
  };

  const handleWithdraw = async (initiativeId: number) => {
    const signup = volunteerMap[initiativeId];
    if (!signup) {
      return;
    }
    setIsUpdating(initiativeId);
    setErrorMessage('');
    try {
      await api.delete(`/csr/volunteers/${signup.id}/`);
      await Promise.all([loadInitiatives(), loadVolunteers()]);
    } catch (error) {
      let message = 'Unable to withdraw from volunteering.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsUpdating(null);
    }
  };

  return (
    <AppShell title="CSR initiatives">
      <DashboardLayout
        rightSidebar={
          <div className="space-y-6">
            <SectionCard title="Your participation">
              <div className="space-y-3 text-sm text-muted-foreground">
                <p>
                  <span className="font-medium text-foreground">
                    Donations:
                  </span>{' '}
                  {donations.length}
                </p>
                <p>
                  <span className="font-medium text-foreground">
                    Volunteer sign-ups:
                  </span>{' '}
                  {volunteers.length}
                </p>
              </div>
            </SectionCard>

            <SectionCard title="Featured initiative">
              {featuredInitiative ? (
                <div className="space-y-2 text-sm text-muted-foreground">
                  <p className="font-medium text-foreground">
                    {featuredInitiative.title}
                  </p>
                  <p>{featuredInitiative.description || 'Make a difference today.'}</p>
                  <SecondaryButton type="button" disabled>
                    Learn more
                  </SecondaryButton>
                </div>
              ) : (
                <EmptyState
                  title="No featured initiative"
                  description="New opportunities will appear here."
                />
              )}
            </SectionCard>
          </div>
        }
      >
        <PageHeader
          title="CSR initiatives"
          subtitle="Support alumni-led community initiatives through donations and volunteering."
        />

        {errorMessage ? (
          <AlertBanner variant="error" title="Unable to load initiatives">
            {errorMessage}
          </AlertBanner>
        ) : null}

        {successMessage ? (
          <AlertBanner variant="success">{successMessage}</AlertBanner>
        ) : null}

        {isLoading ? (
          <SkeletonLoader rows={4} />
        ) : initiatives.length === 0 ? (
          <EmptyState
            title="No CSR initiatives are active right now"
            description="Check back for new alumni-led programs."
          />
        ) : (
          <SectionCard title="Active initiatives">
            <div className="space-y-4">
              {initiatives.map((initiative) => (
                <Card key={initiative.id} className="flex h-full flex-col">
                  <CardHeader>
                    <CardTitle className="text-lg text-primary-800">
                      {initiative.title}
                    </CardTitle>
                    <p className="text-xs text-muted-foreground">
                      {initiative.starts_on
                        ? `Starts ${new Date(
                            initiative.starts_on
                          ).toLocaleDateString()}`
                        : 'Ongoing'}{' '}
                      {initiative.ends_on
                        ? ` - Ends ${new Date(
                            initiative.ends_on
                          ).toLocaleDateString()}`
                        : ''}
                    </p>
                  </CardHeader>
                  <CardContent className="flex h-full flex-col gap-4">
                    <p className="text-sm text-muted-foreground">
                      {initiative.description || 'No description provided.'}
                    </p>
                    <div className="text-sm text-muted-foreground">
                      <p>
                        Donations:{' '}
                        <span className="font-medium text-foreground">
                          {initiative.donation_total}
                        </span>
                      </p>
                      <p>
                        Volunteers:{' '}
                        <span className="font-medium text-foreground">
                          {initiative.volunteer_count}
                        </span>
                      </p>
                      {initiative.goal_amount ? (
                        <p>
                          Goal:{' '}
                          <span className="font-medium text-foreground">
                            ${initiative.goal_amount}
                          </span>
                        </p>
                      ) : null}
                    </div>
                    <div className="space-y-3">
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Input
                          type="number"
                          className="no-spinner"
                          min="1"
                          placeholder="Donation amount"
                          value={donationAmounts[initiative.id] || ''}
                          onChange={(event) =>
                            setDonationAmounts((prev) => ({
                              ...prev,
                              [initiative.id]: event.target.value,
                            }))
                          }
                        />
                        <PrimaryButton
                          onClick={() => handleDonate(initiative.id)}
                          disabled={isUpdating === initiative.id}
                        >
                          {isUpdating === initiative.id ? 'Processing...' : 'Donate'}
                        </PrimaryButton>
                      </div>
                      {initiative.is_volunteering ? (
                        <SecondaryButton
                          onClick={() => handleWithdraw(initiative.id)}
                          disabled={isUpdating === initiative.id}
                        >
                          Withdraw volunteering
                        </SecondaryButton>
                      ) : (
                        <SecondaryButton
                          onClick={() => handleVolunteer(initiative.id)}
                          disabled={isUpdating === initiative.id}
                        >
                          Volunteer
                        </SecondaryButton>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </SectionCard>
        )}
      </DashboardLayout>
    </AppShell>
  );
}
