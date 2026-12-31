import { useCallback, useState } from 'react';
import { Printer } from 'lucide-react';
import { DataTable, type ColumnDef } from '@/components/data-display/DataTable';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { getLocalDateKey } from '@/features/dashboard/calculations';
import { useAsyncData } from '@/hooks/useAsyncData';
import { paymentService } from '@/services';
import type { DailyCollectionReport, PaymentTransaction } from '@/types';
import { formatDateTime, formatINR } from '@/utils/format';

export function DailyCollectionTab() {
  const [dateKey, setDateKey] = useState(() => getLocalDateKey());

  const fetchReport = useCallback(
    () => paymentService.getDailyCollectionReport(dateKey),
    [dateKey]
  );
  const { data: report, loading } = useAsyncData<DailyCollectionReport | null>(fetchReport, null);

  const txnColumns: ColumnDef<PaymentTransaction>[] = [
    { key: 'ref', header: 'Transaction Ref', cell: (r) => <span className="font-mono text-xs">{r.transactionRef}</span> },
    { key: 'inv', header: 'Invoice #', cell: (r) => <span className="text-xs">{r.invoiceNumber}</span> },
    { key: 'customer', header: 'Customer', cell: (r) => <span className="font-medium">{r.customerName}</span> },
    { key: 'method', header: 'Method', cell: (r) => <span className="text-xs">{r.method}</span> },
    { key: 'amt', header: 'Amount', cell: (r) => <span className="font-semibold tabular-nums">{formatINR(r.amount, true)}</span> },
    { key: 'time', header: 'Time', cell: (r) => <span className="text-xs text-[#78716C]">{formatDateTime(r.timestamp)}</span> },
    {
      key: 'status',
      header: 'Status',
      cell: (r) =>
        r.upiVerificationStatus && r.upiVerificationStatus !== 'not-applicable' ? (
          <StatusBadge status={r.upiVerificationStatus} />
        ) : (
          <StatusBadge status={r.status} />
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-[#57534E]">Collection Date:</span>
          <Input
            type="date"
            aria-label="Collection date"
            value={dateKey}
            onChange={(e) => setDateKey(e.target.value)}
            className="h-9 w-40 text-xs"
          />
          <Button size="sm" variant="outline" onClick={() => setDateKey('2026-12-30')}>
            Demo Day (30 Dec)
          </Button>
        </div>

        <Button size="sm" variant="outline" onClick={() => window.print()}>
          <Printer className="h-3.5 w-3.5" />
          Print Collection Report
        </Button>
      </div>

      {report && (
        <div className="kot-print-area space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Daily Collection Summary ({report.date})</CardTitle>
              <CardDescription>
                Based on actual payment transaction timestamps and refund completion dates.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-3">
                  <p className="text-[#78716C]">Cash Collected</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">
                    {formatINR(report.cashCollected, true)}
                  </p>
                </div>
                <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-3">
                  <p className="text-[#78716C]">Verified UPI Collected</p>
                  <p className="mt-1 text-lg font-semibold text-emerald-800 tabular-nums">
                    {formatINR(report.verifiedUpiCollected, true)}
                  </p>
                </div>
                <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-3">
                  <p className="text-[#78716C]">Card &amp; Other Collected</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">
                    {formatINR(report.cardCollected + report.otherCollected, true)}
                  </p>
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3">
                  <p className="text-amber-900">Pending UPI (Excluded)</p>
                  <p className="mt-1 text-lg font-semibold text-amber-900 tabular-nums">
                    {formatINR(report.pendingUpiAmount, true)}
                  </p>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
                  <p className="text-emerald-900">Total Collected</p>
                  <p className="mt-1 text-lg font-semibold text-emerald-900 tabular-nums">
                    {formatINR(report.totalCollected, true)}
                  </p>
                </div>
                <div className="rounded-lg border border-red-200 bg-red-50/50 p-3">
                  <p className="text-red-900">Refunds Completed</p>
                  <p className="mt-1 text-lg font-semibold text-red-900 tabular-nums">
                    {formatINR(report.refundCompletedAmount, true)}
                  </p>
                </div>
                <div className="rounded-lg border border-[#9A3412]/30 bg-amber-50/40 p-3 sm:col-span-2">
                  <p className="text-[#9A3412] font-semibold">Net Collection After Completed Refunds</p>
                  <p className="mt-1 text-lg font-bold text-[#1C1917] tabular-nums">
                    {formatINR(report.netCollectionAfterRefunds, true)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <DataTable
            data={report.transactions}
            columns={txnColumns}
            keyExtractor={(r) => r.id}
            loading={loading}
            emptyTitle="No transactions on this date"
            emptyDescription="Select another date or click Demo Day (30 Dec) to inspect recorded payments."
          />
        </div>
      )}
    </div>
  );
}
