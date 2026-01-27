import { cn } from '@/lib/utils';
import { Button, type ButtonProps } from '@/components/ui/button';

export function PrimaryButton({ className, ...props }: ButtonProps) {
  return (
    <Button
      className={cn('bg-primary-800 text-white hover:bg-primary-900', className)}
      {...props}
    />
  );
}

export function SecondaryButton({ className, ...props }: ButtonProps) {
  return (
    <Button
      variant="outline"
      className={cn('border-border text-foreground hover:bg-accent', className)}
      {...props}
    />
  );
}
