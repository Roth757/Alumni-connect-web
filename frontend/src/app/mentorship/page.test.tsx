import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MentorshipPage from '@/app/mentorship/page';

const getMock = vi.fn();
const postMock = vi.fn();
const patchMock = vi.fn();
const pushMock = vi.fn();
const fetchProfileMeMock = vi.fn();

type FixtureState = {
  mentors: unknown[];
  requests: unknown[];
  dashboard: unknown;
  feedback: unknown[];
};

let fixtureState: FixtureState = {
  mentors: [],
  requests: [],
  dashboard: {
    stats: {
      active_total: 0,
      active_as_mentor: 0,
      active_as_mentee: 0,
      pending_incoming: 0,
      pending_outgoing: 0,
      completed_total: 0,
    },
    active_mentorships: [],
    upcoming_sessions: [],
  },
  feedback: [],
};

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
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

vi.mock('@/lib/feed', () => ({
  fetchProfileMe: () => fetchProfileMeMock(),
}));

vi.mock('@/lib/identity', () => ({
  getAvatarSrc: () => '/images/profile.png',
}));

vi.mock('@/lib/api', () => ({
  default: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    patch: (...args: unknown[]) => patchMock(...args),
  },
}));

const baseMentor = {
  id: 10,
  profile: 2,
  profile_detail: {
    id: 2,
    user: {
      id: 2,
      username: 'mentor_one',
      first_name: 'Mentor',
      last_name: 'One',
    },
    program: 'Computer Science',
    current_occupation: 'Product Manager',
    profile_picture_url: null,
    avatar_version: null,
  },
  expertise: 'Product strategy',
  bio: 'I mentor students interested in product and tech.',
  availability: 'Weekends',
  is_active: true,
};

const baseRequest = {
  id: 100,
  mentor: 10,
  mentor_detail: baseMentor,
  mentee: 1,
  mentee_detail: {
    id: 1,
    user: {
      id: 1,
      username: 'student_one',
      first_name: 'Student',
      last_name: 'One',
    },
    current_occupation: 'Student',
    program: 'Computer Science',
    profile_picture_url: null,
    avatar_version: null,
  },
  message: 'Need guidance on internship preparation.',
  status: 'pending',
  scheduled_at: null,
  scheduled_timezone: '',
  scheduled_location: '',
  session_duration_minutes: null,
  schedule_note: '',
  approved_at: null,
  completed_at: null,
  connection_id: null,
  conversation_id: null,
  is_active: false,
  has_feedback: false,
  created_at: '2026-03-15T10:00:00.000Z',
  updated_at: '2026-03-15T10:00:00.000Z',
};

const setupApiGetMock = () => {
  getMock.mockImplementation((url: string) => {
    if (url === '/mentors/') {
      return Promise.resolve({ data: fixtureState.mentors });
    }
    if (url === '/mentorship-requests/') {
      return Promise.resolve({ data: fixtureState.requests });
    }
    if (url === '/mentorship-requests/dashboard/') {
      return Promise.resolve({ data: fixtureState.dashboard });
    }
    if (url === '/mentorship-feedback/') {
      return Promise.resolve({ data: fixtureState.feedback });
    }
    return Promise.resolve({ data: [] });
  });
};

beforeEach(() => {
  getMock.mockReset();
  postMock.mockReset();
  patchMock.mockReset();
  pushMock.mockReset();
  fetchProfileMeMock.mockReset();
  fixtureState = {
    mentors: [baseMentor],
    requests: [],
    dashboard: {
      stats: {
        active_total: 0,
        active_as_mentor: 0,
        active_as_mentee: 0,
        pending_incoming: 0,
        pending_outgoing: 0,
        completed_total: 0,
      },
      active_mentorships: [],
      upcoming_sessions: [],
    },
    feedback: [],
  };
  setupApiGetMock();
  postMock.mockResolvedValue({ data: {} });
  patchMock.mockResolvedValue({ data: {} });
  fetchProfileMeMock.mockResolvedValue({
    user: {
      id: 1,
      username: 'student_one',
      first_name: 'Student',
      last_name: 'One',
    },
    profile: {
      id: 1,
      role: 'student',
      current_occupation: 'Student',
      profile_picture_url: null,
      avatar_version: null,
    },
  });
});

afterEach(() => {
  cleanup();
});

describe('Mentorship page key flows', () => {
  it('does not show mentor profile creation controls to students', async () => {
    render(<MentorshipPage />);

    expect(
      await screen.findByText(
        'Mentor profiles are available only to alumni, admins, and moderators.'
      )
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save mentor profile' })).toBeNull();
  });

  it('submits a mentorship request with a custom message', async () => {
    render(<MentorshipPage />);

    const messageInput = await screen.findByPlaceholderText(
      'Add a short request message (optional)'
    );
    fireEvent.change(messageInput, {
      target: { value: 'I want advice on backend interview prep.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Request mentorship' }));

    await waitFor(() => {
      expect(postMock).toHaveBeenCalledWith('/mentorship-requests/', {
        mentor: 10,
        message: 'I want advice on backend interview prep.',
      });
    });
  });

  it('lets mentors approve incoming mentorship requests', async () => {
    fixtureState.requests = [
      {
        ...baseRequest,
        mentor_detail: {
          ...baseMentor,
          profile: 2,
        },
        mentee: 3,
        mentee_detail: {
          ...baseRequest.mentee_detail,
          id: 3,
          user: {
            id: 3,
            username: 'student_two',
            first_name: 'Student',
            last_name: 'Two',
          },
        },
      },
    ];
    fetchProfileMeMock.mockResolvedValue({
      user: {
        id: 2,
        username: 'mentor_one',
        first_name: 'Mentor',
        last_name: 'One',
      },
      profile: {
        id: 2,
        role: 'alumni',
        current_occupation: 'Product Manager',
        profile_picture_url: null,
        avatar_version: null,
      },
    });

    render(<MentorshipPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));

    await waitFor(() => {
      expect(postMock).toHaveBeenCalledWith('/mentorship-requests/100/approve/', {});
    });
  });

  it('schedules an active mentorship session through the schedule action endpoint', async () => {
    fixtureState.requests = [
      {
        ...baseRequest,
        status: 'approved',
      },
    ];
    fixtureState.dashboard = {
      ...fixtureState.dashboard,
      stats: {
        ...fixtureState.dashboard.stats,
        active_total: 1,
        active_as_mentee: 1,
      },
      active_mentorships: fixtureState.requests,
    };

    render(<MentorshipPage />);

    fireEvent.click(await screen.findByRole('button', { name: 'Schedule session' }));
    const dateInput = document.querySelector<HTMLInputElement>(
      'input[type="datetime-local"]'
    );
    if (!dateInput) {
      throw new Error('Expected schedule datetime input to be rendered.');
    }
    fireEvent.change(dateInput, { target: { value: '2026-04-01T10:30' } });
    fireEvent.change(
      screen.getByPlaceholderText('Timezone (e.g. Asia/Phnom_Penh)'),
      { target: { value: 'Asia/Phnom_Penh' } }
    );
    fireEvent.change(screen.getByPlaceholderText('Meeting location or link'), {
      target: { value: 'Google Meet' },
    });
    fireEvent.change(screen.getByPlaceholderText('Duration in minutes'), {
      target: { value: '45' },
    });
    fireEvent.change(screen.getByPlaceholderText('Session note'), {
      target: { value: 'Bring your CV and portfolio.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save schedule' }));

    await waitFor(() => {
      expect(postMock).toHaveBeenCalledWith('/mentorship-requests/100/schedule/', {
        scheduled_at: expect.any(String),
        scheduled_timezone: 'Asia/Phnom_Penh',
        scheduled_location: 'Google Meet',
        session_duration_minutes: 45,
        schedule_note: 'Bring your CV and portfolio.',
      });
    });
  });

  it('submits mentorship feedback after completion', async () => {
    fixtureState.requests = [
      {
        ...baseRequest,
        status: 'completed',
        completed_at: '2026-03-20T10:00:00.000Z',
      },
    ];

    render(<MentorshipPage />);
    fireEvent.change(await screen.findByRole('combobox'), {
      target: { value: '5' },
    });
    fireEvent.change(screen.getByPlaceholderText('Optional feedback notes'), {
      target: { value: 'Excellent mentorship experience.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit rating' }));

    await waitFor(() => {
      expect(postMock).toHaveBeenCalledWith('/mentorship-feedback/', {
        mentorship: 100,
        rating: 5,
        notes: 'Excellent mentorship experience.',
      });
    });
  });
});
