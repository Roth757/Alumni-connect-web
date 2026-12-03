'use client';

import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import axios from 'axios';
import { GoogleLogin, type CredentialResponse } from '@react-oauth/google';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { SiteHeader } from '@/components/layout/site-header';
import { chatApi } from '@/lib/chat-api';
import { useAuth } from '@/lib/auth';
import api from '@/lib/api';
import { PROGRAMS } from '@/constants/programs';
import {
  getMaxGraduationYear,
  isGraduationYearInput,
  MIN_GRADUATION_YEAR,
  validateGraduationYear,
} from '@/lib/graduation-year';
import {
  clearPendingGoogleRegistration,
  readPendingGoogleRegistration,
  storePendingGoogleRegistration,
  type PendingGoogleRegistration,
} from '@/lib/google-registration';

const roleOptions = [
  { value: 'student', label: 'Current Student' },
  { value: 'alumni', label: 'Alumni' },
];

const initialFormState = {
  first_name: '',
  last_name: '',
  username: '',
  email: '',
  password: '',
  role: 'student',
  program: '',
  graduation_year: '',
  current_occupation: '',
  contact_phone: '',
  terms_accepted: false,
  privacy_accepted: false,
};

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegistrationForm />
    </Suspense>
  );
}

function RegistrationForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();
  const [formState, setFormState] = useState(initialFormState);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [showVerificationSteps, setShowVerificationSteps] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingGoogleRegistration, setPendingGoogleRegistration] =
    useState<PendingGoogleRegistration | null>(null);
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const maxGraduationYear = getMaxGraduationYear();
  const isGoogleCompletionRequested = searchParams.get('google') === 'complete';
  const isGoogleCompletionMode = Boolean(pendingGoogleRegistration);

  type FormState = typeof initialFormState;

  const handleChange = <T extends keyof FormState>(field: T, value: FormState[T]) => {
    setFormState((prev) => ({ ...prev, [field]: value }));
  };

  useEffect(() => {
    const pending = readPendingGoogleRegistration();
    if (!pending) {
      setPendingGoogleRegistration(null);
      if (isGoogleCompletionRequested) {
        setErrorMessage('Your Google sign-in session expired. Please continue with Google again.');
      }
      return;
    }

    setPendingGoogleRegistration(pending);
    setFormState((prev) => ({
      ...prev,
      first_name: prev.first_name || pending.firstName,
      last_name: prev.last_name || pending.lastName,
      email: prev.email || pending.email,
      username: prev.username || pending.suggestedUsername,
    }));
  }, [isGoogleCompletionRequested]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setShowVerificationSteps(false);

    if (!formState.program) {
      setErrorMessage('Please select your program.');
      return;
    }
    const graduationYearError = validateGraduationYear(formState.graduation_year);
    if (graduationYearError) {
      setErrorMessage(graduationYearError);
      return;
    }

    setIsSubmitting(true);

    try {
      if (pendingGoogleRegistration) {
        const payload = {
          id_token: pendingGoogleRegistration.idToken,
          first_name: formState.first_name,
          last_name: formState.last_name,
          username: formState.username || undefined,
          role: formState.role,
          program: formState.program,
          graduation_year: formState.graduation_year
            ? Number(formState.graduation_year)
            : undefined,
          current_occupation: formState.current_occupation,
          contact_phone: formState.contact_phone,
          terms_accepted: formState.terms_accepted,
          privacy_accepted: formState.privacy_accepted,
        };

        const response = await chatApi.post('/auth/google', payload);
        const token = response.data?.access;
        const refreshToken = response.data?.refresh;

        clearPendingGoogleRegistration();
        setPendingGoogleRegistration(null);

        if (!token) {
          throw new Error('Missing token');
        }

        login(token, refreshToken);
        router.push('/home');
        return;
      }

      const payload = {
        ...formState,
        graduation_year: formState.graduation_year
          ? Number(formState.graduation_year)
          : undefined,
      };
      const response = await api.post('/auth/register/', payload);
      const approvalStatus = response.data?.profile?.approval_status;

      if (approvalStatus === 'pending') {
        setSuccessMessage(
          'Thanks for registering! Your account is pending approval by the alumni office.'
        );
        setShowVerificationSteps(true);
      } else {
        setSuccessMessage('Account created. You can now sign in.');
        setShowVerificationSteps(false);
      }
      setFormState((prev) => ({ ...prev, password: '' }));
    } catch (error) {
      let message = pendingGoogleRegistration
        ? 'Unable to complete Google sign-in. Please try again.'
        : 'Unable to create your account. Please try again.';
      if (axios.isAxiosError(error)) {
        const detail = error.response?.data?.detail;
        if (
          pendingGoogleRegistration &&
          error.response?.status === 403 &&
          typeof detail === 'string' &&
          detail.toLowerCase().includes('pending')
        ) {
          clearPendingGoogleRegistration();
          setPendingGoogleRegistration(null);
          setSuccessMessage(
            'Thanks for registering! Your account is pending approval by the alumni office.'
          );
          setShowVerificationSteps(true);
          return;
        }
        message = detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse: CredentialResponse) => {
    setErrorMessage('');
    setSuccessMessage('');
    setShowVerificationSteps(false);

    if (!credentialResponse.credential) {
      setErrorMessage('Unable to sign in with Google. Please try again.');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        id_token: credentialResponse.credential,
      };

      const response = await chatApi.post('/auth/google', payload);
      const token = response.data?.access;
      const refreshToken = response.data?.refresh;

      if (!token) {
        throw new Error('Missing token');
      }

      login(token, refreshToken);
      router.push('/home');
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.response?.data?.registration_required) {
          const googleProfile = error.response.data.google_profile;
          const pendingRegistration = {
            idToken: credentialResponse.credential,
            email: googleProfile?.email || '',
            firstName: googleProfile?.first_name || '',
            lastName: googleProfile?.last_name || '',
            suggestedUsername: googleProfile?.suggested_username || '',
          };
          storePendingGoogleRegistration(pendingRegistration);
          setPendingGoogleRegistration(pendingRegistration);
          setFormState((prev) => ({
            ...prev,
            first_name: googleProfile?.first_name || prev.first_name,
            last_name: googleProfile?.last_name || prev.last_name,
            email: googleProfile?.email || prev.email,
            username: googleProfile?.suggested_username || prev.username,
          }));
          router.replace('/register?google=complete');
          return;
        }
        const detail = error.response?.data?.detail;
        if (error.response?.status === 403 && detail?.toLowerCase().includes('pending')) {
          setSuccessMessage(
            'Thanks for registering! Your account is pending approval by the alumni office.'
          );
          setShowVerificationSteps(true);
          return;
        }
        setErrorMessage(detail || 'Unable to sign in with Google. Please try again.');
        return;
      }
      setErrorMessage('Unable to sign in with Google. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleError = () => {
    setErrorMessage('Google sign-in failed. Please try again.');
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#1e3a5f] via-[#2a4a73] to-[#1e3a5f]">
      <SiteHeader variant="glass" />
      <div className="flex min-h-screen items-center justify-center px-4 pb-16 pt-24">
        <div className="w-full max-w-2xl">
          <Link href="/" className="mx-auto flex items-center justify-center gap-3">
            <Image
              src="/images/aupp-logo.png"
              alt="AUPP Logo"
              width={44}
              height={44}
              className="h-11 w-11 rounded-full bg-white p-1 shadow"
            />
            <div className="flex flex-col text-white">
              <span className="text-sm font-semibold leading-tight">
                Alumni Connect
              </span>
              <span className="text-xs text-blue-100">AUPP</span>
            </div>
          </Link>

          <Card className="mt-6 border-white/30 bg-white/95 shadow-xl">
            <CardHeader>
              <CardTitle className="text-primary-800">
                {isGoogleCompletionMode ? 'Complete your Google profile' : 'Create your profile'}
              </CardTitle>
              <CardDescription>
                {isGoogleCompletionMode
                  ? 'Add your academic details so we can finish your Google sign-in.'
                  : 'Join the AUPP alumni network and start connecting.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={handleSubmit}>
                {googleClientId && !isGoogleCompletionMode ? (
                  <div className="space-y-3">
                    <GoogleLogin
                      onSuccess={handleGoogleSuccess}
                      onError={handleGoogleError}
                      width="100%"
                    />
                    <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-gray-400">
                      <span className="h-px flex-1 bg-gray-200" />
                      <span>or</span>
                      <span className="h-px flex-1 bg-gray-200" />
                    </div>
                  </div>
                ) : null}
                {isGoogleCompletionMode ? (
                  <div className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-gray-700">
                    Continuing with Google account{' '}
                    <span className="font-medium text-primary-800">
                      {pendingGoogleRegistration?.email}
                    </span>
                    .
                  </div>
                ) : null}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700" htmlFor="first_name">
                      First name
                    </label>
                    <Input
                      id="first_name"
                      value={formState.first_name}
                      onChange={(event) => handleChange('first_name', event.target.value)}
                      required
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
                      required
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700" htmlFor="username">
                      Username
                    </label>
                    <Input
                      id="username"
                      value={formState.username}
                      onChange={(event) => handleChange('username', event.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700" htmlFor="email">
                      Email
                    </label>
                    <Input
                      id="email"
                      type="email"
                      value={formState.email}
                      onChange={(event) => handleChange('email', event.target.value)}
                      className={isGoogleCompletionMode ? 'bg-gray-50' : undefined}
                      readOnly={isGoogleCompletionMode}
                      required={!isGoogleCompletionMode}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700" htmlFor="role">
                      Role
                    </label>
                    <select
                      id="role"
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      value={formState.role}
                      onChange={(event) => handleChange('role', event.target.value)}
                    >
                      {roleOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700" htmlFor="program">
                      Program
                    </label>
                    <select
                      id="program"
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      value={formState.program}
                      onChange={(event) => handleChange('program', event.target.value)}
                      required
                    >
                      <option value="">Select program</option>
                      {PROGRAMS.map((program) => (
                        <option key={program} value={program}>
                          {program}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label
                      className="text-sm font-medium text-gray-700"
                      htmlFor="graduation_year"
                    >
                      Graduation year
                    </label>
                    <Input
                      id="graduation_year"
                      type="number"
                      className="no-spinner"
                      min={MIN_GRADUATION_YEAR}
                      max={maxGraduationYear}
                      step={1}
                      placeholder="e.g., 2026"
                      value={formState.graduation_year}
                      onChange={(event) => {
                        const value = event.target.value;
                        if (!isGraduationYearInput(value)) {
                          return;
                        }
                        handleChange('graduation_year', value);
                      }}
                    />
                  </div>
                  <div className="space-y-2">
                    <label
                      className="text-sm font-medium text-gray-700"
                      htmlFor="current_occupation"
                    >
                      Current occupation
                    </label>
                    <Input
                      id="current_occupation"
                      value={formState.current_occupation}
                      onChange={(event) =>
                        handleChange('current_occupation', event.target.value)
                      }
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label
                      className="text-sm font-medium text-gray-700"
                      htmlFor="contact_phone"
                    >
                      Contact phone
                    </label>
                    <Input
                      id="contact_phone"
                      value={formState.contact_phone}
                      onChange={(event) => handleChange('contact_phone', event.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700" htmlFor="password">
                      Password
                    </label>
                    {isGoogleCompletionMode ? (
                      <div className="flex h-10 items-center rounded-md border border-input bg-gray-50 px-3 text-sm text-gray-500">
                        Secured by your Google account
                      </div>
                    ) : (
                      <Input
                        id="password"
                        type="password"
                        autoComplete="new-password"
                        value={formState.password}
                        onChange={(event) => handleChange('password', event.target.value)}
                        required
                      />
                    )}
                  </div>
                </div>

                {errorMessage ? (
                  <p className="text-sm text-red-600">{errorMessage}</p>
                ) : null}
                {successMessage ? (
                  <div className="space-y-2 text-sm text-green-700">
                    <p>{successMessage}</p>
                    {showVerificationSteps ? (
                      <p className="text-xs text-gray-600">
                        Want to know what happens next?{' '}
                        <Link href="/verification" className="text-primary-800 hover:underline">
                          View verification steps
                        </Link>
                        .
                      </p>
                    ) : null}
                  </div>
                ) : null}

                <div className="space-y-3 rounded-lg border border-blue-100 bg-blue-50 p-4 text-xs text-gray-700">
                  <label className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary-800"
                      checked={formState.terms_accepted}
                      onChange={(event) =>
                        handleChange('terms_accepted', event.target.checked)
                      }
                      required
                    />
                    <span>
                      I agree to the{' '}
                      <Link href="/terms" className="text-primary-800 hover:underline">
                        Terms of Service
                      </Link>
                      .
                    </span>
                  </label>
                  <label className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary-800"
                      checked={formState.privacy_accepted}
                      onChange={(event) =>
                        handleChange('privacy_accepted', event.target.checked)
                      }
                      required
                    />
                    <span>
                      I have read the{' '}
                      <Link href="/privacy" className="text-primary-800 hover:underline">
                        Privacy Policy
                      </Link>{' '}
                      and consent to data processing.
                    </span>
                  </label>
                </div>

                <Button
                  type="submit"
                  className="w-full bg-primary-800 hover:bg-primary-900"
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? isGoogleCompletionMode
                      ? 'Completing Google sign-in...'
                      : 'Creating account...'
                    : isGoogleCompletionMode
                      ? 'Complete Google sign-in'
                      : 'Create account'}
                </Button>
                <p className="text-center text-xs text-gray-500">
                  Already have access?{' '}
                  <Link href="/login" className="text-primary-800 hover:underline">
                    Sign in
                  </Link>
                </p>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
