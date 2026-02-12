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
        <div className="grid h-full gap-6 xl:grid-cols-[300px_minmax(640px,760px)_300px]">
          <aside className="hidden xl:block">
            {leftSidebar ? <div className="sticky top-20">{leftSidebar}</div> : null}
          </aside>

          <main className={cn('min-w-0 min-h-0 space-y-4', contentClassName)}>
            {children}
          </main>

          <aside className="hidden xl:block">
            {rightSidebar ? <div className="sticky top-20">{rightSidebar}</div> : null}
          </aside>
        </div>

        {rightSidebar ? <div className="mt-6 xl:hidden">{rightSidebar}</div> : null}
      </div>
    </section>
  );
}
