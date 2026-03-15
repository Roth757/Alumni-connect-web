import Image from 'next/image';
import { normalizeImageSrc } from '@/lib/image-src';

export type PostMediaItem = {
  url: string;
  width?: number | null;
  height?: number | null;
  type?: 'image' | 'video';
};

type PostMediaProps = {
  media?: PostMediaItem | null;
  alt?: string;
};

export function PostMedia({ media, alt }: PostMediaProps) {
  if (!media?.url) {
    return null;
  }

  if (media.type === 'video') {
    return null;
  }

  const aspectRatio =
    media.width && media.height ? `${media.width} / ${media.height}` : '16 / 9';
  const renderSrc = normalizeImageSrc(media.url);

  return (
    <div
      className="relative w-full overflow-hidden rounded-xl bg-muted"
      style={{ aspectRatio }}
    >
      <Image
        src={renderSrc}
        alt={alt || 'Post image'}
        fill
        sizes="(max-width: 768px) 100vw, 680px"
        className="object-cover"
      />
    </div>
  );
}
