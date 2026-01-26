import Image from 'next/image';

const gridClass = (count: number) => {
  if (count === 1) return 'grid-cols-1';
  if (count === 2) return 'grid-cols-2';
  return 'grid-cols-2';
};

export function PostMediaGrid({ media }: { media: string[] }) {
  if (media.length === 0) {
    return null;
  }

  const visible = media.slice(0, 3);

  return (
    <div className={`grid gap-2 ${gridClass(visible.length)}`}>
      {visible.map((src, index) => (
        <div
          key={`${src}-${index}`}
          className="relative aspect-[4/3] overflow-hidden rounded-lg bg-muted"
        >
          <Image
            src={src}
            alt="Post media"
            fill
            sizes="(max-width: 768px) 100vw, 520px"
            className="object-cover"
          />
        </div>
      ))}
    </div>
  );
}
