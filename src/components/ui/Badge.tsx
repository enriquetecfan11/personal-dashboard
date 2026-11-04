import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

type BadgeVariant = 'neutral' | 'blue' | 'green' | 'amber' | 'red' | 'purple' | 'orange';

const variantClasses: Record<BadgeVariant, string> = {
  neutral: 'border-line bg-elevated text-muted',
  blue: 'border-blue-500/30 bg-blue-500/10 text-blue-500 dark:text-blue-400',
  green: 'border-green-500/30 bg-green-500/10 text-green-600 dark:text-green-400',
  amber: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400',
  red: 'border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400',
  purple: 'border-purple-500/30 bg-purple-500/10 text-purple-600 dark:text-purple-400',
  orange: 'border-orange-500/30 bg-orange-500/10 text-orange-600 dark:text-orange-400',
};

export function Badge({
  variant = 'neutral',
  className,
  children,
}: {
  variant?: BadgeVariant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
        variantClasses[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
