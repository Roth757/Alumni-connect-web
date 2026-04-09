'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import axios from 'axios';
import { GoogleLogin, type CredentialResponse } from '@react-oauth/google';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SiteHeader } from '@/components/layout/site-header';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { chatApi } from '@/lib/chat-api';
import { useAuth } from '@/lib/auth';
import { storePendingGoogleRegistration } from '@/lib/google-registration';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    // Clear any residual tokens so the request goes out clean
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    delete chatApi.defaults.headers.common.Authorization;

    try {
      const payload = identifier.includes('@')
        ? { email: identifier, password }
        : { username: identifier, password };
      const response = await chatApi.post('/auth/login', payload);
      const token = response.data?.access;
      const refreshToken = response.data?.refresh;

      if (!token) {
        throw new Error('Missing token');
      }

      login(token, refreshToken);
      router.replace('/home');
    } catch (error) {
      let message = 'Unable to sign in. Check your credentials and try again.';
      if (axios.isAxiosError(error)) {
        message =
          error.response?.data?.detail || error.response?.data?.error || message;
      }
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse: CredentialResponse) => {
    setErrorMessage('');

    if (!credentialResponse.credential) {
      setErrorMessage('Unable to sign in with Google. Please try again.');
      return;
    }

    setIsSubmitting(true);

    // Clear any residual tokens so the request goes out clean
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    delete chatApi.defaults.headers.common.Authorization;

    try {
      const response = await chatApi.post('/auth/google', {
        id_token: credentialResponse.credential,
      });
      const token = response.data?.access;
      const refreshToken = response.data?.refresh;

      if (!token) {
        throw new Error('Missing token');
      }

      login(token, refreshToken);
      router.replace('/home');
    } catch (error) {
      let message = 'Unable to sign in with Google. Please try again.';
      if (axios.isAxiosError(error)) {
        if (error.response?.data?.registration_required) {
          const googleProfile = error.response.data.google_profile;
          storePendingGoogleRegistration({
            idToken: credentialResponse.credential,
            email: googleProfile?.email || '',
            firstName: googleProfile?.first_name || '',
            lastName: googleProfile?.last_name || '',
            suggestedUsername: googleProfile?.suggested_username || '',
          });
          router.push('/register?google=complete');
          return;
        }
        const detail = error.response?.data?.detail;
        if (
          typeof detail === 'string' &&
          (detail.toLowerCase().includes('terms') ||
            detail.toLowerCase().includes('privacy'))
        ) {
          message =
            'Please register first to accept the Terms and Privacy Policy.';
        } else {
          message = detail || error.response?.data?.error || message;
        }
      }
      setErrorMessage(message);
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
        <div className="w-full max-w-md">
          <Link href="/" className="mx-auto flex items-center justify-center gap-3">
            <Image
              src="/images/aupp-logo.png"
              alt="AUPP Logo"
              width={70}
              height={70}
              className="h-24 w-24 rounded-full bg-white p-0.5 shadow"
            />
            <div className="flex flex-col text-white">
              <span className="text-xlg font-semibold leading-tight">
                Alumni Connect
              </span>
              <span className="text-lg text-blue-100">AUPP</span>
            </div>
          </Link>

          <Card className="mt-6 border-white/30 bg-white/95 shadow-xl">
            <CardHeader>
            <CardTitle className="text-primary-800">Welcome back</CardTitle>
              <CardDescription>
                Sign in with your alumni credentials to continue.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={handleSubmit}>
                {googleClientId ? (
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
                <div className="space-y-2">
                  <label
                    className="text-sm font-medium text-gray-700"
                    htmlFor="identifier"
                  >
                    Email or username
                  </label>
                  <Input
                    id="identifier"
                    name="identifier"
                    type="text"
                    autoComplete="username"
                    placeholder="you@aupp.edu.kh"
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label
                    className="text-sm font-medium text-gray-700"
                    htmlFor="password"
                  >
                    Password
                  </label>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                  />
                </div>
                {errorMessage ? (
                  <p className="text-sm text-red-600">{errorMessage}</p>
                ) : null}
                <Button
                  type="submit"
                  className="w-full bg-primary-800 text-white hover:bg-primary-900 hover:bg-white hover:border-2 hover:border-primary-800 hover:text-primary-800"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Signing in...' : 'Login'}
                </Button>
                <p className="text-center text-xs text-gray-500">
                  Need access? Contact the alumni office for an account.
                </p>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
