import { CheckCircle2, FolderTree, PauseCircle, ShieldCheck, UtensilsCrossed, XCircle } from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { FoodSummaryMetrics } from '@/features/food/utils';
import { cn } from '@/utils/cn';

export function FoodSummaryCards({ summary }: { summary: FoodSummaryMetrics }) {
  const cards = [
    {
      label: 'Total Food Items',
      value: summary.totalItems,
      icon: UtensilsCrossed,
      tone: 'brand' as const,
    },
    {
      label: 'Active Food Items',
      value: summary.activeItems,
      icon: ShieldCheck,
      tone: 'success' as const,
    },
    {
      label: 'Inactive Food Items',
      value: summary.inactiveItems,
      icon: PauseCircle,
      tone: 'default' as const,
    },
    {
      label: 'Available Items',
      value: summary.availableItems,
      icon: CheckCircle2,
      tone: 'success' as const,
    },
    {
      label: 'Unavailable Items',
      value: summary.unavailableItems,
      icon: XCircle,
      tone: 'warning' as const,
    },
    {
      label: 'Total Categories',
      value: summary.totalCategories,
      icon: FolderTree,
      tone: 'default' as const,
    },
  ];

  return (
    <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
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
                  c.tone === 'warning' && 'border-amber-300 bg-amber-50 text-amber-800',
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
