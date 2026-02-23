import { cn } from '@/lib/utils';
import { Button, type ButtonProps } from '@/components/ui/button';

export function PrimaryButton({ className, ...props }: ButtonProps) {
  return (
    <Button
      className={cn(
        'rounded-full bg-primary-800 text-white hover:bg-primary-900',
        className
      )}
      {...props}
    />
  );
}

export function SecondaryButton({ className, ...props }: ButtonProps) {
  return (
    <Button
      variant="outline"
      className={cn(
        'rounded-full border-[#E5E7EB] bg-white text-slate-700 hover:bg-slate-50',
        className
      )}
      {...props}
    />
  );
}
