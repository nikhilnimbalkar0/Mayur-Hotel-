import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CreditCard,
  IndianRupee,
  Receipt,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { BillingSummary } from '@/types';
import { cn } from '@/utils/cn';
import { formatINR } from '@/utils/format';

export function BillingSummaryCards({ summary }: { summary: BillingSummary }) {
  const cards = [
    { label: 'Total Invoiced', value: formatINR(summary.totalInvoiced, true), icon: Receipt, tone: 'brand' },
    { label: 'Total Collected', value: formatINR(summary.totalCollected, true), icon: IndianRupee, tone: 'success' },
    {
      label: 'Outstanding Amount',
      value: formatINR(summary.outstandingAmount, true),
      icon: Clock,
      tone: summary.outstandingAmount > 0 ? 'warning' : 'default',
    },
    { label: 'Partially Paid', value: String(summary.partiallyPaidCount), icon: CreditCard, tone: 'info' },
    { label: 'Fully Paid', value: String(summary.fullyPaidCount), icon: CheckCircle2, tone: 'success' },
    {
      label: 'Pending UPI Verification',
      value: `${summary.pendingUpiVerificationCount} (${formatINR(summary.pendingUpiVerificationAmount, true)})`,
      icon: ShieldAlert,
      tone: summary.pendingUpiVerificationCount > 0 ? 'warning' : 'default',
    },
    {
      label: 'Refund Required',
      value: formatINR(summary.refundRequiredAmount, true),
      icon: AlertTriangle,
      tone: summary.refundRequiredAmount > 0 ? 'danger' : 'default',
    },
    { label: 'Refund Completed', value: formatINR(summary.refundCompletedAmount, true), icon: RotateCcw, tone: 'default' },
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
