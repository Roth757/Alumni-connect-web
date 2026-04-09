'use client';

export const PENDING_GOOGLE_REGISTRATION_KEY = 'pending_google_registration';

export type PendingGoogleRegistration = {
  idToken: string;
  email: string;
  firstName: string;
  lastName: string;
  suggestedUsername: string;
};

export const readPendingGoogleRegistration = () => {
  if (typeof window === 'undefined') {
    return null;
  }

  const rawValue = sessionStorage.getItem(PENDING_GOOGLE_REGISTRATION_KEY);
  if (!rawValue) {
    return null;
  }

  try {
    const parsed = JSON.parse(rawValue) as Partial<PendingGoogleRegistration>;
    if (
      typeof parsed.idToken !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.firstName !== 'string' ||
      typeof parsed.lastName !== 'string' ||
      typeof parsed.suggestedUsername !== 'string'
    ) {
      sessionStorage.removeItem(PENDING_GOOGLE_REGISTRATION_KEY);
      return null;
    }
    return parsed as PendingGoogleRegistration;
  } catch {
    sessionStorage.removeItem(PENDING_GOOGLE_REGISTRATION_KEY);
    return null;
  }
};

export const storePendingGoogleRegistration = (payload: PendingGoogleRegistration) => {
  if (typeof window === 'undefined') {
    return;
  }
  sessionStorage.setItem(PENDING_GOOGLE_REGISTRATION_KEY, JSON.stringify(payload));
};

export const clearPendingGoogleRegistration = () => {
  if (typeof window === 'undefined') {
    return;
  }
  sessionStorage.removeItem(PENDING_GOOGLE_REGISTRATION_KEY);
};
