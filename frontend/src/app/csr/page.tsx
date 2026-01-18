'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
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
      <section className="container mx-auto px-4 pb-12">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              CSR initiatives
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Support alumni-led community initiatives through donations and
              volunteering.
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
            Loading CSR initiatives...
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
            <div className="space-y-4">
              {initiatives.length === 0 ? (
                <Card>
                  <CardContent className="p-6 text-sm text-gray-600">
                    No CSR initiatives are active right now.
                  </CardContent>
                </Card>
              ) : (
                initiatives.map((initiative) => (
                  <Card key={initiative.id} className="flex h-full flex-col">
                    <CardHeader>
                      <CardTitle className="text-lg text-primary-800">
                        {initiative.title}
                      </CardTitle>
                      <p className="text-xs text-gray-500">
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
                      <p className="text-sm text-gray-700">
                        {initiative.description || 'No description provided.'}
                      </p>
                      <div className="text-sm text-gray-600">
                        <p>
                          Donations raised:{' '}
                          <span className="font-medium text-gray-800">
                            ${Number(initiative.donation_total).toLocaleString()}
                          </span>
                        </p>
                        {initiative.goal_amount ? (
                          <p>
                            Goal:{' '}
                            <span className="font-medium text-gray-800">
                              ${Number(initiative.goal_amount).toLocaleString()}
                            </span>
                          </p>
                        ) : null}
                        <p>
                          Volunteers:{' '}
                          <span className="font-medium text-gray-800">
                            {initiative.volunteer_count}
                          </span>
                        </p>
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-gray-700">
                          Donate
                        </label>
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <Input
                            type="number"
                            min="1"
                            placeholder="$"
                            value={donationAmounts[initiative.id] || ''}
                            onChange={(event) =>
                              setDonationAmounts((prev) => ({
                                ...prev,
                                [initiative.id]: event.target.value,
                              }))
                            }
                          />
                          <Button
                            className="bg-primary-800 hover:bg-primary-900"
                            onClick={() => handleDonate(initiative.id)}
                            disabled={isUpdating === initiative.id}
                          >
                            {isUpdating === initiative.id ? 'Processing...' : 'Donate'}
                          </Button>
                        </div>
                      </div>
                      <div className="mt-auto">
                        {volunteerMap[initiative.id] ? (
                          <Button
                            variant="outline"
                            onClick={() => handleWithdraw(initiative.id)}
                            disabled={isUpdating === initiative.id}
                          >
                            Withdraw volunteer
                          </Button>
                        ) : (
                          <Button
                            className="bg-primary-800 hover:bg-primary-900"
                            onClick={() => handleVolunteer(initiative.id)}
                            disabled={isUpdating === initiative.id}
                          >
                            Volunteer
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>

            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Your donations</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {donations.length === 0 ? (
                    <p className="text-sm text-gray-500">
                      You have not made a donation yet.
                    </p>
                  ) : (
                    donations.map((donation) => (
                      <div
                        key={donation.id}
                        className="rounded-lg border border-gray-200 p-4"
                      >
                        <p className="font-medium text-gray-900">
                          {donation.initiative_detail?.title || 'CSR Initiative'}
                        </p>
                        <p className="text-xs text-gray-500">
                          Amount: ${Number(donation.amount).toLocaleString()} -{' '}
                          {donation.status}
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
