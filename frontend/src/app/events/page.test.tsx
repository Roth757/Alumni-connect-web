import { describe, expect, it, vi } from 'vitest';
import { redirect } from 'next/navigation';
import EventsPage from '@/app/events/page';

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
}));

describe('Events page redirect', () => {
  it('redirects the legacy events route to the merged news and events page', () => {
    EventsPage();

    expect(redirect).toHaveBeenCalledWith('/news?style=event');
  });
});
