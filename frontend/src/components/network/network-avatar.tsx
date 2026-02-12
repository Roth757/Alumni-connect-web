import Image from 'next/image';
import { cn } from '@/lib/utils';
import { getAvatarSrc } from '@/lib/identity';

type NetworkAvatarProps = {
  name: string;
  avatarUrl?: string | null;
  avatarVersion?: number | string | null;
  size?: 'sm' | 'md';
  className?: string;
};

const toInitials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AL';
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
};

export function NetworkAvatar({
  name,
  avatarUrl,
  avatarVersion,
  size = 'md',
  className,
}: NetworkAvatarProps) {
  const sizeClass = size === 'sm' ? 'h-10 w-10 text-xs' : 'h-12 w-12 text-sm';
  const imageSize = size === 'sm' ? '40px' : '48px';

  if (!avatarUrl) {
    return (
      <span
        className={cn(
          'inline-flex items-center justify-center rounded-full border border-border bg-accent font-semibold uppercase text-muted-foreground',
          sizeClass,
          className
        )}
        aria-hidden="true"
      >
        {toInitials(name)}
      </span>
    );
  }

  return (
    <span
      className={cn(
        'relative inline-flex overflow-hidden rounded-full border border-border bg-accent',
        sizeClass,
        className
      )}
      aria-hidden="true"
    >
      <Image
        src={getAvatarSrc(avatarUrl, avatarVersion)}
        alt=""
        fill
        sizes={imageSize}
        className="object-cover"
      />
    </span>
  );
}
