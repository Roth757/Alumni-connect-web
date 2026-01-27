'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';

const DEFAULT_CLAMP = 220;

type PostTextProps = {
  text?: string | null;
  title?: string | null;
  linkHref?: string;
  showReadMore?: boolean;
  clampChars?: number;
};

export function PostText({
  text,
  title,
  linkHref,
  showReadMore = false,
  clampChars = DEFAULT_CLAMP,
}: PostTextProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const normalizedText = useMemo(() => (text || '').trim(), [text]);
  const shouldClamp = normalizedText.length > clampChars;
  const displayText = !shouldClamp || isExpanded
    ? normalizedText
    : `${normalizedText.slice(0, clampChars).trimEnd()}…`;
  const expandLabel = showReadMore ? 'Read more' : 'See more';
  const collapseLabel = showReadMore ? 'Read less' : 'See less';

  if (!title && !normalizedText) {
    return null;
  }

  return (
    <div className="space-y-2">
      {title ? (
        linkHref ? (
          <Link
            href={linkHref}
            className="block text-[15px] font-semibold text-foreground hover:text-primary-700"
          >
            {title}
          </Link>
        ) : (
          <p className="text-[15px] font-semibold text-foreground">{title}</p>
        )
      ) : null}
      {normalizedText ? (
        <p className="whitespace-pre-line text-[15px] text-foreground">
          {displayText}
        </p>
      ) : null}
      {shouldClamp ? (
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="text-sm font-semibold text-primary-600 hover:text-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
          aria-label={isExpanded ? collapseLabel : expandLabel}
        >
          {isExpanded ? collapseLabel : expandLabel}
        </button>
      ) : null}
    </div>
  );
}
