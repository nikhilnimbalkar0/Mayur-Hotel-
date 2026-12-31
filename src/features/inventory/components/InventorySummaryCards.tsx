import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  IndianRupee,
  Package,
  RotateCcw,
  ShoppingBag,
  XCircle,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { InventorySummary } from '@/types';
import { cn } from '@/utils/cn';
import { formatINR } from '@/utils/format';

export function InventorySummaryCards({ summary }: { summary: InventorySummary }) {
  const cards = [
    { label: 'Total Inventory Items', value: String(summary.totalItems), icon: Package, tone: 'brand' },
    { label: 'Total Stock Value', value: formatINR(summary.totalStockValue, true), icon: IndianRupee, tone: 'success' },
    {
      label: 'Low Stock Items',
      value: String(summary.lowStockCount),
      icon: AlertTriangle,
      tone: summary.lowStockCount > 0 ? 'warning' : 'default',
    },
    {
      label: 'Out of Stock Items',
      value: String(summary.outOfStockCount),
      icon: XCircle,
      tone: summary.outOfStockCount > 0 ? 'danger' : 'default',
    },
    { label: "Today's Stock Inward", value: String(summary.todayInwardCount), icon: ArrowDownLeft, tone: 'success' },
    { label: "Today's Stock Outward", value: String(summary.todayOutwardCount), icon: ArrowUpRight, tone: 'default' },
    { label: 'Pending Purchase Orders', value: String(summary.pendingPurchaseOrders), icon: ShoppingBag, tone: 'info' },
    { label: 'Pending Purchase Returns', value: String(summary.pendingPurchaseReturns), icon: RotateCcw, tone: 'warning' },
  ] as const;

  return (
    <div className="grid gap-3.5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <Card key={c.label} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                {c.label}
              </p>
              <div
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border',
                  c.tone === 'brand' && 'border-amber-200 bg-amber-50 text-[#9A3412]',
                  c.tone === 'success' && 'border-emerald-200 bg-emerald-50 text-emerald-700',
                  c.tone === 'warning' && 'border-amber-300 bg-amber-50 text-amber-800',
                  c.tone === 'danger' && 'border-red-200 bg-red-50 text-red-700',
                  c.tone === 'info' && 'border-sky-200 bg-sky-50 text-sky-700',
                  c.tone === 'default' && 'border-[#E7E5E4] bg-[#F3F0EA] text-[#57534E]'
                )}
              >
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-xl font-semibold text-[#1C1917] tabular-nums">{c.value}</p>
          </Card>
        );
      })}
    </div>
  );
}
