import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type PageShellProps = {
  leftSidebar?: ReactNode;
  rightSidebar?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  containerClassName?: string;
};

export function PageShell({
  leftSidebar,
  rightSidebar,
  children,
  className,
  contentClassName,
  containerClassName,
}: PageShellProps) {
  const hasLeftSidebar = Boolean(leftSidebar);
  const hasRightSidebar = Boolean(rightSidebar);

  return (
    <section
      className={cn(
        'min-h-full h-full bg-[#F3F4F6] px-4 pb-10 md:px-6 xl:px-8',
        className
      )}
    >
      <div
        className={cn('mx-auto mt-6 h-full w-full max-w-[1408px]', containerClassName)}
      >
        <div
          className={cn(
            'grid h-full gap-6',
            hasLeftSidebar &&
              hasRightSidebar &&
              'xl:grid-cols-[300px_minmax(640px,760px)_300px]',
            hasLeftSidebar &&
              !hasRightSidebar &&
              'xl:grid-cols-[300px_minmax(640px,760px)] xl:justify-center',
            !hasLeftSidebar &&
              hasRightSidebar &&
              'xl:grid-cols-[minmax(640px,760px)_300px] xl:justify-center',
            !hasLeftSidebar &&
              !hasRightSidebar &&
              'xl:grid-cols-[minmax(640px,760px)] xl:justify-center'
          )}
        >
          {hasLeftSidebar ? (
            <aside className="hidden xl:block">
              <div className="sticky top-20">{leftSidebar}</div>
            </aside>
          ) : null}

          <main className={cn('min-w-0 min-h-0 space-y-4', contentClassName)}>
            {children}
          </main>

          {hasRightSidebar ? (
            <aside className="hidden xl:block">
              <div className="sticky top-20">{rightSidebar}</div>
            </aside>
          ) : null}
        </div>

        {hasRightSidebar ? <div className="mt-6 xl:hidden">{rightSidebar}</div> : null}
      </div>
    </section>
  );
}
