'use client';

import { Suspense, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { isAxiosError } from 'axios';
import { AppShell } from '@/components/layout/app-shell';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { verifyCsrPayment } from '@/lib/hooks/use-api';

export default function CsrCheckoutPage() {
  return (
    <Suspense fallback={null}>
      <CsrCheckoutContent />
    </Suspense>
  );
}

function CsrCheckoutContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const sessionId = searchParams.get('session_id') || '';
  const token = searchParams.get('token') || '';

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const isValidCheckoutParams = useMemo(
    () => Boolean(sessionId && token),
    [sessionId, token]
  );

  const handleConfirmPayment = async () => {
    if (!isValidCheckoutParams) return;
    setErrorMessage('');
    setSuccessMessage('');
    setIsSubmitting(true);
    try {
      const response = await verifyCsrPayment({
        session_id: sessionId,
        verification_token: token,
        status: 'success',
      });
      if (!response.verified) {
        setErrorMessage('Payment verification failed.');
        return;
      }
      setSuccessMessage('Payment verified successfully.');
      window.setTimeout(() => {
        router.push('/csr');
      }, 900);
    } catch (error) {
      const fallback = 'Unable to verify payment.';
      const message = isAxiosError(error)
        ? error.response?.data?.detail || error.response?.data?.error || fallback
        : fallback;
      setErrorMessage(String(message));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell title="CSR payment checkout">
      <DashboardLayout>
        <Card className="mx-auto w-full max-w-xl rounded-xl border border-[#E5E7EB] shadow-none">
          <CardHeader>
            <CardTitle className="text-xl text-slate-900">Secure payment checkout</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-0">
            {!isValidCheckoutParams ? (
              <AlertBanner variant="error" title="Invalid payment session">
                Missing checkout parameters. Please restart from the initiative page.
              </AlertBanner>
            ) : null}
            {errorMessage ? (
              <AlertBanner variant="error" title="Payment failed">
                {errorMessage}
              </AlertBanner>
            ) : null}
            {successMessage ? (
              <AlertBanner variant="success" title="Payment complete">
                {successMessage}
              </AlertBanner>
            ) : null}

            <p className="text-sm text-muted-foreground">
              Complete your payment in this secured checkout step. Your CSR contribution will only
              be recorded after verification succeeds.
            </p>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
              Session: {sessionId || 'N/A'}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                onClick={handleConfirmPayment}
                disabled={!isValidCheckoutParams || isSubmitting}
              >
                {isSubmitting ? 'Verifying...' : 'Confirm payment'}
              </Button>
              <Button variant="outline" onClick={() => router.push('/csr')}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      </DashboardLayout>
    </AppShell>
  );
}
