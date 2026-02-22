'use client';

import Image from 'next/image';
import { ProfileLink } from '@/components/profile/profile-link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { getAvatarSrc } from '@/lib/identity';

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

const formatName = (profile: AlumniCardProfile) => {
  const fullName = `${profile.user.first_name} ${profile.user.last_name}`.trim();
  return fullName || profile.user.username;
};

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
  return (
    <Card className="rounded-xl border border-[#E5E7EB] bg-white shadow-none transition-shadow hover:shadow-[0_6px_20px_rgba(15,23,42,0.06)]">
      <CardContent className="p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <Image
              src={getAvatarSrc(profile.profile_picture_url, profile.avatar_version)}
              alt={`${formatName(profile)} avatar`}
              width={52}
              height={52}
              className="h-12 w-12 rounded-full border border-[#E5E7EB] object-cover"
            />
            <div className="min-w-0">
              <ProfileLink
                username={profile.user.username}
                className="block truncate text-base font-semibold text-primary-800 hover:underline"
                title={formatName(profile)}
              >
                {formatName(profile)}
              </ProfileLink>
              <p className="text-sm text-slate-500">@{profile.user.username}</p>

              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                <span className="rounded-full border border-[#E5E7EB] bg-slate-50 px-2 py-0.5 text-slate-600">
                  {profile.program || 'Program not listed'}
                </span>
                <span className="rounded-full border border-[#E5E7EB] bg-slate-50 px-2 py-0.5 text-slate-600">
                  {profile.graduation_year || 'Year not listed'}
                </span>
                <span className="rounded-full border border-[#E5E7EB] bg-slate-50 px-2 py-0.5 text-slate-600">
                  {profile.current_occupation || 'Occupation not listed'}
                </span>
              </div>

              {profile.contact_email || profile.contact_phone ? (
                <div className="mt-2 space-y-1 text-xs text-slate-500">
                  {profile.contact_email ? <p>Email: {profile.contact_email}</p> : null}
                  {profile.contact_phone ? <p>Phone: {profile.contact_phone}</p> : null}
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 md:justify-end">
            {isSelf ? (
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                You
              </span>
            ) : connection?.status === 'pending' && connection.is_incoming ? (
              <>
                <Button
                  size="sm"
                  className="h-9 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                  onClick={onAcceptIncoming}
                  disabled={isRequestBusy}
                >
                  Accept
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-9 rounded-full border-[#E5E7EB] px-4 text-slate-700 hover:bg-slate-100"
                  onClick={onDeclineIncoming}
                  disabled={isRequestBusy}
                >
                  Decline
                </Button>
              </>
            ) : connection?.status === 'pending' ? (
              <>
                <span className="rounded-full border border-[#E5E7EB] bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                  Requested
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-9 rounded-full border-[#E5E7EB] px-4 text-slate-700 hover:bg-slate-100"
                  onClick={onCancelOutgoing}
                  disabled={isRequestBusy}
                >
                  Cancel
                </Button>
              </>
            ) : connection?.status === 'accepted' ? (
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                Connected
              </span>
            ) : (
              <Button
                size="sm"
                className="h-9 rounded-full bg-primary-800 px-4 text-white hover:bg-primary-900"
                onClick={onConnect}
                disabled={isConnectBusy}
              >
                {isConnectBusy ? 'Sending...' : 'Connect'}
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
