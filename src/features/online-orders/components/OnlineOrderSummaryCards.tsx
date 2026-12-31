import {
  Ban,
  BellRing,
  CheckCircle2,
  ChefHat,
  CreditCard,
  PackageCheck,
  PhoneCall,
  ShieldAlert,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { OnlineOrderSummary } from '@/types';
import { cn } from '@/utils/cn';

export function OnlineOrderSummaryCards({ summary }: { summary: OnlineOrderSummary }) {
  const cards = [
    { label: 'New Requests', value: summary.newRequests, icon: BellRing, tone: 'info' },
    { label: 'Awaiting Confirmation', value: summary.awaitingConfirmation, icon: PhoneCall, tone: 'warning' },
    { label: 'Confirmed', value: summary.confirmed, icon: CheckCircle2, tone: 'success' },
    { label: 'Awaiting Payment', value: summary.awaitingPayment, icon: CreditCard, tone: 'default' },
    { label: 'Pending Verification', value: summary.pendingVerification, icon: ShieldAlert, tone: 'warning' },
    { label: 'Paid / Approved', value: summary.paidApproved, icon: CheckCircle2, tone: 'success' },
    { label: 'Preparing', value: summary.preparing, icon: ChefHat, tone: 'brand' },
    { label: 'Ready for Collection', value: summary.readyForCollection, icon: PackageCheck, tone: 'success' },
    { label: 'Rejected / Cancelled', value: summary.rejectedCancelled, icon: Ban, tone: 'danger' },
  ] as const;

  return (
    <div className="grid gap-3.5 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <Card key={c.label} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-[#78716C] leading-snug">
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
            <p className="mt-2.5 text-2xl font-semibold text-[#1C1917] tabular-nums">{c.value}</p>
          </Card>
        );
      })}
    </div>
  );
}
