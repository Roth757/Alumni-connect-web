import { NetworkAvatar } from '@/components/network/network-avatar';
import { ProfileLink } from '@/components/profile/profile-link';
import { cn } from '@/lib/utils';

type NetworkPersonRowProps = {
  name: string;
  username?: string | null;
  subtitle: string;
  avatarUrl?: string | null;
  avatarVersion?: number | string | null;
  avatarSize?: 'sm' | 'md';
  meta?: React.ReactNode;
  details?: React.ReactNode;
  trailing?: React.ReactNode;
  className?: string;
};

export function NetworkPersonRow({
  name,
  username,
  subtitle,
  avatarUrl,
  avatarVersion,
  avatarSize = 'md',
  meta,
  details,
  trailing,
  className,
}: NetworkPersonRowProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-100/80 transition hover:border-slate-300 sm:p-5 lg:flex-row lg:items-start lg:justify-between',
        className
      )}
    >
      <div className="flex min-w-0 items-start gap-4">
        <NetworkAvatar
          size={avatarSize}
          name={name}
          avatarUrl={avatarUrl}
          avatarVersion={avatarVersion}
          className="shrink-0 ring-1 ring-slate-200/80"
        />
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <ProfileLink
              username={username}
              className="block truncate text-sm font-semibold text-slate-950 transition hover:text-primary-800"
              title={name}
            >
              {name}
            </ProfileLink>
            {meta}
          </div>
          <p className="truncate text-sm text-slate-600">{subtitle}</p>
          {details ? <div className="space-y-2">{details}</div> : null}
        </div>
      </div>

      {trailing ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2 lg:self-center">
          {trailing}
        </div>
      ) : null}
    </div>
  );
}
