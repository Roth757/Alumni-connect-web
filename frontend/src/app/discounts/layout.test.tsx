import { describe, expect, it, vi } from 'vitest';
import { redirect } from 'next/navigation';
import DiscountsLayout from '@/app/discounts/layout';

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
}));

describe('Discounts layout redirect', () => {
  it('redirects the legacy discounts route to the merged events and discounts page', () => {
    DiscountsLayout({ children: null });

    expect(redirect).toHaveBeenCalledWith('/events-discounts');
  });
});
