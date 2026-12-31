import {
  calculateCompletedSales,
  calculateExpensesTotal,
  calculateGrossOrderValue,
  calculatePaymentOverview,
  getLocalDateKey,
  resolveDateRange,
  toLocalDateKey,
} from '@/features/dashboard/calculations';
import type { DateFilterPreset } from '@/features/dashboard/types';
import { isExcludedExpense, isPaidExpense } from '@/features/expenses/utils';
import { getInventoryStatus } from '@/features/inventory/utils';
import type {
  Expense,
  FoodItem,
  GoodsReceivedNote,
  InventoryItem,
  Invoice,
  KitchenStockTransfer,
  Order,
  PaymentTransaction,
  PayrollRecord,
  PurchaseOrder,
  PurchaseReturn,
  RefundRecord,
  StockAdjustment,
  StockMovement,
  Supplier,
} from '@/types';

export type ReportDatePreset =
  | DateFilterPreset
  | 'last-month'
  | 'this-year'
  | 'all';

export interface ReportDateRange {
  preset: ReportDatePreset;
  startDate: string; // YYYY-MM-DD (empty if 'all')
  endDate: string;   // YYYY-MM-DD (empty if 'all')
}

export function resolveReportDateRange(
  preset: ReportDatePreset,
  customStart?: string,
  customEnd?: string,
  now: Date = new Date()
): ReportDateRange {
  if (preset === 'all') {
    return { preset: 'all', startDate: '', endDate: '' };
  }
  if (preset === 'last-month') {
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const year = prevMonth.getFullYear();
    const month = prevMonth.getMonth();
    const startDate = `${year}-${String(month + 1).padStart(2, '0')}-01`;
    const endDate = getLocalDateKey(new Date(year, month + 1, 0));
    return { preset: 'last-month', startDate, endDate };
  }
  if (preset === 'this-year') {
    const year = now.getFullYear();
    return {
      preset: 'this-year',
      startDate: `${year}-01-01`,
      endDate: `${year}-12-31`,
    };
  }
  const base = resolveDateRange(preset, customStart, customEnd, now);
  return { preset: base.preset, startDate: base.startDate, endDate: base.endDate };
}

export function isWithinReportRange(isoOrDate: string, range: ReportDateRange): boolean {
  if (range.preset === 'all') return true;
  const key = toLocalDateKey(isoOrDate);
  return key >= range.startDate && key <= range.endDate;
}

export interface ReportSummaryCards {
  grossOrderValue: number;
  completedSales: number;
  collectedCustomerPayments: number;
  outstandingCustomerBalance: number;
  operatingExpensesPaid: number;
  payrollPaid: number;
  netOperatingOverview: number;
  pendingExpenses: number;
}

export function calculateReportSummary(
  orders: Order[],
  transactions: PaymentTransaction[],
  expenses: Expense[],
  payrollRecords: PayrollRecord[],
  range: ReportDateRange
): ReportSummaryCards {
  const fOrders = orders.filter((o) => isWithinReportRange(o.createdAt, range));
  const fTxns = transactions.filter((t) => isWithinReportRange(t.timestamp, range));
  const fExpenses = expenses.filter((e) => isWithinReportRange(e.date, range));

  const grossOrderValue = calculateGrossOrderValue(fOrders);
  const completedSales = calculateCompletedSales(fOrders);
  const payOverview = calculatePaymentOverview(fTxns, fOrders);
  const operatingExpensesPaid = calculateExpensesTotal(fExpenses);

  // Payroll paid uses actual payment timestamps within the report date range
  const payrollPaid = Number(
    payrollRecords
      .filter((p) => p.status !== 'cancelled')
      .reduce((sum, rec) => {
        const verifiedPaidInRange = rec.payments
          .filter(
            (p) =>
              isWithinReportRange(p.paidAt, range) &&
              (p.method !== 'UPI (Demo)' || p.upiVerificationStatus === 'verified')
          )
          .reduce((s, p) => s + p.amount, 0);
        return sum + verifiedPaidInRange;
      }, 0)
      .toFixed(2)
  );

  const pendingExpenses = Number(
    fExpenses
      .filter((e) => e.status === 'draft' || e.status === 'pending' || e.status === 'approved')
      .reduce((s, e) => s + e.amount, 0)
      .toFixed(2)
  );

  const netOperatingOverview = Number(
    (payOverview.totalCollected - operatingExpensesPaid - payrollPaid).toFixed(2)
  );

  return {
    grossOrderValue,
    completedSales,
    collectedCustomerPayments: payOverview.totalCollected,
    outstandingCustomerBalance: payOverview.unpaidOrdersBalance,
    operatingExpensesPaid,
    payrollPaid,
    netOperatingOverview,
    pendingExpenses,
  };
}

export interface DailySalesRow {
  date: string;
  orderCount: number;
  grossOrderValue: number;
  completedSales: number;
  collectedPayments: number;
  outstandingBalance: number;
}

export interface MonthlySalesRow {
  month: string; // YYYY-MM
  orderCount: number;
  grossOrderValue: number;
  completedSales: number;
  collectedPayments: number;
}

export interface ChannelComparisonReport {
  onlineCount: number;
  offlineCount: number;
  onlineSalesValue: number;
  offlineSalesValue: number;
  onlineCollected: number;
  offlineCollected: number;
}

export interface PaymentMethodReport {
  cashCollected: number;
  verifiedUpiCollected: number;
  pendingUpiAmount: number;
  cardCollected: number;
  splitOrderCount: number;
  refundCompletedAmount: number;
  refundRequiredAmount: number;
}

export interface FoodPerformanceRow {
  foodItemId: string;
  name: string;
  categoryName: string;
  quantitySold: number;
  salesValue: number;
}

export function buildSalesReports(
  orders: Order[],
  transactions: PaymentTransaction[],
  refunds: RefundRecord[],
  foodItems: FoodItem[],
  range: ReportDateRange
) {
  const fOrders = orders.filter((o) => isWithinReportRange(o.createdAt, range));
  const fTxns = transactions.filter((t) => isWithinReportRange(t.timestamp, range));
  const completedRefunds = refunds.filter(
    (r) =>
      r.status === 'refund-completed' &&
      isWithinReportRange(r.completedAt ?? r.createdAt, range)
  );
  const pendingRefunds = refunds.filter(
    (r) =>
      (r.status === 'refund-required' || r.status === 'refund-pending') &&
      isWithinReportRange(r.createdAt, range)
  );

  // Daily Sales
  const dailyMap = new Map<string, { orders: Order[]; txns: PaymentTransaction[] }>();
  for (const o of fOrders) {
    const key = toLocalDateKey(o.createdAt);
    const bucket = dailyMap.get(key) ?? { orders: [], txns: [] };
    bucket.orders.push(o);
    dailyMap.set(key, bucket);
  }
  for (const t of fTxns) {
    const key = toLocalDateKey(t.timestamp);
    const bucket = dailyMap.get(key) ?? { orders: [], txns: [] };
    bucket.txns.push(t);
    dailyMap.set(key, bucket);
  }

  const dailySales: DailySalesRow[] = Array.from(dailyMap.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, bucket]) => {
      const po = calculatePaymentOverview(bucket.txns, bucket.orders);
      return {
        date,
        orderCount: bucket.orders.filter((o) => o.status !== 'cancelled').length,
        grossOrderValue: calculateGrossOrderValue(bucket.orders),
        completedSales: calculateCompletedSales(bucket.orders),
        collectedPayments: po.totalCollected,
        outstandingBalance: po.unpaidOrdersBalance,
      };
    });

  // Monthly Sales
  const monthlyMap = new Map<string, { orders: Order[]; txns: PaymentTransaction[] }>();
  for (const o of fOrders) {
    const key = toLocalDateKey(o.createdAt).slice(0, 7);
    const bucket = monthlyMap.get(key) ?? { orders: [], txns: [] };
    bucket.orders.push(o);
    monthlyMap.set(key, bucket);
  }
  for (const t of fTxns) {
    const key = toLocalDateKey(t.timestamp).slice(0, 7);
    const bucket = monthlyMap.get(key) ?? { orders: [], txns: [] };
    bucket.txns.push(t);
    monthlyMap.set(key, bucket);
  }
  const monthlySales: MonthlySalesRow[] = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, bucket]) => {
      const po = calculatePaymentOverview(bucket.txns, bucket.orders);
      return {
        month,
        orderCount: bucket.orders.filter((o) => o.status !== 'cancelled').length,
        grossOrderValue: calculateGrossOrderValue(bucket.orders),
        completedSales: calculateCompletedSales(bucket.orders),
        collectedPayments: po.totalCollected,
      };
    });

  // Online vs Offline
  const onlineOrders = fOrders.filter((o) => o.channel === 'online-pickup' && o.status !== 'cancelled');
  const offlineOrders = fOrders.filter((o) => o.channel !== 'online-pickup' && o.status !== 'cancelled');
  const onlineTxns = fTxns.filter((t) => t.orderType === 'online-pickup');
  const offlineTxns = fTxns.filter((t) => t.orderType !== 'online-pickup');
  const channelComparison: ChannelComparisonReport = {
    onlineCount: onlineOrders.length,
    offlineCount: offlineOrders.length,
    onlineSalesValue: calculateGrossOrderValue(onlineOrders),
    offlineSalesValue: calculateGrossOrderValue(offlineOrders),
    onlineCollected: calculatePaymentOverview(onlineTxns, onlineOrders).totalCollected,
    offlineCollected: calculatePaymentOverview(offlineTxns, offlineOrders).totalCollected,
  };

  // Payment Method Report
  const payOverview = calculatePaymentOverview(fTxns, fOrders);
  const cardCollected = Number(
    fTxns
      .filter((t) => t.method === 'Card (Demo)' && t.status === 'paid')
      .reduce((s, t) => s + t.amount, 0)
      .toFixed(2)
  );
  const splitOrderCount = fOrders.filter(
    (o) => o.status !== 'cancelled' && o.paymentMethod === 'Split (Demo)'
  ).length;
  const refundCompletedAmount = Number(
    completedRefunds
      .reduce((s, r) => s + r.refundAmount, 0)
      .toFixed(2)
  );
  const refundRequiredAmount = Number(
    pendingRefunds
      .reduce((s, r) => s + r.refundAmount, 0)
      .toFixed(2)
  );

  const paymentReport: PaymentMethodReport = {
    cashCollected: payOverview.cashCollected,
    verifiedUpiCollected: payOverview.verifiedUpiCollected,
    pendingUpiAmount: payOverview.pendingUpiAmount,
    cardCollected,
    splitOrderCount,
    refundCompletedAmount,
    refundRequiredAmount,
  };

  // Food & Category Performance (from non-cancelled orders)
  const foodById = new Map(foodItems.map((f) => [f.id, f]));
  const itemPerf = new Map<string, FoodPerformanceRow>();
  const catPerf = new Map<string, { categoryName: string; quantitySold: number; salesValue: number }>();

  for (const o of fOrders) {
    if (o.status === 'cancelled') continue;
    for (const line of o.items) {
      const meta = foodById.get(line.foodItemId);
      const catName = meta?.categoryName ?? 'Menu Item';
      const existing = itemPerf.get(line.foodItemId) ?? {
        foodItemId: line.foodItemId,
        name: line.name,
        categoryName: catName,
        quantitySold: 0,
        salesValue: 0,
      };
      const lineVal = line.unitPrice * line.quantity;
      existing.quantitySold += line.quantity;
      existing.salesValue = Number((existing.salesValue + lineVal).toFixed(2));
      itemPerf.set(line.foodItemId, existing);

      const catEntry = catPerf.get(catName) ?? {
        categoryName: catName,
        quantitySold: 0,
        salesValue: 0,
      };
      catEntry.quantitySold += line.quantity;
      catEntry.salesValue = Number((catEntry.salesValue + lineVal).toFixed(2));
      catPerf.set(catName, catEntry);
    }
  }

  return {
    dailySales,
    monthlySales,
    channelComparison,
    paymentReport,
    topFoods: Array.from(itemPerf.values()).sort((a, b) => b.salesValue - a.salesValue),
    categoryPerformance: Array.from(catPerf.values()).sort((a, b) => b.salesValue - a.salesValue),
  };
}

export function buildPurchaseInventoryReports(
  inventory: InventoryItem[],
  movements: StockMovement[],
  purchaseOrders: PurchaseOrder[],
  grns: GoodsReceivedNote[],
  returns: PurchaseReturn[],
  suppliers: Supplier[],
  transfers: KitchenStockTransfer[],
  adjustments: StockAdjustment[],
  range: ReportDateRange
) {
  const fPos = purchaseOrders.filter((p) => isWithinReportRange(p.date, range));
  const fGrns = grns.filter((g) => isWithinReportRange(g.receivedAt, range));
  const fReturns = returns.filter((r) => isWithinReportRange(r.date, range));
  const fTransfers = transfers.filter((t) => isWithinReportRange(t.timestamp, range));
  const fAdjustments = adjustments.filter((a) => isWithinReportRange(a.timestamp, range));
  const fMovements = movements.filter((m) => isWithinReportRange(m.timestamp, range));

  const totalOrderedValue = Number(
    fPos
      .filter((p) => p.status !== 'cancelled' && p.status !== 'draft')
      .reduce((s, p) => s + p.totalAmount, 0)
      .toFixed(2)
  );
  const totalReceivedPurchaseValue = Number(
    fGrns
      .reduce(
        (sum, grn) =>
          sum + grn.items.reduce((ls, line) => ls + line.acceptedQty * line.unitCost, 0),
        0
      )
      .toFixed(2)
  );
  const totalReturned = Number(
    fReturns
      .filter((r) => r.status === 'returned' || r.status === 'credited')
      .reduce((s, r) => s + r.creditAmount, 0)
      .toFixed(2)
  );

  const supplierSummary = suppliers.map((sup) => {
    const supPos = fPos.filter((p) => p.supplierId === sup.id && p.status !== 'cancelled');
    return {
      supplierId: sup.id,
      supplierName: sup.name,
      orderCount: supPos.length,
      totalPurchased: Number(supPos.reduce((s, p) => s + p.totalAmount, 0).toFixed(2)),
    };
  });

  const lowStockItems = inventory.filter((i) => getInventoryStatus(i) === 'low-stock');
  const outOfStockItems = inventory.filter((i) => getInventoryStatus(i) === 'out-of-stock');
  const totalStockValuation = Number(
    inventory
      .filter((i) => i.isActive !== false)
      .reduce((s, i) => s + i.currentStock * i.unitCost, 0)
      .toFixed(2)
  );
  const wastageMovements = fMovements.filter(
    (m) => m.movementType === 'Wastage' || m.movementType === 'Spoilage'
  );

  return {
    totalPurchased: totalReceivedPurchaseValue,
    totalOrderedValue,
    totalReceivedPurchaseValue,
    totalReturned,
    purchaseOrders: fPos,
    grns: fGrns,
    returns: fReturns,
    supplierSummary,
    currentStock: inventory,
    lowStockItems,
    outOfStockItems,
    totalStockValuation,
    transfers: fTransfers,
    adjustments: fAdjustments,
    wastageMovements,
  };
}

export function buildExpensePayrollReports(
  expenses: Expense[],
  payrollRecords: PayrollRecord[],
  range: ReportDateRange
) {
  const fExpenses = expenses.filter((e) => isWithinReportRange(e.date, range));
  const paidExpenses = fExpenses.filter(isPaidExpense);
  const pendingExpenses = fExpenses.filter(
    (e) => e.status === 'draft' || e.status === 'pending' || e.status === 'approved'
  );
  const excludedExpenses = fExpenses.filter(isExcludedExpense);

  const byCategoryMap = new Map<string, number>();
  for (const e of paidExpenses) {
    byCategoryMap.set(e.category, Number(((byCategoryMap.get(e.category) ?? 0) + e.amount).toFixed(2)));
  }

  const paidExpenseTotal = Number(paidExpenses.reduce((s, e) => s + e.amount, 0).toFixed(2));
  const pendingExpenseTotal = Number(pendingExpenses.reduce((s, e) => s + e.amount, 0).toFixed(2));
  const excludedExpenseTotal = Number(excludedExpenses.reduce((s, e) => s + e.amount, 0).toFixed(2));

  const activePayroll = payrollRecords.filter((p) => p.status !== 'cancelled');
  const totalPayrollGenerated = Number(
    activePayroll
      .filter((p) => isWithinReportRange(p.createdAt, range))
      .reduce((s, p) => s + p.netPayable, 0)
      .toFixed(2)
  );
  const totalPayrollPaid = Number(
    activePayroll
      .reduce(
        (sum, rec) =>
          sum +
          rec.payments
            .filter(
              (p) =>
                isWithinReportRange(p.paidAt, range) &&
                (p.method !== 'UPI (Demo)' || p.upiVerificationStatus === 'verified')
            )
            .reduce((s, p) => s + p.amount, 0),
        0
      )
      .toFixed(2)
  );
  const totalPayrollPending = Number(
    activePayroll
      .filter((p) => isWithinReportRange(p.createdAt, range))
      .reduce((s, p) => s + p.remainingAmount, 0)
      .toFixed(2)
  );

  return {
    paidExpenseTotal,
    pendingExpenseTotal,
    excludedExpenseTotal,
    categoryExpenses: Array.from(byCategoryMap.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount),
    paidExpenses,
    pendingExpenses,
    excludedExpenses,
    totalPayrollGenerated,
    totalPayrollPaid,
    totalPayrollPending,
    payrollRecords: activePayroll,
  };
}

export interface GstSummaryReport {
  invoiceCount: number;
  taxableSales: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  totalGst: number;
  grandTotal: number;
  invoices: Invoice[];
}

/**
 * Informational GST Management Summary using immutable Invoice snapshots.
 * Never recalculates historical invoice tax amounts from current settings.
 */
export function buildGstReport(invoices: Invoice[], range: ReportDateRange): GstSummaryReport {
  const valid = invoices.filter(
    (inv) =>
      !inv.isCancelled &&
      inv.status !== 'void' &&
      isWithinReportRange(inv.date, range)
  );

  const taxableSales = Number(valid.reduce((s, i) => s + i.subtotal, 0).toFixed(2));
  const cgstTotal = Number(valid.reduce((s, i) => s + i.cgst, 0).toFixed(2));
  const sgstTotal = Number(valid.reduce((s, i) => s + i.sgst, 0).toFixed(2));
  const igstTotal = 0; // Intra-state dining/pickup demo records use CGST + SGST
  const totalGst = Number((cgstTotal + sgstTotal + igstTotal).toFixed(2));
  const grandTotal = Number(valid.reduce((s, i) => s + i.totalAmount, 0).toFixed(2));

  return {
    invoiceCount: valid.length,
    taxableSales,
    cgstTotal,
    sgstTotal,
    igstTotal,
    totalGst,
    grandTotal,
    invoices: valid,
  };
}
