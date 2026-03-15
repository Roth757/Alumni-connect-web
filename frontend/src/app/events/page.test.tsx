import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import EventsPage from '@/app/events/page';

const postMock = vi.fn();
const getMock = vi.fn();
const patchMock = vi.fn();
const replaceMock = vi.fn();
const setQueriesDataMock = vi.fn();
const invalidateQueriesMock = vi.fn();
const useEventsMock = vi.fn();
const useProfileMeMock = vi.fn();

const searchParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock }),
  usePathname: () => '/events',
  useSearchParams: () => searchParams,
}));

vi.mock('next/image', () => ({
  default: ({ src, alt, ...props }: Record<string, unknown>) => (
    <img
      src={typeof src === 'string' ? src : ''}
      alt={typeof alt === 'string' ? alt : ''}
      {...props}
    />
  ),
}));

vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/rich-text/rich-text-input', () => ({
  RichTextInput: () => <div data-testid="rich-text-input" />,
}));

vi.mock('@/components/rich-text/rich-text-content', () => ({
  RichTextContent: ({ content }: { content: unknown }) => (
    <div data-testid="rich-text-content">{JSON.stringify(content)}</div>
  ),
}));

vi.mock('@/components/ui/empty-state', () => ({
  EmptyState: ({
    title,
    description,
    action,
    className,
  }: {
    title: string;
    description?: string;
    action?: React.ReactNode;
    className?: string;
  }) => (
    <div className={className} data-testid="empty-state">
      <p>{title}</p>
      {description ? <p>{description}</p> : null}
      {action}
    </div>
  ),
}));

vi.mock('@/lib/hooks/use-api', () => ({
  EVENTS_QUERY_KEY: ['events'],
  useEvents: (...args: unknown[]) => useEventsMock(...args),
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
  deleteEvent: vi.fn(),
}));

vi.mock('@/lib/hooks/use-profile-me', () => ({
  useProfileMe: () => useProfileMeMock(),
}));

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({
    setQueriesData: setQueriesDataMock,
    invalidateQueries: invalidateQueriesMock,
  }),
}));

vi.mock('@/lib/api', () => ({
  default: {
    post: (...args: unknown[]) => postMock(...args),
    get: (...args: unknown[]) => getMock(...args),
    patch: (...args: unknown[]) => patchMock(...args),
  },
}));

const defaultEvent = {
  id: 101,
  title: 'Future Networking Night',
  description: 'Meet alumni and mentors from recent graduating classes.',
  description_rich: {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Rich event body' }] }],
  },
  location: 'AUPP Hall',
  start_at: '2099-04-20T09:00:00.000Z',
  end_at: '2099-04-20T11:00:00.000Z',
  category: 'networking',
  capacity: 100,
  registration_fee: '0.00',
  registration_currency: 'USD',
  status: 'live',
  registration_count: 12,
  is_registered: false,
  spots_remaining: 25,
};

beforeEach(() => {
  postMock.mockReset();
  getMock.mockReset();
  patchMock.mockReset();
  replaceMock.mockReset();
  setQueriesDataMock.mockReset();
  invalidateQueriesMock.mockReset();
  useEventsMock.mockReset();
  useProfileMeMock.mockReset();

  searchParams.delete('tab');
  searchParams.delete('category');
  searchParams.delete('status');
  searchParams.delete('q');
  searchParams.delete('registered');
  searchParams.delete('page');

  postMock.mockResolvedValue({});

  useEventsMock.mockImplementation((filters: unknown) => {
    const hasFilters = Boolean(filters && Object.keys(filters as Record<string, unknown>).length);
    return {
      data: [defaultEvent],
      isLoading: false,
      error: null,
      isFetching: false,
      ...(hasFilters ? {} : {}),
    };
  });

  useProfileMeMock.mockReturnValue({
    data: {
      user: {
        id: 7,
        first_name: 'Casey',
        last_name: 'Lee',
        username: 'casey',
      },
      profile: {
        role: 'alumni',
      },
    },
  });
});

afterEach(() => {
  cleanup();
});

describe('Events page interactions', () => {
  it('calls register API for an upcoming registerable event', async () => {
    render(<EventsPage />);

    const registerButton = screen.getByRole('button', { name: 'Register' });
    fireEvent.click(registerButton);

    await waitFor(() => {
      expect(postMock).toHaveBeenCalledWith('/event-registrations/', { event: 101 });
    });
  });

  it('opens and closes the event details drawer', () => {
    render(<EventsPage />);

    const detailsDrawer = screen.getByLabelText('Event details');
    expect(detailsDrawer.className).toContain('pointer-events-none');

    fireEvent.click(screen.getAllByRole('button', { name: 'Details' })[0]);
    expect(detailsDrawer.className).toContain('pointer-events-auto');

    fireEvent.click(screen.getByLabelText('Close event details'));
    expect(detailsDrawer.className).toContain('pointer-events-none');
  });

  it('syncs timeframe filter to query params', async () => {
    render(<EventsPage />);

    fireEvent.click(screen.getByRole('button', { name: /Past \(/ }));

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalled();
    });

    const lastCall = replaceMock.mock.calls[replaceMock.mock.calls.length - 1];
    expect(lastCall?.[0]).toContain('tab=past');
  });
});
