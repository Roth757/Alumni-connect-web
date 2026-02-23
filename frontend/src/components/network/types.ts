export type NetworkPersonBase = {
  id: number;
  username?: string | null;
  name: string;
  subtitle: string;
  avatarUrl?: string | null;
  avatarVersion?: number | string | null;
};

export type RequestListItem = NetworkPersonBase & {
  requestId: number;
  message?: string;
  createdAt?: string;
};

export type ConnectionListItem = NetworkPersonBase & {
  connectionId: number;
  connectedAt?: string;
};

export type DiscoverConnectionState = 'available' | 'pending' | 'connected';

export type DiscoverListItem = NetworkPersonBase & {
  profileId: number;
  status: DiscoverConnectionState;
  mutualLine?: string;
  faculty?: string | null;
  batch?: string | number | null;
  major?: string | null;
};
