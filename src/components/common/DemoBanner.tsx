import { FlaskConical } from 'lucide-react';
import { cn } from '@/utils/cn';

interface DemoBannerProps {
  compact?: boolean;
  className?: string;
}

export function DemoBanner({ compact = false, className }: DemoBannerProps) {
  if (compact) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border border-amber-300/80 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-amber-900 uppercase',
          className
        )}
      >
        <FlaskConical className="h-3 w-3" />
        Demo Data
      </span>
    );
  }

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3.5 py-2 text-xs text-amber-950',
        className
      )}
    >
      <div className="flex items-center gap-2">
        <FlaskConical className="h-4 w-4 shrink-0 text-[#9A3412]" />
        <span>
          <strong>Frontend Demo Mode:</strong> All hotel records, INR figures, and transactions are local mock data. No real backend or payment gateway is connected.
        </span>
      </div>
    </div>
  );
}
