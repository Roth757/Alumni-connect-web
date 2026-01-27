import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export type SectionCardProps = {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
};

export function SectionCard({
  title,
  description,
  actions,
  children,
  className,
  contentClassName,
}: SectionCardProps) {
  const showHeader = Boolean(title || description || actions);

  return (
    <Card className={className}>
      {showHeader ? (
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              {title ? (
                <CardTitle className="text-base text-foreground">
                  {title}
                </CardTitle>
              ) : null}
              {description ? (
                <CardDescription className="mt-1 text-sm text-muted-foreground">
                  {description}
                </CardDescription>
              ) : null}
            </div>
            {actions ? <div className="shrink-0">{actions}</div> : null}
          </div>
        </CardHeader>
      ) : null}
      <CardContent className={cn(showHeader ? 'pt-0' : 'p-6', contentClassName)}>
        {children}
      </CardContent>
    </Card>
  );
}
