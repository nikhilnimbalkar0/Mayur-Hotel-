import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Globe,
  IndianRupee,
  Receipt,
  ShieldAlert,
  ShoppingBag,
  Store,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import type { DashboardKpiMetrics } from '@/features/dashboard/types';
import { cn } from '@/utils/cn';
import { formatINR } from '@/utils/format';

interface KpiItem {
  label: string;
  value: string;
  statusText: string;
  statusVariant: 'default' | 'brand' | 'success' | 'warning' | 'danger' | 'info';
  comparison?: string;
  to: string;
  icon: LucideIcon;
  tone: 'default' | 'brand' | 'success' | 'warning';
}

export function DashboardKpiGrid({ kpis }: { kpis: DashboardKpiMetrics }) {
  const revComparison =
    kpis.revenueChangePercent !== null
      ? `${kpis.revenueChangePercent >= 0 ? '+' : ''}${kpis.revenueChangePercent}% vs prev. period`
      : 'Single-period demo snapshot';

  const items: KpiItem[] = [
    {
      label: "Today's Total Sales",
      value: formatINR(kpis.todayTotalSales, true),
      statusText: kpis.todayTotalOrders > 0 ? 'Gross today' : 'No orders today',
      statusVariant: kpis.todayTotalOrders > 0 ? 'brand' : 'default',
      comparison: `Completed today: ${formatINR(kpis.todayCompletedSales, true)}`,
      to: '/manager/reports',
      icon: IndianRupee,
      tone: 'brand',
    },
    {
      label: "Today's Total Orders",
      value: String(kpis.todayTotalOrders),
      statusText: 'Current local date',
      statusVariant: 'info',
      comparison: 'Excludes historical days',
      to: '/manager/online-orders',
      icon: ShoppingBag,
      tone: 'default',
    },
    {
      label: 'Completed Orders',
      value: String(kpis.completedOrders),
      statusText: `Sales: ${formatINR(kpis.completedSales, true)}`,
      statusVariant: 'success',
      comparison: 'Completed non-cancelled only',
      to: '/manager/kitchen',
      icon: CheckCircle2,
      tone: 'success',
    },
    {
      label: 'Pending Orders',
      value: String(kpis.pendingOrders),
      statusText: kpis.pendingOrders > 0 ? 'In progress' : 'Clear',
      statusVariant: kpis.pendingOrders > 0 ? 'warning' : 'success',
      comparison: `Outstanding: ${formatINR(kpis.outstandingBalance, true)}`,
      to: '/manager/online-orders',
      icon: Clock,
      tone: kpis.pendingOrders > 0 ? 'warning' : 'default',
    },
    {
      label: 'Online Orders',
      value: String(kpis.onlineOrders),
      statusText: 'Mobile App Pickup',
      statusVariant: 'info',
      comparison: 'No home delivery',
      to: '/manager/online-orders',
      icon: Globe,
      tone: 'default',
    },
    {
      label: 'Offline Orders',
      value: String(kpis.offlineOrders),
      statusText: 'POS Dine-In & Takeaway',
      statusVariant: 'default',
      comparison: 'Counter / Table KOT',
      to: '/manager/pos',
      icon: Store,
      tone: 'default',
    },
    {
      label: 'Gross Order Value',
      value: formatINR(kpis.grossOrderValue, true),
      statusText: 'Valid non-cancelled',
      statusVariant: 'brand',
      comparison: revComparison,
      to: '/manager/reports',
      icon: TrendingUp,
      tone: 'brand',
    },
    {
      label: 'Collected Payments',
      value: formatINR(kpis.collectedPayments, true),
      statusText: 'Verified only',
      statusVariant: 'success',
      comparison: `Outstanding: ${formatINR(kpis.outstandingBalance, true)}`,
      to: '/manager/payments',
      icon: CreditCard,
      tone: 'success',
    },
    {
      label: 'Total Expenses',
      value: formatINR(kpis.totalExpenses, true),
      statusText: 'Recorded',
      statusVariant: 'default',
      comparison: 'In selected range',
      to: '/manager/expenses',
      icon: Receipt,
      tone: 'default',
    },
    {
      label: 'Net Collection',
      value: formatINR(kpis.netCollection, true),
      statusText: 'Collected − Expenses',
      statusVariant: kpis.netCollection >= 0 ? 'success' : 'danger',
      comparison: 'Cashflow (not accounting profit)',
      to: '/manager/payments',
      icon: Wallet,
      tone: kpis.netCollection >= 0 ? 'success' : 'warning',
    },
    {
      label: 'Pending UPI Verification',
      value: `${kpis.pendingUpiCount} (${formatINR(kpis.pendingUpiAmount, true)})`,
      statusText: kpis.pendingUpiCount > 0 ? 'Manual check' : 'Verified',
      statusVariant: kpis.pendingUpiCount > 0 ? 'warning' : 'success',
      comparison: 'Excluded from collected',
      to: '/manager/payments',
      icon: ShieldAlert,
      tone: kpis.pendingUpiCount > 0 ? 'warning' : 'default',
    },
  ];

  return (
    <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Link key={item.label} to={item.to} className="group block">
            <Card className="h-full p-4 transition-all group-hover:border-[#9A3412]/50 group-hover:shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                  {item.label}
                </p>
                <div
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border',
                    item.tone === 'brand' && 'border-amber-200 bg-amber-50 text-[#9A3412]',
                    item.tone === 'success' && 'border-emerald-200 bg-emerald-50 text-emerald-700',
                    item.tone === 'warning' && 'border-amber-300 bg-amber-50 text-amber-800',
                    item.tone === 'default' && 'border-[#E7E5E4] bg-[#F3F0EA] text-[#57534E]'
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 text-xl font-semibold tracking-tight text-[#1C1917] tabular-nums">
                {item.value}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
                <Badge variant={item.statusVariant} className="text-[10px] px-2 py-0">
                  {item.statusText}
                </Badge>
                {item.comparison && (
                  <span className="text-[10px] text-[#78716C] truncate">{item.comparison}</span>
                )}
              </div>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}
