'use client';

import { useEffect, useState, type FormEvent } from 'react';
import axios from 'axios';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import api from '@/lib/api';

const initialFormState = {
  first_name: '',
  last_name: '',
  email: '',
  program: '',
  graduation_year: '',
  current_occupation: '',
  contact_email: '',
  contact_phone: '',
  bio: '',
  directory_visibility: 'alumni',
  share_email: false,
  share_phone: false,
  allow_messages: true,
  notify_email: true,
  notify_sms: false,
  notify_in_app: true,
};

type FormState = typeof initialFormState;

export default function SettingsPage() {
  const [formState, setFormState] = useState(initialFormState);
  const [approvalStatus, setApprovalStatus] = useState('');
  const [termsAcceptedAt, setTermsAcceptedAt] = useState('');
  const [privacyAcceptedAt, setPrivacyAcceptedAt] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    let isActive = true;

    const fetchProfile = async () => {
      setIsLoading(true);
      setErrorMessage('');
      try {
        const response = await api.get('/profile/me/');
        if (!isActive) {
          return;
        }
        const profile = response.data?.profile || {};
        const user = response.data?.user || {};

        setApprovalStatus(profile.approval_status || '');
        setTermsAcceptedAt(profile.terms_accepted_at || '');
        setPrivacyAcceptedAt(profile.privacy_policy_accepted_at || '');
        setAcceptTerms(false);
        setAcceptPrivacy(false);
        setFormState({
          first_name: user.first_name || '',
          last_name: user.last_name || '',
          email: user.email || '',
          program: profile.program || '',
          graduation_year: profile.graduation_year
            ? String(profile.graduation_year)
            : '',
          current_occupation: profile.current_occupation || '',
          contact_email: profile.contact_email || '',
          contact_phone: profile.contact_phone || '',
          bio: profile.bio || '',
          directory_visibility: profile.directory_visibility || 'alumni',
          share_email: Boolean(profile.share_email),
          share_phone: Boolean(profile.share_phone),
          allow_messages:
            typeof profile.allow_messages === 'boolean'
              ? profile.allow_messages
              : true,
          notify_email:
            typeof profile.notify_email === 'boolean' ? profile.notify_email : true,
          notify_sms:
            typeof profile.notify_sms === 'boolean' ? profile.notify_sms : false,
          notify_in_app:
            typeof profile.notify_in_app === 'boolean' ? profile.notify_in_app : true,
        });
      } catch (error) {
        let message =
          'Unable to load your profile settings. Please try again later.';
        if (axios.isAxiosError(error)) {
          message =
            error.response?.data?.detail || error.response?.data?.error || message;
        }
        if (isActive) {
          setErrorMessage(message);
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    };

    fetchProfile();

    return () => {
      isActive = false;
    };
  }, []);

  const handleChange = <T extends keyof FormState>(field: T, value: FormState[T]) => {
    setFormState((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setIsSaving(true);

    try {
      const payload: Record<string, unknown> = {
        ...formState,
        graduation_year: formState.graduation_year
          ? Number(formState.graduation_year)
          : null,
      };
      if (acceptTerms) {
        payload.terms_accepted = true;
      }
      if (acceptPrivacy) {
        payload.privacy_accepted = true;
      }
      const response = await api.patch('/profile/me/', payload);
      const profile = response.data?.profile || {};
      setTermsAcceptedAt(profile.terms_accepted_at || '');
      setPrivacyAcceptedAt(profile.privacy_policy_accepted_at || '');
      setAcceptTerms(false);
      setAcceptPrivacy(false);
      setSuccessMessage('Profile settings updated.');
    } catch (error) {
      let message = 'Unable to update settings. Please try again.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppShell title="Profile settings">
      <section className="container mx-auto px-4 pb-12">
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-slate-900">
            Profile and settings
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Keep your alumni profile up to date and control your privacy and
            notification preferences.
          </p>
        </div>

        {errorMessage ? (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {errorMessage}
          </div>
        ) : null}

        <form className="space-y-6" onSubmit={handleSubmit}>
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-1">
              <CardHeader>
                <CardTitle>Account status</CardTitle>
                <CardDescription>Verification and consent details</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-gray-600">
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                  <p className="text-xs uppercase text-gray-500">Approval status</p>
                  <p className="mt-1 font-semibold text-primary-800">
                    {approvalStatus || 'Unknown'}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase text-gray-500">Terms accepted</p>
                  <p className="mt-1 text-gray-700">
                    {termsAcceptedAt ? new Date(termsAcceptedAt).toLocaleDateString() : 'Not recorded'}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase text-gray-500">Privacy policy accepted</p>
                  <p className="mt-1 text-gray-700">
                    {privacyAcceptedAt ? new Date(privacyAcceptedAt).toLocaleDateString() : 'Not recorded'}
                  </p>
                </div>
                {!termsAcceptedAt ? (
                  <label className="flex items-start gap-2 text-xs text-gray-600">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary-800"
                      checked={acceptTerms}
                      onChange={(event) => setAcceptTerms(event.target.checked)}
                      disabled={isLoading}
                    />
                    <span>I agree to the Terms of Service.</span>
                  </label>
                ) : null}
                {!privacyAcceptedAt ? (
                  <label className="flex items-start gap-2 text-xs text-gray-600">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary-800"
                      checked={acceptPrivacy}
                      onChange={(event) => setAcceptPrivacy(event.target.checked)}
                      disabled={isLoading}
                    />
                    <span>I agree to the Privacy Policy.</span>
                  </label>
                ) : null}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Profile details</CardTitle>
                <CardDescription>Update your public alumni profile</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700" htmlFor="first_name">
                      First name
                    </label>
                    <Input
                      id="first_name"
                      value={formState.first_name}
                      onChange={(event) => handleChange('first_name', event.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700" htmlFor="last_name">
                      Last name
                    </label>
                    <Input
                      id="last_name"
                      value={formState.last_name}
                      onChange={(event) => handleChange('last_name', event.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700" htmlFor="email">
                      Email
                    </label>
                    <Input
                      id="email"
                      type="email"
                      value={formState.email}
                      onChange={(event) => handleChange('email', event.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700" htmlFor="program">
                      Program
                    </label>
                    <Input
                      id="program"
                      value={formState.program}
                      onChange={(event) => handleChange('program', event.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700" htmlFor="graduation_year">
                      Graduation year
                    </label>
                    <Input
                      id="graduation_year"
                      type="number"
                      min={1950}
                      max={2100}
                      value={formState.graduation_year}
                      onChange={(event) => handleChange('graduation_year', event.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700" htmlFor="current_occupation">
                      Current occupation
                    </label>
                    <Input
                      id="current_occupation"
                      value={formState.current_occupation}
                      onChange={(event) =>
                        handleChange('current_occupation', event.target.value)
                      }
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700" htmlFor="contact_email">
                      Contact email
                    </label>
                    <Input
                      id="contact_email"
                      type="email"
                      value={formState.contact_email}
                      onChange={(event) =>
                        handleChange('contact_email', event.target.value)
                      }
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700" htmlFor="contact_phone">
                      Contact phone
                    </label>
                    <Input
                      id="contact_phone"
                      value={formState.contact_phone}
                      onChange={(event) =>
                        handleChange('contact_phone', event.target.value)
                      }
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700" htmlFor="bio">
                    Short bio
                  </label>
                  <textarea
                    id="bio"
                    className="min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    value={formState.bio}
                    onChange={(event) => handleChange('bio', event.target.value)}
                    disabled={isLoading}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Privacy controls</CardTitle>
                <CardDescription>Manage how others see you</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm text-gray-700">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700" htmlFor="directory_visibility">
                    Directory visibility
                  </label>
                  <select
                    id="directory_visibility"
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    value={formState.directory_visibility}
                    onChange={(event) =>
                      handleChange('directory_visibility', event.target.value)
                    }
                    disabled={isLoading}
                  >
                    <option value="alumni">Alumni only</option>
                    <option value="public">Public</option>
                    <option value="private">Private</option>
                  </select>
                </div>

                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary-800"
                    checked={formState.share_email}
                    onChange={(event) => handleChange('share_email', event.target.checked)}
                    disabled={isLoading}
                  />
                  <span>Show my email in the alumni directory.</span>
                </label>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary-800"
                    checked={formState.share_phone}
                    onChange={(event) => handleChange('share_phone', event.target.checked)}
                    disabled={isLoading}
                  />
                  <span>Show my phone number in the alumni directory.</span>
                </label>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary-800"
                    checked={formState.allow_messages}
                    onChange={(event) =>
                      handleChange('allow_messages', event.target.checked)
                    }
                    disabled={isLoading}
                  />
                  <span>Allow other alumni to message me.</span>
                </label>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Notifications</CardTitle>
                <CardDescription>Choose how we keep you updated</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm text-gray-700">
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary-800"
                    checked={formState.notify_email}
                    onChange={(event) => handleChange('notify_email', event.target.checked)}
                    disabled={isLoading}
                  />
                  <span>Email me about events and alumni news.</span>
                </label>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary-800"
                    checked={formState.notify_sms}
                    onChange={(event) => handleChange('notify_sms', event.target.checked)}
                    disabled={isLoading}
                  />
                  <span>Send me SMS alerts for urgent updates.</span>
                </label>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary-800"
                    checked={formState.notify_in_app}
                    onChange={(event) =>
                      handleChange('notify_in_app', event.target.checked)
                    }
                    disabled={isLoading}
                  />
                  <span>Show in-app notifications.</span>
                </label>
              </CardContent>
            </Card>
          </div>

          {successMessage ? (
            <p className="text-sm text-green-700">{successMessage}</p>
          ) : null}

          <div className="flex justify-end">
            <Button
              type="submit"
              className="bg-primary-800 hover:bg-primary-900"
              disabled={isSaving || isLoading}
            >
              {isSaving ? 'Saving...' : 'Save changes'}
            </Button>
          </div>
        </form>
      </section>
    </AppShell>
  );
}
