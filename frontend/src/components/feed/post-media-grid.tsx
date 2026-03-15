import Image from 'next/image';
import { normalizeImageSrc } from '@/lib/image-src';
const gridClass = (count: number) => {
  if (count === 1) return 'grid-cols-1';
  if (count === 2) return 'grid-cols-2';
  return 'grid-cols-2';
};

type MediaItem = string | { type: 'image' | 'video'; url: string };

const normalizeMedia = (items: MediaItem[]) =>
  items.map((item) =>
    typeof item === 'string'
      ? { type: 'image' as const, url: item }
      : { type: item.type, url: item.url }
  );

export function PostMediaGrid({ media }: { media: MediaItem[] }) {
  if (media.length === 0) {
    return null;
  }

  const visible = normalizeMedia(media).slice(0, 3);

  return (
    <div className={`grid gap-2 ${gridClass(visible.length)}`}>
      {visible.map((item, index) => {
        const renderSrc = normalizeImageSrc(item.url);
        return (
          <div
            key={`${item.url}-${index}`}
            className="relative aspect-[4/3] overflow-hidden rounded-lg bg-muted"
          >
            {item.type === 'video' ? (
              <video
                src={renderSrc}
                controls
                className="h-full w-full object-cover"
              />
            ) : (
              <Image
                src={renderSrc}
                alt="Post media"
                fill
                sizes="(max-width: 768px) 100vw, 520px"
                className="object-cover"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
