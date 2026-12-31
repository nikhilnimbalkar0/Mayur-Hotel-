import { Link } from 'react-router-dom';
import { ArrowRight, ChefHat, CreditCard, ShieldAlert, ShoppingBag } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type {
  KitchenOverviewMetrics,
  OrderOverviewMetrics,
  PaymentOverviewMetrics,
} from '@/features/dashboard/types';
import { formatINR } from '@/utils/format';

interface OperationalOverviewGridProps {
  orderOverview: OrderOverviewMetrics;
  paymentOverview: PaymentOverviewMetrics;
  kitchenOverview: KitchenOverviewMetrics;
}

export function OperationalOverviewGrid({
  orderOverview,
  paymentOverview,
  kitchenOverview,
}: OperationalOverviewGridProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* Order Overview */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-[#9A3412]" />
              Order Overview
            </CardTitle>
            <CardDescription>Online mobile app vs offline POS</CardDescription>
          </div>
          <Link to="/manager/online-orders" className="text-xs font-medium text-[#9A3412] hover:underline">
            Manage
          </Link>
        </CardHeader>
        <CardContent className="space-y-2.5 text-xs">
          <div className="flex justify-between py-1 border-b border-[#F3F0EA]">
            <span className="text-[#57534E]">Total Orders (Selected Range)</span>
            <span className="font-semibold tabular-nums">{orderOverview.total}</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-[#57534E]">Offline — Dine-In</span>
            <span className="font-medium tabular-nums">{orderOverview.dineIn}</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-[#57534E]">Offline — Takeaway</span>
            <span className="font-medium tabular-nums">{orderOverview.takeaway}</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-[#57534E]">Online — Mobile App Pickup</span>
            <span className="font-medium tabular-nums text-sky-800">{orderOverview.onlinePickup}</span>
          </div>
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#F3F0EA] text-center">
            <div className="rounded-lg bg-emerald-50 p-2">
              <p className="font-semibold text-emerald-800 tabular-nums">{orderOverview.completed}</p>
              <p className="text-[10px] text-emerald-700">Completed</p>
            </div>
            <div className="rounded-lg bg-amber-50 p-2">
              <p className="font-semibold text-amber-900 tabular-nums">{orderOverview.pending}</p>
              <p className="text-[10px] text-amber-800">Active/Pending</p>
            </div>
            <div className="rounded-lg bg-red-50 p-2">
              <p className="font-semibold text-red-800 tabular-nums">{orderOverview.cancelled}</p>
              <p className="text-[10px] text-red-700">Cancelled</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 pt-2 text-[11px] font-medium text-[#9A3412]">
            <Link to="/manager/pos" className="inline-flex items-center gap-1 hover:underline">
              POS <ArrowRight className="h-3 w-3" />
            </Link>
            <Link to="/manager/online-orders" className="inline-flex items-center gap-1 hover:underline">
              Online Orders <ArrowRight className="h-3 w-3" />
            </Link>
            <Link to="/manager/kitchen" className="inline-flex items-center gap-1 hover:underline">
              Kitchen <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Payment Overview */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-[#9A3412]" />
              Payment Overview
            </CardTitle>
            <CardDescription>Verified collections vs pending checks</CardDescription>
          </div>
          <Link to="/manager/payments" className="text-xs font-medium text-[#9A3412] hover:underline">
            Verify
          </Link>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          <div className="flex justify-between py-1">
            <span className="text-[#57534E]">Cash Collected</span>
            <span className="font-semibold tabular-nums">{formatINR(paymentOverview.cashCollected, true)}</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-[#57534E]">Verified UPI Payments</span>
            <span className="font-semibold text-emerald-800 tabular-nums">
              {formatINR(paymentOverview.verifiedUpiCollected, true)}
            </span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-[#57534E]">Other Verified Methods (Card)</span>
            <span className="font-semibold tabular-nums">
              {formatINR(paymentOverview.otherMethodsCollected, true)}
            </span>
          </div>
          <div className="flex justify-between py-1 border-t border-[#F3F0EA]">
            <span className="text-amber-900 font-medium">
              Pending UPI Verification ({paymentOverview.pendingUpiCount})
            </span>
            <span className="font-semibold text-amber-900 tabular-nums">
              {formatINR(paymentOverview.pendingUpiAmount, true)}
            </span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-red-700">
              Rejected UPI ({paymentOverview.rejectedUpiCount})
            </span>
            <span className="font-medium text-red-700 tabular-nums">
              {formatINR(paymentOverview.rejectedUpiAmount, true)}
            </span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-[#78716C]">Total Payment Transactions</span>
            <span className="font-medium tabular-nums">{paymentOverview.totalTransactions}</span>
          </div>
          <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50/70 p-2 text-[11px] text-amber-950">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9A3412]" />
            <span>
              Customer UTR/screenshots are not proof. Only manager-verified UPI counts toward collected payments.
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Kitchen Overview */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ChefHat className="h-4 w-4 text-[#9A3412]" />
              Kitchen Overview (KDS)
            </CardTitle>
            <CardDescription>Live ticket counts across prep stages</CardDescription>
          </div>
          <Link to="/manager/kitchen" className="text-xs font-medium text-[#9A3412] hover:underline">
            Open KDS
          </Link>
        </CardHeader>
        <CardContent className="space-y-2.5 text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-3">
              <p className="text-lg font-semibold tabular-nums">{kitchenOverview.newKot}</p>
              <p className="text-[#57534E]">New KOT</p>
            </div>
            <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-3">
              <p className="text-lg font-semibold tabular-nums">{kitchenOverview.confirmed}</p>
              <p className="text-[#57534E]">Confirmed</p>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
              <p className="text-lg font-semibold text-[#9A3412] tabular-nums">
                {kitchenOverview.preparing}
              </p>
              <p className="text-amber-900">Preparing</p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
              <p className="text-lg font-semibold text-emerald-800 tabular-nums">
                {kitchenOverview.ready}
              </p>
              <p className="text-emerald-800">Ready</p>
            </div>
          </div>
          <div className="flex justify-between pt-2 border-t border-[#F3F0EA]">
            <span className="text-[#57534E]">Completed Orders (Total)</span>
            <span className="font-semibold tabular-nums">{kitchenOverview.completed}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-red-700 font-medium">Delayed Orders (Past ETA)</span>
            <span className="font-semibold text-red-700 tabular-nums">{kitchenOverview.delayed}</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
