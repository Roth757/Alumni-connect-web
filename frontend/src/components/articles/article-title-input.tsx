'use client';

import { cn } from '@/lib/utils';

type ArticleTitleInputProps = {
  value: string;
  onChange: (_value: string) => void;
  placeholder?: string;
  readOnly?: boolean;
  error?: string;
};

export function ArticleTitleInput({
  value,
  onChange,
  placeholder = 'Title',
  readOnly = false,
  error,
}: ArticleTitleInputProps) {
  return (
    <div className="space-y-2">
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        maxLength={150}
        readOnly={readOnly}
        className={cn(
          'w-full bg-transparent text-3xl font-semibold text-foreground placeholder:text-muted-foreground focus:outline-none',
          !readOnly && 'border-b border-transparent focus:border-primary-300'
        )}
      />
      {error ? <p className="text-sm text-rose-500">{error}</p> : null}
    </div>
  );
}
