import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import EventsPage from '@/app/events/page';

const postMock = vi.fn();
const getMock = vi.fn();
const patchMock = vi.fn();
const deleteMock = vi.fn();
const setQueryDataMock = vi.fn();
const invalidateEventsMock = vi.fn();
const useEventsMock = vi.fn();
const useProfileMeMock = vi.fn();

vi.mock('next/image', () => ({
  default: ({ src, alt, ...props }: Record<string, unknown>) => (
    <img
      src={typeof src === 'string' ? src : ''}
      alt={typeof alt === 'string' ? alt : ''}
      {...props}
    />
  ),
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string | { pathname?: string };
    children: React.ReactNode;
  }) => (
    <a href={typeof href === 'string' ? href : href?.pathname || '#'} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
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
  useInvalidateEvents: () => invalidateEventsMock,
}));

vi.mock('@/lib/hooks/use-profile-me', () => ({
  useProfileMe: () => useProfileMeMock(),
}));

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ setQueryData: setQueryDataMock }),
}));

vi.mock('@/lib/api', () => ({
  default: {
    post: (...args: unknown[]) => postMock(...args),
    get: (...args: unknown[]) => getMock(...args),
    patch: (...args: unknown[]) => patchMock(...args),
    delete: (...args: unknown[]) => deleteMock(...args),
  },
}));

const defaultEvent = {
  id: 101,
  title: 'Future Networking Night',
  description: 'Meet alumni and mentors from recent graduating classes.',
  location: 'AUPP Hall',
  start_at: '2099-04-20T09:00:00.000Z',
  end_at: '2099-04-20T11:00:00.000Z',
  capacity: 100,
  status: 'live',
  registration_count: 12,
  is_registered: false,
  spots_remaining: 25,
};

beforeEach(() => {
  postMock.mockReset();
  getMock.mockReset();
  patchMock.mockReset();
  deleteMock.mockReset();
  setQueryDataMock.mockReset();
  invalidateEventsMock.mockReset();
  useEventsMock.mockReset();
  useProfileMeMock.mockReset();

  postMock.mockResolvedValue({});

  useEventsMock.mockReturnValue({
    data: [defaultEvent],
    isLoading: false,
    error: null,
    isFetching: false,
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
        current_occupation: 'Engineer',
        location: 'Phnom Penh',
        profile_picture_url: null,
        avatar_version: null,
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
    expect(registerButton.getAttribute('disabled')).toBeNull();

    fireEvent.click(registerButton);

    await waitFor(() => {
      expect(postMock).toHaveBeenCalledWith('/event-registrations/', { event: 101 });
    });
  });

  it('keeps hidden drawers non-interactive and preserves nearby actions', () => {
    render(<EventsPage />);

    const detailsDrawer = screen.getByLabelText('Event details');
    const composerDrawer = screen.getByLabelText('Create event');

    expect(detailsDrawer.className).toContain('pointer-events-none');
    expect(composerDrawer.className).toContain('pointer-events-none');

    const detailsButton = screen.getByRole('button', { name: 'Details' });
    fireEvent.click(detailsButton);
    expect(detailsDrawer.className).toContain('pointer-events-auto');

    const saveButton = screen.getByRole('button', { name: 'Save event' });
    fireEvent.click(saveButton);
    expect(screen.getByRole('button', { name: 'Unsave event' })).toBeTruthy();
  });

  it('scrolls to registrations when the Events menu item is clicked', () => {
    const scrollIntoViewMock = vi.fn();
    const originalScrollIntoView = window.HTMLElement.prototype.scrollIntoView;
    Object.defineProperty(window.HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoViewMock,
    });

    try {
      render(<EventsPage />);
      const registrationsButtons = screen.getAllByRole('button', { name: 'Registrations' });
      fireEvent.click(registrationsButtons[0]);
      expect(scrollIntoViewMock).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(window.HTMLElement.prototype, 'scrollIntoView', {
        configurable: true,
        value: originalScrollIntoView,
      });
    }
  });
});
