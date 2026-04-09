import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';

export default function DiscountsLayout({ children }: { children: ReactNode }) {
  void children;
  redirect('/events-discounts');
}
