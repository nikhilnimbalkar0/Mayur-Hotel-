import { AlertTriangle, BellRing, CheckCircle2, ChefHat, PackageCheck } from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { KitchenSummary } from '@/types';
import { cn } from '@/utils/cn';

export function KitchenSummaryCards({ summary }: { summary: KitchenSummary }) {
  const cards = [
    { label: 'New Orders', value: summary.newOrders, icon: BellRing, tone: 'info' as const },
    { label: 'Preparing', value: summary.preparing, icon: ChefHat, tone: 'brand' as const },
    { label: 'Ready', value: summary.ready, icon: PackageCheck, tone: 'success' as const },
    { label: 'Completed', value: summary.completed, icon: CheckCircle2, tone: 'default' as const },
    {
      label: 'Delayed Orders',
      value: summary.delayedOrders,
      icon: AlertTriangle,
      tone: summary.delayedOrders > 0 ? ('warning' as const) : ('default' as const),
    },
  ];

  return (
    <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <Card key={c.label} className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                {c.label}
              </p>
              <div
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border',
                  c.tone === 'brand' && 'border-amber-200 bg-amber-50 text-[#9A3412]',
                  c.tone === 'success' && 'border-emerald-200 bg-emerald-50 text-emerald-700',
                  c.tone === 'warning' && 'border-red-200 bg-red-50 text-red-700',
                  c.tone === 'info' && 'border-sky-200 bg-sky-50 text-sky-700',
                  c.tone === 'default' && 'border-[#E7E5E4] bg-[#F3F0EA] text-[#57534E]'
                )}
              >
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-semibold text-[#1C1917] tabular-nums">{c.value}</p>
          </Card>
        );
      })}
    </div>
  );
}
