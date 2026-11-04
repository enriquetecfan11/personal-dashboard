import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
}

/**Superficie base: tarjeta redondeada con borde sutil. */
export function Card({ className, children, ...rest }: CardProps) {
  return (
    <div
      className={cn('rounded-2xl border border-line bg-card transition-colors duration-200', className)}
      {...rest}
    >
      {children}
    </div>
  );
}
