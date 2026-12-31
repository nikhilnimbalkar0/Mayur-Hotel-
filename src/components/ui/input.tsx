import * as React from 'react';
import { cn } from '@/utils/cn';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-3 py-1 text-sm text-[#1C1917] placeholder:text-[#78716C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-800/30 focus-visible:border-[#9A3412] disabled:cursor-not-allowed disabled:opacity-50',
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';
