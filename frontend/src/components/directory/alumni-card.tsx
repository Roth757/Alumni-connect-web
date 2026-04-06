'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import { Mail, Phone } from 'lucide-react';
import { ProfileLink } from '@/components/profile/profile-link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  directoryBadgeClassName,
  directoryInsetPanelClassName,
  directoryPanelClassName,
} from '@/components/directory/directory-styles';
import { getAvatarSrc } from '@/lib/identity';
import { cn } from '@/lib/utils';

export type AlumniCardProfile = {
  id: number;
  user: {
    username: string;
    first_name: string;
    last_name: string;
  };
  program?: string;
  graduation_year?: number | null;
  current_occupation?: string;
  contact_email?: string;
  contact_phone?: string;
  profile_picture_url?: string;
  avatar_version?: number | null;
};

export type AlumniCardConnection =
  | {
      id: number;
      status: string;
      is_incoming: boolean;
    }
  | undefined;

type AlumniCardProps = {
  profile: AlumniCardProfile;
  isSelf: boolean;
  connection: AlumniCardConnection;
  isConnectBusy: boolean;
  isRequestBusy: boolean;
  onConnect: () => void;
  onAcceptIncoming: () => void;
  onDeclineIncoming: () => void;
  onCancelOutgoing: () => void;
};

type MetadataCardProps = {
  label: string;
  value: ReactNode;
  isPlaceholder?: boolean;
};

type StatusPillProps = {
  tone?: 'neutral' | 'success' | 'warning' | 'accent';
  children: ReactNode;
};

const actionButtonClassName =
  'h-9 rounded-lg px-3.5 text-sm font-semibold transition-colors';

const formatName = (profile: AlumniCardProfile) => {
  const fullName =
    `${profile.user.first_name} ${profile.user.last_name}`.trim();
  return fullName || profile.user.username;
};

function MetadataCard({
  label,
  value,
  isPlaceholder = false,
}: MetadataCardProps) {
  return (
    <div
      className={cn(directoryInsetPanelClassName, 'space-y-1.5 px-3.5 py-3')}
    >
      <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
        {label}
      </dt>
      <dd
        className={cn(
          'text-sm font-medium leading-5 text-slate-900',
          isPlaceholder && 'font-normal text-slate-400'
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function StatusPill({ tone = 'neutral', children }: StatusPillProps) {
  return (
    <span
      className={cn(
        directoryBadgeClassName,
        'text-[11px] font-semibold',
        tone === 'accent' &&
          'border-primary-200 bg-primary-50 text-primary-800',
        tone === 'success' &&
          'border-emerald-200 bg-emerald-50 text-emerald-700',
        tone === 'warning' && 'border-amber-200 bg-amber-50 text-amber-700'
      )}
    >
      {children}
    </span>
  );
}

export function AlumniCard({
  profile,
  isSelf,
  connection,
  isConnectBusy,
  isRequestBusy,
  onConnect,
  onAcceptIncoming,
  onDeclineIncoming,
  onCancelOutgoing,
}: AlumniCardProps) {
  const program = profile.program?.trim() || '';
  const occupation = profile.current_occupation?.trim() || '';
  const graduationYear = profile.graduation_year
    ? String(profile.graduation_year)
    : '';
  const contactEmail = profile.contact_email?.trim() || '';
  const contactPhone = profile.contact_phone?.trim() || '';
  const contactDetails = [contactEmail, contactPhone].filter(Boolean);
  const summaryLine =
    occupation ||
    [program, graduationYear ? `Class of ${graduationYear}` : '']
      .filter(Boolean)
      .join(' • ') ||
    'Verified alumni profile';
  const relationshipBadge = isSelf
    ? 'You'
    : connection?.status === 'accepted'
      ? 'Connected'
      : connection?.status === 'pending' && connection.is_incoming
        ? 'Incoming request'
        : connection?.status === 'pending'
          ? 'Requested'
          : null;
  const relationshipTone: StatusPillProps['tone'] = isSelf
    ? 'success'
    : connection?.status === 'accepted'
      ? 'success'
      : connection?.status === 'pending'
        ? 'warning'
        : 'neutral';

  return (
    <Card
      className={cn(
        directoryPanelClassName,
        'overflow-hidden border-slate-200/90 transition-colors hover:border-slate-300'
      )}
    >
      <CardContent className="p-4 sm:p-5">
        <div className="space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 items-start gap-3.5">
              <Image
                src={getAvatarSrc(
                  profile.profile_picture_url,
                  profile.avatar_version
                )}
                alt={`${formatName(profile)} avatar`}
                width={48}
                height={48}
                className="h-12 w-12 shrink-0 rounded-full border border-slate-200 object-cover"
              />

              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <ProfileLink
                    username={profile.user.username}
                    className="block max-w-full truncate text-base font-semibold text-slate-950 hover:text-primary-800 hover:underline sm:text-lg"
                    title={formatName(profile)}
                  >
                    {formatName(profile)}
                  </ProfileLink>
                  <StatusPill tone="accent">Verified</StatusPill>
                  {relationshipBadge ? (
                    <StatusPill tone={relationshipTone}>
                      {relationshipBadge}
                    </StatusPill>
                  ) : null}
                </div>

                <p className="text-sm font-medium text-slate-500">
                  @{profile.user.username}
                </p>

                <p className="text-sm leading-5 text-slate-600">
                  {summaryLine}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              {isSelf ? null : connection?.status === 'pending' &&
                connection.is_incoming ? (
                <>
                  <Button
                    size="sm"
                    className={cn(
                      actionButtonClassName,
                      'bg-primary-800 text-white hover:bg-primary-900'
                    )}
                    onClick={onAcceptIncoming}
                    disabled={isRequestBusy}
                  >
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className={cn(
                      actionButtonClassName,
                      'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    )}
                    onClick={onDeclineIncoming}
                    disabled={isRequestBusy}
                  >
                    Decline
                  </Button>
                </>
              ) : connection?.status === 'pending' ? (
                <Button
                  size="sm"
                  variant="outline"
                  className={cn(
                    actionButtonClassName,
                    'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  )}
                  onClick={onCancelOutgoing}
                  disabled={isRequestBusy}
                >
                  Cancel request
                </Button>
              ) : connection?.status === 'accepted' ? (
                <StatusPill tone="success">Connected</StatusPill>
              ) : (
                <Button
                  size="sm"
                  className={cn(
                    actionButtonClassName,
                    'bg-primary-800 text-white hover:bg-primary-900'
                  )}
                  onClick={onConnect}
                  disabled={isConnectBusy}
                >
                  {isConnectBusy ? 'Sending...' : 'Connect'}
                </Button>
              )}
            </div>
          </div>

          <dl className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            <MetadataCard
              label="Program"
              value={program || 'Program not listed'}
              isPlaceholder={!program}
            />
            <MetadataCard
              label="Graduation year"
              value={graduationYear || 'Year not listed'}
              isPlaceholder={!graduationYear}
            />
            <MetadataCard
              label="Occupation"
              value={occupation || 'Occupation not listed'}
              isPlaceholder={!occupation}
            />
            <MetadataCard
              label="Contact"
              value={
                contactDetails.length ? (
                  <div className="space-y-1.5">
                    {contactEmail ? (
                      <div className="flex items-center gap-2 text-sm text-slate-700">
                        <Mail className="h-4 w-4 text-slate-400" />
                        <span className="truncate">{contactEmail}</span>
                      </div>
                    ) : null}
                    {contactPhone ? (
                      <div className="flex items-center gap-2 text-sm text-slate-700">
                        <Phone className="h-4 w-4 text-slate-400" />
                        <span className="truncate">{contactPhone}</span>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  'Contact not shared'
                )
              }
              isPlaceholder={!contactDetails.length}
            />
          </dl>
        </div>
      </CardContent>
    </Card>
  );
}
