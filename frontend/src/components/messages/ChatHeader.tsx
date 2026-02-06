'use client';

import { ChatUserSummary } from '@/lib/chat-types';

type ChatHeaderProps = {
  user: ChatUserSummary | null;
  typing: boolean;
};

export function ChatHeader({ user, typing }: ChatHeaderProps) {
  if (!user) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-sm text-slate-500">Select a conversation.</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-base font-semibold text-slate-900">{user.display_name}</p>
      <p className="text-sm text-slate-500">@{user.username}</p>
      <p className="mt-1 text-sm text-slate-600">
        {user.current_occupation || user.program || 'Alumni network member'}
      </p>
      {typing ? <p className="mt-2 text-xs text-sky-600">typing...</p> : null}
    </div>
  );
}

