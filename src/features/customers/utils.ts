import { isCollectedTransaction } from '@/features/billing/utils';
import type {
  Customer,
  CustomerType,
  Invoice,
  Order,
  PaymentTransaction,
  RefundRecord,
} from '@/types';

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function isValidIndianPhone(phone: string): boolean {
  const norm = normalizePhone(phone);
  return /^[6-9]\d{9}$/.test(norm);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidGstin(gstin: string): boolean {
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(
    gstin.trim().toUpperCase()
  );
}

export interface CustomerFinancialView {
  customer: Customer;
  customerType: CustomerType;
  isActive: boolean;
  linkedOrders: Order[];
  linkedInvoices: Invoice[];
  linkedTransactions: PaymentTransaction[];
  linkedRefunds: RefundRecord[];
  validOrderCount: number;
  totalPurchaseAmount: number;
  collectedAmount: number;
  outstandingBalance: number;
  pendingUpiAmount: number;
  refundedAmount: number;
  refundRequiredAmount: number;
  lastOrderDate: string;
}

export function buildCustomerFinancialView(
  customer: Customer,
  orders: Order[],
  invoices: Invoice[],
  transactions: PaymentTransaction[],
  refunds: RefundRecord[]
): CustomerFinancialView {
  const custPhoneNorm = normalizePhone(customer.phone);
  const custNameNorm = customer.name.trim().toLowerCase();

  const linkedOrders = orders.filter((o) => {
    if (o.customerId && o.customerId === customer.id) return true;
    const oPhone = normalizePhone(o.customerPhone || '');
    if (custPhoneNorm && oPhone) {
      return oPhone === custPhoneNorm;
    }
    return o.customerName.trim().toLowerCase() === custNameNorm;
  });

  const validOrders = linkedOrders.filter((o) => o.status !== 'cancelled');
  const validOrderNumbers = new Set(validOrders.map((o) => o.orderNumber));
  const allOrderNumbers = new Set(linkedOrders.map((o) => o.orderNumber));
  const allOrdersByNumber = new Set(orders.map((o) => o.orderNumber));

  const linkedInvoices = invoices.filter(
    (inv) =>
      validOrderNumbers.has(inv.orderNumber) ||
      (!allOrdersByNumber.has(inv.orderNumber) &&
        !inv.isCancelled &&
        inv.status !== 'void' &&
        inv.customerName.trim().toLowerCase() === custNameNorm)
  );

  const validInvoiceNumbers = new Set(linkedInvoices.map((i) => i.invoiceNumber));

  const linkedTransactions = transactions.filter(
    (t) =>
      validInvoiceNumbers.has(t.invoiceNumber) ||
      (t.orderNumber ? allOrderNumbers.has(t.orderNumber) : false)
  );

  const linkedRefunds = refunds.filter(
    (r) =>
      validInvoiceNumbers.has(r.invoiceNumber) || allOrderNumbers.has(r.orderNumber)
  );

  // Use valid non-cancelled invoices/orders for purchase total
  const orderTotalsForUninvoiced = validOrders
    .filter((o) => !linkedInvoices.some((inv) => inv.orderNumber === o.orderNumber))
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const invoicedTotal = linkedInvoices
    .filter((inv) => !inv.isCancelled && inv.status !== 'void')
    .reduce((sum, inv) => sum + inv.totalAmount, 0);

  const totalPurchaseAmount = Number((invoicedTotal + orderTotalsForUninvoiced).toFixed(2));

  // Collected amount ONLY from valid non-cancelled order transactions that are actually collected
  // Pending manual UPI verification is NEVER counted as collected
  const collectedAmount = Number(
    linkedTransactions
      .filter((t) => {
        const order = linkedOrders.find((o) => o.orderNumber === t.orderNumber);
        if (order?.status === 'cancelled') return false;
        return isCollectedTransaction(t);
      })
      .reduce((sum, t) => sum + t.amount, 0)
      .toFixed(2)
  );

  const pendingUpiAmount = Number(
    linkedTransactions
      .filter(
        (t) =>
          t.method === 'UPI (Demo)' && t.upiVerificationStatus === 'pending-manual-check'
      )
      .reduce((sum, t) => sum + t.amount, 0)
      .toFixed(2)
  );

  const outstandingBalance = Number(
    Math.max(0, totalPurchaseAmount - collectedAmount).toFixed(2)
  );

  const refundedAmount = Number(
    linkedRefunds
      .filter((r) => r.status === 'refund-completed')
      .reduce((sum, r) => sum + r.refundAmount, 0)
      .toFixed(2)
  );

  const refundRequiredAmount = Number(
    linkedRefunds
      .filter((r) => r.status === 'refund-required' || r.status === 'refund-pending')
      .reduce((sum, r) => sum + r.refundAmount, 0)
      .toFixed(2)
  );

  const sortedDates = validOrders
    .map((o) => o.createdAt)
    .sort((a, b) => b.localeCompare(a));

  return {
    customer,
    customerType: customer.customerType ?? 'regular',
    isActive: customer.isActive ?? true,
    linkedOrders,
    linkedInvoices,
    linkedTransactions,
    linkedRefunds,
    validOrderCount: validOrders.length,
    totalPurchaseAmount,
    collectedAmount,
    outstandingBalance,
    pendingUpiAmount,
    refundedAmount,
    refundRequiredAmount,
    lastOrderDate: sortedDates[0] ?? customer.lastVisit,
  };
}

export interface CustomerSummaryMetrics {
  totalCustomers: number;
  activeCustomers: number;
  newThisMonth: number;
  repeatCustomers: number;
  totalOutstandingBalance: number;
  customersWithOutstanding: number;
}

export function calculateCustomerSummary(
  views: CustomerFinancialView[],
  currentMonthPrefix: string
): CustomerSummaryMetrics {
  return {
    totalCustomers: views.length,
    activeCustomers: views.filter((v) => v.isActive).length,
    newThisMonth: views.filter((v) =>
      (v.customer.createdAt ?? v.customer.lastVisit).startsWith(currentMonthPrefix)
    ).length,
    repeatCustomers: views.filter((v) => v.validOrderCount >= 2).length,
    totalOutstandingBalance: Number(
      views.reduce((s, v) => s + v.outstandingBalance, 0).toFixed(2)
    ),
    customersWithOutstanding: views.filter((v) => v.outstandingBalance > 0).length,
  };
}
