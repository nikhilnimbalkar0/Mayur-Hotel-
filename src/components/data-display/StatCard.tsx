import type { LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn } from '@/utils/cn';

interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: 'default' | 'brand' | 'success' | 'warning';
}

export function StatCard({ label, value, hint, icon: Icon, tone = 'default' }: StatCardProps) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#78716C]">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-[#1C1917] tabular-nums">
            {value}
          </p>
          {hint && <p className="mt-1 text-xs text-[#57534E]">{hint}</p>}
        </div>
        <div
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border',
            tone === 'brand' && 'border-amber-200 bg-amber-50 text-[#9A3412]',
            tone === 'success' && 'border-emerald-200 bg-emerald-50 text-emerald-700',
            tone === 'warning' && 'border-amber-300 bg-amber-50 text-amber-800',
            tone === 'default' && 'border-[#E7E5E4] bg-[#F3F0EA] text-[#57534E]'
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </Card>
  );
}
