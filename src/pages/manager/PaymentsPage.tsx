import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, CreditCard, IndianRupee, RefreshCw, RotateCcw, ShieldAlert } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchFilterBar } from '@/components/common/SearchFilterBar';
import { DataTable, type ColumnDef } from '@/components/data-display/DataTable';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  calculatePaymentSummary,
  filterTransactions,
  type PaymentFilters,
} from '@/features/billing/utils';
import { useAsyncData } from '@/hooks/useAsyncData';
import { paymentService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import type { OrderChannel, PaymentMethod, PaymentTransaction, UpiVerificationStatus } from '@/types';
import { cn } from '@/utils/cn';
import { formatDateTime, formatINR } from '@/utils/format';

const INITIAL_FILTERS: PaymentFilters = {
  search: '',
  date: '',
  method: 'all',
  status: 'all',
  upiStatus: 'all',
  orderType: 'all',
};

export function PaymentsPage() {
  const addToast = useUIStore((s) => s.addToast);
  const fetchTxns = useCallback(() => paymentService.getPaymentTransactions(), []);
  const fetchRefunds = useCallback(() => paymentService.getRefunds(), []);

  const { data: txns, loading, reload: reloadTxns } = useAsyncData(fetchTxns, []);
  const { data: refunds, reload: reloadRefunds } = useAsyncData(fetchRefunds, []);

  const [filters, setFilters] = useState<PaymentFilters>(INITIAL_FILTERS);
  const [verifyTarget, setVerifyTarget] = useState<PaymentTransaction | null>(null);
  const [actualBankRef, setActualBankRef] = useState('');
  const [verifiedAmount, setVerifiedAmount] = useState('');
  const [managerNote, setManagerNote] = useState('');
  const [verifyError, setVerifyError] = useState<string | null>(null);

  useEffect(() => {
    if (!verifyTarget) return;
    setActualBankRef(verifyTarget.submittedUtr ?? '');
    setVerifiedAmount(String(verifyTarget.amount));
    setManagerNote('');
    setVerifyError(null);
  }, [verifyTarget]);

  const summary = useMemo(
    () => calculatePaymentSummary(txns, refunds),
    [txns, refunds]
  );

  const filtered = useMemo(
    () => filterTransactions(txns, filters),
    [txns, filters]
  );

  const handleManualVerify = async (decision: 'verified' | 'rejected') => {
    if (!verifyTarget) return;
    setVerifyError(null);
    try {
      await paymentService.verifyInvoicePayment(verifyTarget.id, {
        result: decision,
        verifiedAmount: Number(verifiedAmount) || 0,
        actualBankRef,
        note: managerNote,
      });
      addToast({
        title:
          decision === 'verified'
            ? `Verified ${verifyTarget.transactionRef}`
            : `Rejected ${verifyTarget.transactionRef}`,
        description:
          decision === 'verified'
            ? 'Manager confirmed bank credit. Invoice balance updated.'
            : 'Marked as rejected pending genuine credit.',
        variant: decision === 'verified' ? 'success' : 'warning',
      });
      setVerifyTarget(null);
      reloadTxns();
      reloadRefunds();
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'Verification failed.');
    }
  };

  const columns: ColumnDef<PaymentTransaction>[] = [
    {
      key: 'id',
      header: 'Transaction ID',
      cell: (r) => <span className="font-mono text-xs font-semibold">{r.transactionRef}</span>,
    },
    {
      key: 'time',
      header: 'Date & Time',
      cell: (r) => <span className="text-xs text-[#78716C]">{formatDateTime(r.timestamp)}</span>,
    },
    {
      key: 'inv',
      header: 'Invoice #',
      cell: (r) => <span className="text-xs font-medium">{r.invoiceNumber}</span>,
    },
    {
      key: 'ord',
      header: 'Order #',
      cell: (r) => <span className="text-xs text-[#57534E]">{r.orderNumber ?? '—'}</span>,
    },
    {
      key: 'customer',
      header: 'Customer',
      cell: (r) => <span className="font-medium">{r.customerName}</span>,
    },
    {
      key: 'method',
      header: 'Method',
      cell: (r) => <span className="text-xs">{r.method}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      cell: (r) => <span className="font-semibold tabular-nums">{formatINR(r.amount, true)}</span>,
    },
    {
      key: 'status',
      header: 'Payment Status',
      cell: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'upiStatus',
      header: 'UPI Verification',
      cell: (r) => (
        <StatusBadge status={r.upiVerificationStatus ?? 'not-applicable'} />
      ),
    },
    {
      key: 'ref',
      header: 'Reference / UTR',
      cell: (r) => (
        <span className="font-mono text-xs text-[#57534E]">
          {r.actualBankRef ?? r.submittedUtr ?? '—'}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Actions',
      cell: (r) =>
        r.upiVerificationStatus === 'pending-manual-check' ? (
          <Button size="sm" onClick={() => setVerifyTarget(r)}>
            Verify UPI
          </Button>
        ) : (
          <span className="text-xs text-[#78716C]">—</span>
        ),
    },
  ];

  const hasActiveFilters =
    filters.search !== '' ||
    filters.date !== '' ||
    filters.method !== 'all' ||
    filters.status !== 'all' ||
    filters.upiStatus !== 'all' ||
    filters.orderType !== 'all';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments & Static UPI Verification"
        description="Cash, card, split payment legs, and manual static UPI verification ledger (Demo)."
        breadcrumbs={[{ label: 'Manager', to: '/manager/dashboard' }, { label: 'Payments' }]}
        actions={
          <Button
            variant="outline"
            onClick={() => {
              reloadTxns();
              reloadRefunds();
              addToast({ title: 'Payments ledger refreshed' });
            }}
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            Refresh
          </Button>
        }
      />

      {/* Payment Summary Cards */}
      <div className="grid gap-3.5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {[
          { label: 'Cash Collected', value: formatINR(summary.cashCollected, true), icon: IndianRupee },
          { label: 'Verified UPI', value: formatINR(summary.verifiedUpiCollected, true), icon: CheckCircle2 },
          { label: 'Card Collected', value: formatINR(summary.cardCollected, true), icon: CreditCard },
          { label: 'Other Collected', value: formatINR(summary.otherCollected, true), icon: CreditCard },
          { label: 'Total Collected', value: formatINR(summary.totalCollected, true), icon: IndianRupee },
          {
            label: 'Pending Verification',
            value: `${summary.pendingVerificationCount} (${formatINR(summary.pendingVerificationAmount, true)})`,
            icon: ShieldAlert,
          },
          { label: 'Refunded Amount', value: formatINR(summary.refundedAmount, true), icon: RotateCcw },
        ].map((c) => {
          const Icon = c.icon;
          return (
            <Card key={c.label} className="p-3.5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#78716C]">
                  {c.label}
                </p>
                <Icon className="h-3.5 w-3.5 shrink-0 text-[#9A3412]" />
              </div>
              <p className="mt-2 text-lg font-semibold text-[#1C1917] tabular-nums">{c.value}</p>
            </Card>
          );
        })}
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-950">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#9A3412]" />
        <span>
          <strong>Manual UPI Verification Policy:</strong> Customer-submitted UTR numbers and payment screenshots are <strong>not</strong> proof of payment. Inspect your actual bank/UPI app before verifying.
        </span>
      </div>

      <SearchFilterBar
        search={filters.search}
        onSearchChange={(search) => setFilters((f) => ({ ...f, search }))}
        placeholder="Search by transaction ID, invoice #, order #, or UTR..."
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              aria-label="Filter by date"
              value={filters.date}
              onChange={(e) => setFilters((f) => ({ ...f, date: e.target.value }))}
              className="h-9 w-36 text-xs"
            />
            <select
              aria-label="Filter by method"
              value={filters.method}
              onChange={(e) =>
                setFilters((f) => ({ ...f, method: e.target.value as 'all' | PaymentMethod }))
              }
              className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
            >
              <option value="all">All Methods</option>
              <option value="Cash">Cash</option>
              <option value="UPI (Demo)">UPI</option>
              <option value="Card (Demo)">Card</option>
            </select>
            <select
              aria-label="Filter by payment status"
              value={filters.status}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  status: e.target.value as PaymentFilters['status'],
                }))
              }
              className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
            >
              <option value="all">All Payment Statuses</option>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
            </select>
            <select
              aria-label="Filter by UPI status"
              value={filters.upiStatus}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  upiStatus: e.target.value as 'all' | UpiVerificationStatus,
                }))
              }
              className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
            >
              <option value="all">All UPI Statuses</option>
              <option value="pending-manual-check">Pending Manual Check</option>
              <option value="verified">Verified</option>
              <option value="rejected">Rejected</option>
            </select>
            <select
              aria-label="Filter by order type"
              value={filters.orderType}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  orderType: e.target.value as 'all' | OrderChannel,
                }))
              }
              className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
            >
              <option value="all">All Order Types</option>
              <option value="dine-in">Dine-in</option>
              <option value="takeaway">Takeaway</option>
              <option value="parcel">Parcel</option>
              <option value="online-pickup">Online Pickup</option>
            </select>
            {hasActiveFilters && (
              <Button size="sm" variant="ghost" onClick={() => setFilters(INITIAL_FILTERS)}>
                Clear Filters
              </Button>
            )}
          </div>
        }
      />

      <DataTable data={filtered} columns={columns} keyExtractor={(r) => r.id} loading={loading} />

      {/* Dedicated Manual UPI Verification Dialog */}
      <Dialog open={!!verifyTarget} onOpenChange={(o) => !o && setVerifyTarget(null)}>
        <DialogContent className="max-w-md">
          {verifyTarget && (
            <>
              <DialogHeader>
                <DialogTitle>Manual UPI Verification</DialogTitle>
                <DialogDescription>
                  {verifyTarget.invoiceNumber} • Order {verifyTarget.orderNumber ?? '—'}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 text-xs">
                <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-3 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[#78716C]">Submitted UTR</span>
                    <span className="font-mono font-semibold">{verifyTarget.submittedUtr ?? 'None'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#78716C]">Expected Payment Amount</span>
                    <span className="font-semibold tabular-nums">{formatINR(verifyTarget.amount, true)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#78716C]">Submitted Time</span>
                    <span>{formatDateTime(verifyTarget.timestamp)}</span>
                  </div>
                </div>

                {verifyError && (
                  <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
                    {verifyError}
                  </p>
                )}

                <div>
                  <label className="mb-1 block font-medium text-[#57534E]">
                    Actual Received Bank/UPI Reference *
                  </label>
                  <Input
                    value={actualBankRef}
                    onChange={(e) => setActualBankRef(e.target.value)}
                    placeholder="Bank transaction reference..."
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#57534E]">
                    Actual Received Amount (₹) *
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    value={verifiedAmount}
                    onChange={(e) => setVerifiedAmount(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#57534E]">
                    Manager Note (Optional)
                  </label>
                  <Input
                    value={managerNote}
                    onChange={(e) => setManagerNote(e.target.value)}
                    placeholder="Verification or discrepancy note..."
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" onClick={() => setVerifyTarget(null)}>
                    Cancel
                  </Button>
                  <Button variant="destructive" onClick={() => handleManualVerify('rejected')}>
                    Reject
                  </Button>
                  <Button onClick={() => handleManualVerify('verified')}>
                    Verify Credit
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
