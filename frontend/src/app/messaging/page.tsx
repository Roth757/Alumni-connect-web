import { Suspense } from 'react';
import { MessagingPage } from '@/components/messaging/MessagingPage';

export default function MessagingHomePage() {
  return (
    <Suspense>
      <MessagingPage />
    </Suspense>
  );
}
