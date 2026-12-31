import { useHotelSettingsStore } from '@/stores/useHotelSettingsStore';
import {
  DEMO_INVENTORY,
  DEMO_INVOICES,
  DEMO_ORDERS,
  DEMO_REVENUE_BY_CATEGORY,
  DEMO_REVENUE_BY_DAY,
  DEMO_TRANSACTIONS,
} from '@/data/demoData';
import {
  mockCustomerService,
  mockExpenseService,
  mockStaffAndExpenseService,
} from './customerEmployeeExpenseService';
import {
  buildDailyCollectionReport,
  calculateBillingSummary,
  calculatePaymentSummary,
  isCollectedTransaction,
  isPendingUpiTransaction,
} from '@/features/billing/utils';
import type { DashboardDateRange } from '@/features/dashboard/types';
import type {
  CreateRefundInput,
  IPaymentService,
  IReportService,
  VerifyInvoicePaymentInput,
} from '@/services/interfaces';
import type {
  Invoice,
  Order,
  OrderChannel,
  PaymentMethod,
  PaymentTransaction,
  PosPaymentLeg,
  RefundRecord,
  RefundRecordStatus,
} from '@/types';

const delay = (ms = 80) => new Promise((resolve) => setTimeout(resolve, ms));

const orderMetaByNumber = new Map<
  string,
  { orderType: OrderChannel; discountAmount?: number; roundOff?: number; isCancelled?: boolean }
>(
  DEMO_ORDERS.map((o) => [
    o.orderNumber,
    {
      orderType: o.channel,
      discountAmount: o.discountAmount,
      roundOff: o.roundOff,
      isCancelled: o.status === 'cancelled',
    },
  ])
);

let invoicesStore: Invoice[] = [...DEMO_INVOICES];
let transactionsStore: PaymentTransaction[] = DEMO_TRANSACTIONS.map((t) => {
  const inv = DEMO_INVOICES.find((i) => i.invoiceNumber === t.invoiceNumber);
  const meta = inv ? orderMetaByNumber.get(inv.orderNumber) : undefined;
  return {
    ...t,
    orderNumber: t.orderNumber ?? inv?.orderNumber,
    orderType: t.orderType ?? meta?.orderType,
  };
});
let refundsStore: RefundRecord[] = [];

export function allocateNextInvoiceNumber(): string {
  const { invoicePrefix, nextInvoiceNumber, updateSettings } = useHotelSettingsStore.getState();
  const prefix = (invoicePrefix || 'INV-MH').trim();
  let seq = Number.isInteger(nextInvoiceNumber) && nextInvoiceNumber >= 1 ? nextInvoiceNumber : 8846;

  while (
    invoicesStore.some(
      (inv) => inv.invoiceNumber.toLowerCase() === `${prefix}-${seq}`.toLowerCase()
    )
  ) {
    seq += 1;
  }

  updateSettings({ nextInvoiceNumber: seq + 1 });
  return `${prefix}-${seq}`;
}

function enrichInvoice(inv: Invoice): Invoice {
  const meta = orderMetaByNumber.get(inv.orderNumber);
  const linkedTxns = transactionsStore.filter((t) => t.invoiceNumber === inv.invoiceNumber);
  const amountPaid = Number(
    linkedTxns
      .filter(isCollectedTransaction)
      .reduce((sum, t) => sum + t.amount, 0)
      .toFixed(2)
  );
  const isCancelled = inv.isCancelled ?? meta?.isCancelled ?? inv.status === 'void';
  const balanceDue = isCancelled
    ? 0
    : Number(Math.max(0, inv.totalAmount - amountPaid).toFixed(2));

  let status: Invoice['status'] = inv.status;
  if (isCancelled || inv.status === 'void') {
    status = 'void';
  } else if (amountPaid >= inv.totalAmount) {
    status = 'paid';
  } else if (amountPaid > 0) {
    status = 'partially-paid';
  } else {
    status = 'unpaid';
  }

  const linkedRefund = refundsStore.find((r) => r.invoiceNumber === inv.invoiceNumber);

  return {
    ...inv,
    orderType: inv.orderType ?? meta?.orderType ?? 'dine-in',
    discountAmount: inv.discountAmount ?? meta?.discountAmount ?? 0,
    roundOff: inv.roundOff ?? meta?.roundOff ?? 0,
    amountPaid,
    balanceDue,
    status,
    isCancelled,
    refundStatus:
      linkedRefund?.status === 'refund-completed'
        ? 'refund-completed'
        : linkedRefund
          ? 'refund-required'
          : inv.refundStatus,
  };
}

export { mockCustomerService, mockStaffAndExpenseService };

export const mockPaymentService: IPaymentService = {
  async getInvoices() {
    await delay();
    return invoicesStore.map(enrichInvoice);
  },

  async getInvoiceById(id: string) {
    await delay(60);
    const found = invoicesStore.find((inv) => inv.id === id || inv.invoiceNumber === id);
    return found ? enrichInvoice(found) : undefined;
  },

  async getBillingSummary(range?: DashboardDateRange) {
    await delay(60);
    const enriched = invoicesStore.map(enrichInvoice);
    return calculateBillingSummary(enriched, transactionsStore, refundsStore, range);
  },

  async getTransactions() {
    await delay();
    return [...transactionsStore];
  },

  async getPaymentTransactions() {
    await delay();
    return [...transactionsStore];
  },

  async getPaymentById(id: string) {
    await delay(50);
    return transactionsStore.find((t) => t.id === id);
  },

  async getPaymentSummary(range?: DashboardDateRange) {
    await delay(60);
    return calculatePaymentSummary(transactionsStore, refundsStore, range);
  },

  async recordDemoPayment(invoiceId: string, method: PaymentMethod) {
    await delay(80);
    const inv = invoicesStore.find((i) => i.id === invoiceId);
    if (!inv) return undefined;
    const enriched = enrichInvoice(inv);
    const due = enriched.balanceDue ?? inv.totalAmount;
    if (due <= 0) return undefined;

    const txns = await this.recordAdditionalPayment(invoiceId, [
      { method: method === 'Split (Demo)' ? 'Cash' : method, amount: due },
    ]);
    return txns[0];
  },

  async verifyUpiTransaction(id: string, verified: boolean) {
    await delay(70);
    const txn = transactionsStore.find((t) => t.id === id);
    if (!txn) return undefined;
    return this.verifyInvoicePayment(id, {
      result: verified ? 'verified' : 'rejected',
      verifiedAmount: txn.amount,
      actualBankRef: txn.submittedUtr ?? txn.transactionRef,
    });
  },

  async recordAdditionalPayment(invoiceId: string, legs: PosPaymentLeg[]) {
    await delay(80);
    const rawInv = invoicesStore.find((i) => i.id === invoiceId || i.invoiceNumber === invoiceId);
    if (!rawInv) throw new Error('Invoice not found.');
    const inv = enrichInvoice(rawInv);
    if (inv.isCancelled || inv.status === 'void') {
      throw new Error('Cannot record payment against a void or cancelled invoice.');
    }

    const balanceDue = inv.balanceDue ?? 0;
    if (balanceDue <= 0) {
      throw new Error('This invoice has no remaining balance due.');
    }

    const activeLegs = legs.filter((l) => l.amount > 0);
    if (activeLegs.length === 0) {
      throw new Error('Enter at least one positive payment amount.');
    }

    const totalAttempted = Number(
      activeLegs.reduce((s, l) => s + l.amount, 0).toFixed(2)
    );
    if (totalAttempted > balanceDue) {
      throw new Error(
        `Payment total (₹${totalAttempted}) exceeds remaining balance due (₹${balanceDue}).`
      );
    }

    // Duplicate UTR check for UPI legs
    for (const leg of activeLegs) {
      if (leg.method === 'UPI (Demo)' && leg.reference?.trim()) {
        const refNorm = leg.reference.trim().toLowerCase();
        const dup = transactionsStore.some(
          (t) =>
            t.submittedUtr?.toLowerCase() === refNorm ||
            (t.upiVerificationStatus === 'verified' && t.actualBankRef?.toLowerCase() === refNorm)
        );
        if (dup) {
          throw new Error(`Duplicate UTR reference "${leg.reference.trim()}" already exists.`);
        }
      }
    }

    const created: PaymentTransaction[] = [];
    const nowIso = new Date().toISOString();

    for (const leg of activeLegs) {
      const isUpi = leg.method === 'UPI (Demo)';
      const newTxn: PaymentTransaction = {
        id: `txn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        transactionRef: `DEMO-${leg.method.slice(0, 3).toUpperCase()}-${Math.floor(100000 + Math.random() * 900000)}`,
        invoiceNumber: inv.invoiceNumber,
        orderNumber: inv.orderNumber,
        orderType: inv.orderType,
        customerName: inv.customerName,
        amount: Number(leg.amount.toFixed(2)),
        method: leg.method,
        status: isUpi ? 'pending' : 'paid',
        upiVerificationStatus: isUpi ? 'pending-manual-check' : 'not-applicable',
        submittedUtr: isUpi ? leg.reference?.trim() || undefined : undefined,
        timestamp: nowIso,
        isDemoTransaction: true,
      };
      transactionsStore = [newTxn, ...transactionsStore];
      created.push(newTxn);
    }

    // Sync parent invoice status without changing financial snapshot
    const updatedEnriched = enrichInvoice(rawInv);
    invoicesStore = invoicesStore.map((i) =>
      i.id === rawInv.id ? { ...i, status: updatedEnriched.status } : i
    );

    return created;
  },

  async getOutstandingInvoices() {
    await delay(60);
    return invoicesStore
      .map(enrichInvoice)
      .filter((inv) => !inv.isCancelled && (inv.balanceDue ?? 0) > 0);
  },

  async getPendingUpiVerifications() {
    await delay(60);
    return transactionsStore.filter(isPendingUpiTransaction);
  },

  async verifyInvoicePayment(transactionId: string, input: VerifyInvoicePaymentInput) {
    await delay(80);
    const idx = transactionsStore.findIndex((t) => t.id === transactionId);
    if (idx === -1) throw new Error('Payment transaction not found.');
    const current = transactionsStore[idx];

    if (current.upiVerificationStatus === 'verified' && current.status === 'paid') {
      throw new Error('This payment transaction has already been verified.');
    }

    const bankRef = input.actualBankRef.trim();
    if (!bankRef) {
      throw new Error('Actual received bank/UPI transaction reference is required.');
    }

    if (input.result === 'verified') {
      if (Number(input.verifiedAmount.toFixed(2)) !== Number(current.amount.toFixed(2))) {
        throw new Error(
          `Verified amount (₹${input.verifiedAmount}) must match the payment transaction amount (₹${current.amount}).`
        );
      }
      const dupBankRef = transactionsStore.some(
        (t) =>
          t.id !== transactionId &&
          t.upiVerificationStatus === 'verified' &&
          t.actualBankRef?.toLowerCase() === bankRef.toLowerCase()
      );
      if (dupBankRef) {
        throw new Error(`Bank reference "${bankRef}" has already been verified on another transaction.`);
      }
    }

    const updated: PaymentTransaction = {
      ...current,
      upiVerificationStatus: input.result,
      status: input.result === 'verified' ? 'paid' : 'pending',
      actualBankRef: bankRef,
      verifiedAmount: Number(input.verifiedAmount.toFixed(2)),
      verifiedAt: new Date().toISOString(),
      verificationNote: input.note?.trim() || undefined,
    };

    transactionsStore = [
      ...transactionsStore.slice(0, idx),
      updated,
      ...transactionsStore.slice(idx + 1),
    ];

    // Sync parent invoice status
    const rawInv = invoicesStore.find((i) => i.invoiceNumber === updated.invoiceNumber);
    if (rawInv) {
      const enriched = enrichInvoice(rawInv);
      invoicesStore = invoicesStore.map((i) =>
        i.id === rawInv.id ? { ...i, status: enriched.status } : i
      );
    }

    return updated;
  },

  async getRefunds() {
    await delay(60);
    return [...refundsStore];
  },

  async createRefundRecord(input: CreateRefundInput) {
    await delay(80);
    if (!Number.isFinite(input.refundAmount) || input.refundAmount <= 0) {
      throw new Error('Refund amount must be greater than zero.');
    }

    const inv = invoicesStore.find((i) => i.invoiceNumber === input.invoiceNumber);
    const eligibleCollected = Number(
      transactionsStore
        .filter((t) => t.invoiceNumber === input.invoiceNumber && isCollectedTransaction(t))
        .reduce((s, t) => s + t.amount, 0)
        .toFixed(2)
    );

    if (eligibleCollected <= 0) {
      throw new Error('No collected payment exists on this invoice to refund.');
    }

    const alreadyAllocatedRefunds = Number(
      refundsStore
        .filter(
          (r) =>
            r.invoiceNumber === input.invoiceNumber && r.status !== 'refund-rejected'
        )
        .reduce((s, r) => s + r.refundAmount, 0)
        .toFixed(2)
    );

    const remainingRefundable = Number((eligibleCollected - alreadyAllocatedRefunds).toFixed(2));
    if (input.refundAmount > remainingRefundable) {
      throw new Error(
        `Refund amount (₹${input.refundAmount}) exceeds remaining eligible collected amount (₹${remainingRefundable}).`
      );
    }

    const txn = input.transactionId
      ? transactionsStore.find((t) => t.id === input.transactionId)
      : undefined;

    const record: RefundRecord = {
      id: `ref-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      invoiceNumber: input.invoiceNumber,
      orderNumber: input.orderNumber,
      transactionId: txn?.id,
      transactionRef: txn?.transactionRef,
      customerName: inv?.customerName ?? 'Guest',
      refundAmount: Number(input.refundAmount.toFixed(2)),
      eligibleCollectedAmount: eligibleCollected,
      method: input.method,
      managerNote: input.managerNote?.trim() || undefined,
      status: 'refund-required',
      createdAt: new Date().toISOString(),
    };

    refundsStore = [record, ...refundsStore];
    return record;
  },

  async updateRefundStatus(
    refundId: string,
    status: RefundRecordStatus,
    refundReference?: string,
    managerNote?: string
  ) {
    await delay(80);
    const idx = refundsStore.findIndex((r) => r.id === refundId);
    if (idx === -1) throw new Error('Refund record not found.');
    const current = refundsStore[idx];

    if (current.status === 'refund-completed') {
      throw new Error('Completed refund records are immutable and cannot be modified.');
    }
    if (status === 'refund-completed' && !refundReference?.trim()) {
      throw new Error('External refund reference is required to mark a refund completed.');
    }

    const nowIso = new Date().toISOString();
    const updated: RefundRecord = {
      ...current,
      status,
      refundReference: refundReference?.trim() || current.refundReference,
      managerNote: managerNote?.trim() || current.managerNote,
      refundDate: status === 'refund-completed' ? nowIso : current.refundDate,
      completedAt: status === 'refund-completed' ? nowIso : current.completedAt,
    };

    refundsStore = [
      ...refundsStore.slice(0, idx),
      updated,
      ...refundsStore.slice(idx + 1),
    ];
    return updated;
  },

  async getDailyCollectionReport(dateKey: string) {
    await delay(60);
    return buildDailyCollectionReport(dateKey, transactionsStore, refundsStore);
  },

  async registerPosBillingAndPayments(
    order: Order,
    cgst: number,
    sgst: number,
    legs: PosPaymentLeg[]
  ) {
    orderMetaByNumber.set(order.orderNumber, {
      orderType: order.channel,
      discountAmount: order.discountAmount,
      roundOff: order.roundOff,
      isCancelled: order.status === 'cancelled',
    });

    const invoiceNumber = order.invoiceNumber ?? `INV-${order.orderNumber}`;
    const existingInv = invoicesStore.find((inv) => inv.invoiceNumber === invoiceNumber);
    if (!existingInv) {
      const invStatus: Invoice['status'] =
        order.paymentStatus === 'paid'
          ? 'paid'
          : order.paymentStatus === 'partially-paid'
            ? 'partially-paid'
            : 'unpaid';
      const newInv: Invoice = {
        id: `inv-${Date.now()}`,
        invoiceNumber,
        orderNumber: order.orderNumber,
        orderType: order.channel,
        customerName: order.customerName,
        date: order.createdAt,
        subtotal: order.subtotal,
        discountAmount: order.discountAmount ?? 0,
        cgst,
        sgst,
        roundOff: order.roundOff ?? 0,
        totalAmount: order.totalAmount,
        status: invStatus,
      };
      invoicesStore = [newInv, ...invoicesStore];
    }

    for (const leg of legs) {
      if (leg.amount <= 0) continue;
      const isUpi = leg.method === 'UPI (Demo)';
      const isAlreadyVerifiedUpi =
        isUpi && order.upiVerificationStatus === 'verified' && order.paymentStatus === 'paid';
      const newTxn: PaymentTransaction = {
        id: `txn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        transactionRef: `DEMO-${leg.method.slice(0, 3).toUpperCase()}-${Math.floor(100000 + Math.random() * 900000)}`,
        invoiceNumber,
        orderNumber: order.orderNumber,
        orderType: order.channel,
        customerName: order.customerName,
        amount: leg.amount,
        method: leg.method,
        status: isUpi && !isAlreadyVerifiedUpi ? 'pending' : 'paid',
        upiVerificationStatus: isUpi
          ? isAlreadyVerifiedUpi
            ? 'verified'
            : 'pending-manual-check'
          : 'not-applicable',
        submittedUtr: isUpi ? leg.reference || undefined : undefined,
        actualBankRef: isAlreadyVerifiedUpi ? leg.reference : undefined,
        verifiedAmount: isAlreadyVerifiedUpi ? leg.amount : undefined,
        verifiedAt: isAlreadyVerifiedUpi ? new Date().toISOString() : undefined,
        timestamp: order.createdAt,
        isDemoTransaction: true,
      };
      transactionsStore = [newTxn, ...transactionsStore];
    }
  },

  markOrderCancelled(orderNumber: string) {
    const prev = orderMetaByNumber.get(orderNumber);
    orderMetaByNumber.set(orderNumber, {
      orderType: prev?.orderType ?? 'online-pickup',
      discountAmount: prev?.discountAmount,
      roundOff: prev?.roundOff,
      isCancelled: true,
    });
    invoicesStore = invoicesStore.map((inv) =>
      inv.orderNumber === orderNumber
        ? { ...inv, isCancelled: true, status: 'void' }
        : inv
    );
  },
};

export const mockReportService: IReportService = {
  async getDashboardSummary() {
    await delay(100);
    const allExpenses = await mockExpenseService.getExpenses();
    const activeKitchenTickets = DEMO_ORDERS.filter(
      (o) => o.status === 'pending' || o.status === 'confirmed' || o.status === 'preparing'
    ).length;
    const lowStockCount = DEMO_INVENTORY.filter((i) => i.currentStock <= i.reorderLevel).length;
    const totalRevenue = DEMO_REVENUE_BY_DAY.reduce((sum, d) => sum + d.revenue, 0);
    const totalExpenses = allExpenses
      .filter((e) => !e.status || e.status === 'paid')
      .reduce((sum, e) => sum + e.amount, 0);
    const pendingPaymentsAmount = invoicesStore
      .filter((inv) => inv.status === 'unpaid')
      .reduce((sum, inv) => sum + inv.totalAmount, 0);
    const todayRevenue = 48650;
    return {
      todayRevenue,
      totalRevenue,
      todayOrders: 53,
      totalExpenses,
      netCollection: totalRevenue - totalExpenses,
      pendingPaymentsAmount,
      activeKitchenTickets,
      lowStockCount,
      revenueByDay: DEMO_REVENUE_BY_DAY,
      revenueByCategory: DEMO_REVENUE_BY_CATEGORY,
    };
  },
};
