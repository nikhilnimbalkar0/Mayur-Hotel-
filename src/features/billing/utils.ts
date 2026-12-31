import { isWithinDateRange, toLocalDateKey } from '@/features/dashboard/calculations';
import type { DashboardDateRange } from '@/features/dashboard/types';
import type {
  BillingSummary,
  DailyCollectionReport,
  Invoice,
  OrderChannel,
  PaymentMethod,
  PaymentSummary,
  PaymentTransaction,
  RefundRecord,
  UpiVerificationStatus,
} from '@/types';

export function isCollectedTransaction(txn: PaymentTransaction): boolean {
  if (txn.method === 'UPI (Demo)') {
    return txn.upiVerificationStatus === 'verified' && txn.status === 'paid';
  }
  return txn.status === 'paid';
}

export function isPendingUpiTransaction(txn: PaymentTransaction): boolean {
  return txn.method === 'UPI (Demo)' && txn.upiVerificationStatus === 'pending-manual-check';
}

export function calculateBillingSummary(
  invoices: Invoice[],
  transactions: PaymentTransaction[],
  refunds: RefundRecord[],
  range?: DashboardDateRange
): BillingSummary {
  const filteredInvoices = range
    ? invoices.filter((inv) => isWithinDateRange(inv.date, range))
    : invoices;
  const filteredTxns = range
    ? transactions.filter((t) => isWithinDateRange(t.timestamp, range))
    : transactions;
  const filteredRefunds = range
    ? refunds.filter((r) => isWithinDateRange(r.createdAt, range))
    : refunds;

  const validInvoices = filteredInvoices.filter((inv) => !inv.isCancelled && inv.status !== 'void');
  const totalInvoiced = Number(
    validInvoices.reduce((s, inv) => s + inv.totalAmount, 0).toFixed(2)
  );
  const totalCollected = Number(
    filteredTxns
      .filter(isCollectedTransaction)
      .reduce((s, t) => s + t.amount, 0)
      .toFixed(2)
  );
  const outstandingAmount = Number(
    validInvoices.reduce((s, inv) => s + (inv.balanceDue ?? 0), 0).toFixed(2)
  );
  const partiallyPaidCount = validInvoices.filter((inv) => inv.status === 'partially-paid').length;
  const fullyPaidCount = validInvoices.filter((inv) => inv.status === 'paid').length;

  const pendingUpiTxns = filteredTxns.filter(isPendingUpiTransaction);
  const pendingUpiVerificationCount = pendingUpiTxns.length;
  const pendingUpiVerificationAmount = Number(
    pendingUpiTxns.reduce((s, t) => s + t.amount, 0).toFixed(2)
  );

  const refundRequiredAmount = Number(
    filteredRefunds
      .filter((r) => r.status === 'refund-required' || r.status === 'refund-pending')
      .reduce((s, r) => s + r.refundAmount, 0)
      .toFixed(2)
  );
  const refundCompletedAmount = Number(
    filteredRefunds
      .filter((r) => r.status === 'refund-completed')
      .reduce((s, r) => s + r.refundAmount, 0)
      .toFixed(2)
  );

  return {
    totalInvoiced,
    totalCollected,
    outstandingAmount,
    partiallyPaidCount,
    fullyPaidCount,
    pendingUpiVerificationAmount,
    pendingUpiVerificationCount,
    refundRequiredAmount,
    refundCompletedAmount,
  };
}

export function calculatePaymentSummary(
  transactions: PaymentTransaction[],
  refunds: RefundRecord[],
  range?: DashboardDateRange
): PaymentSummary {
  const txns = range
    ? transactions.filter((t) => isWithinDateRange(t.timestamp, range))
    : transactions;
  const refs = range
    ? refunds.filter((r) =>
        r.completedAt
          ? isWithinDateRange(r.completedAt, range)
          : isWithinDateRange(r.createdAt, range)
      )
    : refunds;

  let cashCollected = 0;
  let verifiedUpiCollected = 0;
  let cardCollected = 0;
  let otherCollected = 0;
  let pendingVerificationAmount = 0;
  let pendingVerificationCount = 0;

  for (const t of txns) {
    if (isPendingUpiTransaction(t)) {
      pendingVerificationAmount += t.amount;
      pendingVerificationCount += 1;
      continue;
    }
    if (!isCollectedTransaction(t)) continue;

    if (t.method === 'Cash') cashCollected += t.amount;
    else if (t.method === 'UPI (Demo)') verifiedUpiCollected += t.amount;
    else if (t.method === 'Card (Demo)') cardCollected += t.amount;
    else otherCollected += t.amount;
  }

  const totalCollected = Number(
    (cashCollected + verifiedUpiCollected + cardCollected + otherCollected).toFixed(2)
  );
  const refundedAmount = Number(
    refs
      .filter((r) => r.status === 'refund-completed')
      .reduce((s, r) => s + r.refundAmount, 0)
      .toFixed(2)
  );

  return {
    cashCollected: Number(cashCollected.toFixed(2)),
    verifiedUpiCollected: Number(verifiedUpiCollected.toFixed(2)),
    cardCollected: Number(cardCollected.toFixed(2)),
    otherCollected: Number(otherCollected.toFixed(2)),
    totalCollected,
    pendingVerificationAmount: Number(pendingVerificationAmount.toFixed(2)),
    pendingVerificationCount,
    refundedAmount,
  };
}

export function buildDailyCollectionReport(
  dateKey: string,
  transactions: PaymentTransaction[],
  refunds: RefundRecord[]
): DailyCollectionReport {
  const dayTxns = transactions.filter((t) => toLocalDateKey(t.timestamp) === dateKey);
  const completedRefunds = refunds.filter(
    (r) => r.status === 'refund-completed' && r.completedAt && toLocalDateKey(r.completedAt) === dateKey
  );

  let cashCollected = 0;
  let verifiedUpiCollected = 0;
  let cardCollected = 0;
  let otherCollected = 0;
  let pendingUpiAmount = 0;

  for (const t of dayTxns) {
    if (isPendingUpiTransaction(t)) {
      pendingUpiAmount += t.amount;
      continue;
    }
    if (!isCollectedTransaction(t)) continue;

    if (t.method === 'Cash') cashCollected += t.amount;
    else if (t.method === 'UPI (Demo)') verifiedUpiCollected += t.amount;
    else if (t.method === 'Card (Demo)') cardCollected += t.amount;
    else otherCollected += t.amount;
  }

  const totalCollected = Number(
    (cashCollected + verifiedUpiCollected + cardCollected + otherCollected).toFixed(2)
  );
  const refundCompletedAmount = Number(
    completedRefunds.reduce((s, r) => s + r.refundAmount, 0).toFixed(2)
  );
  const netCollectionAfterRefunds = Number((totalCollected - refundCompletedAmount).toFixed(2));

  return {
    date: dateKey,
    cashCollected: Number(cashCollected.toFixed(2)),
    verifiedUpiCollected: Number(verifiedUpiCollected.toFixed(2)),
    cardCollected: Number(cardCollected.toFixed(2)),
    otherCollected: Number(otherCollected.toFixed(2)),
    totalCollected,
    pendingUpiAmount: Number(pendingUpiAmount.toFixed(2)),
    refundCompletedAmount,
    netCollectionAfterRefunds,
    transactions: dayTxns,
    completedRefunds,
  };
}

export interface InvoiceFilters {
  search: string;
  orderType: 'all' | OrderChannel;
  status: 'all' | Invoice['status'];
  date: string;
  sortBy: 'date-desc' | 'date-asc' | 'amount-desc' | 'balance-desc';
}

export function filterAndSortInvoices(invoices: Invoice[], filters: InvoiceFilters): Invoice[] {
  const q = filters.search.trim().toLowerCase();
  const filtered = invoices.filter((inv) => {
    if (q) {
      const match =
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.orderNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q);
      if (!match) return false;
    }
    if (filters.orderType !== 'all' && inv.orderType !== filters.orderType) return false;
    if (filters.status !== 'all' && inv.status !== filters.status) return false;
    if (filters.date && toLocalDateKey(inv.date) !== filters.date) return false;
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (filters.sortBy === 'date-asc') {
      return new Date(a.date).getTime() - new Date(b.date).getTime();
    }
    if (filters.sortBy === 'amount-desc') return b.totalAmount - a.totalAmount;
    if (filters.sortBy === 'balance-desc') {
      return (b.balanceDue ?? 0) - (a.balanceDue ?? 0);
    }
    return new Date(b.date).getTime() - new Date(a.date).getTime();
  });
}

export interface PaymentFilters {
  search: string;
  date: string;
  method: 'all' | PaymentMethod;
  status: 'all' | PaymentTransaction['status'];
  upiStatus: 'all' | UpiVerificationStatus;
  orderType: 'all' | OrderChannel;
}

export function filterTransactions(
  transactions: PaymentTransaction[],
  filters: PaymentFilters
): PaymentTransaction[] {
  const q = filters.search.trim().toLowerCase();
  return transactions
    .filter((t) => {
      if (q) {
        const match =
          t.transactionRef.toLowerCase().includes(q) ||
          t.invoiceNumber.toLowerCase().includes(q) ||
          (t.orderNumber ?? '').toLowerCase().includes(q) ||
          t.customerName.toLowerCase().includes(q) ||
          (t.submittedUtr ?? '').toLowerCase().includes(q) ||
          (t.actualBankRef ?? '').toLowerCase().includes(q);
        if (!match) return false;
      }
      if (filters.date && toLocalDateKey(t.timestamp) !== filters.date) return false;
      if (filters.method !== 'all' && t.method !== filters.method) return false;
      if (filters.status !== 'all' && t.status !== filters.status) return false;
      if (filters.upiStatus !== 'all' && t.upiVerificationStatus !== filters.upiStatus) {
        return false;
      }
      if (filters.orderType !== 'all' && t.orderType !== filters.orderType) return false;
      return true;
    })
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}
