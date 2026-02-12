export const NETWORK_TABS = [
  'overview',
  'requests',
  'connections',
  'discover',
] as const;

export type NetworkTab = (typeof NETWORK_TABS)[number];

export const DEFAULT_NETWORK_TAB: NetworkTab = 'overview';

const NETWORK_TAB_SET = new Set<string>(NETWORK_TABS);

type SearchLike = {
  toString(): string;
};

export const parseNetworkTab = (
  tabValue: string | null | undefined
): NetworkTab => {
  if (tabValue && NETWORK_TAB_SET.has(tabValue)) {
    return tabValue as NetworkTab;
  }
  return DEFAULT_NETWORK_TAB;
};

export const buildNetworkTabHref = (
  tab: NetworkTab,
  searchParams?: SearchLike | null
) => {
  const nextParams = new URLSearchParams(searchParams?.toString() || '');
  nextParams.set('tab', tab);
  return `/network?${nextParams.toString()}`;
};
