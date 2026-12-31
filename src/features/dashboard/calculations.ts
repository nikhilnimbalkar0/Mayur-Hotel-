import type {
  Expense,
  FoodItem,
  InventoryItem,
  Order,
  PaymentTransaction,
} from '@/types';
import type {
  DashboardDateRange,
  DashboardKpiMetrics,
  DateFilterPreset,
  InventoryAlertSummary,
  KitchenOverviewMetrics,
  OrderOverviewMetrics,
  PaymentDistributionPoint,
  PaymentOverviewMetrics,
  PopularFoodRank,
  RecentOrderFilters,
  RevenueSeriesPoint,
} from './types';
import { isOnlineChannel } from './types';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getLocalDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function addLocalDays(date: Date, deltaDays: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + deltaDays);
}

export function resolveDateRange(
  preset: DateFilterPreset,
  customStart?: string,
  customEnd?: string,
  now: Date = new Date()
): DashboardDateRange {
  const todayKey = getLocalDateKey(now);

  if (preset === 'today') {
    return { preset, startDate: todayKey, endDate: todayKey };
  }
  if (preset === 'yesterday') {
    const yestKey = getLocalDateKey(addLocalDays(now, -1));
    return { preset, startDate: yestKey, endDate: yestKey };
  }
  if (preset === '7d') {
    return {
      preset,
      startDate: getLocalDateKey(addLocalDays(now, -6)),
      endDate: todayKey,
    };
  }
  if (preset === '30d') {
    return {
      preset,
      startDate: getLocalDateKey(addLocalDays(now, -29)),
      endDate: todayKey,
    };
  }
  if (preset === 'month') {
    const year = now.getFullYear();
    const month = now.getMonth();
    const monthStart = `${year}-${pad2(month + 1)}-01`;
    const monthEnd = getLocalDateKey(new Date(year, month + 1, 0));
    return { preset, startDate: monthStart, endDate: monthEnd };
  }

  const defaultStart = getLocalDateKey(addLocalDays(now, -6));
  const end = customEnd || todayKey;
  const start = customStart && customStart <= end ? customStart : defaultStart <= end ? defaultStart : end;
  return { preset: 'custom', startDate: start, endDate: end };
}

export function toLocalDateKey(isoOrDate: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) {
    return isoOrDate;
  }
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoOrDate.slice(0, 10);
  }
  return getLocalDateKey(parsed);
}

export function isWithinDateRange(isoOrDate: string, range: DashboardDateRange): boolean {
  const key = toLocalDateKey(isoOrDate);
  return key >= range.startDate && key <= range.endDate;
}

/**
 * Valid non-cancelled orders (used for Gross Order Value).
 */
export function getValidSalesOrders(orders: Order[]): Order[] {
  return orders.filter((o) => o.status !== 'cancelled');
}

/**
 * Completed non-cancelled orders (used for Completed Sales).
 * Pending, confirmed, preparing, ready, and cancelled orders are excluded.
 */
export function getCompletedSalesOrders(orders: Order[]): Order[] {
  return orders.filter((o) => o.status === 'completed');
}

export function calculateGrossOrderValue(orders: Order[]): number {
  return Number(
    getValidSalesOrders(orders)
      .reduce((sum, o) => sum + o.totalAmount, 0)
      .toFixed(2)
  );
}

export function calculateCompletedSales(orders: Order[]): number {
  return Number(
    getCompletedSalesOrders(orders)
      .reduce((sum, o) => sum + o.totalAmount, 0)
      .toFixed(2)
  );
}

/**
 * Payment collection rules:
 * - Cash: counted when status === 'paid'
 * - UPI: counted ONLY when manager-verified (upiVerificationStatus === 'verified' && status === 'paid')
 * - Other methods (Card, etc.): counted ONLY when status === 'paid'
 * - Pending UPI & rejected UPI are tracked separately and never counted as collected.
 * - Unpaid orders are never counted as collected.
 */
export function calculatePaymentOverview(
  transactions: PaymentTransaction[],
  orders: Order[]
): PaymentOverviewMetrics {
  let cashCollected = 0;
  let verifiedUpiCollected = 0;
  let pendingUpiAmount = 0;
  let pendingUpiCount = 0;
  let rejectedUpiAmount = 0;
  let rejectedUpiCount = 0;
  let otherMethodsCollected = 0;

  for (const txn of transactions) {
    if (txn.method === 'Cash') {
      if (txn.status === 'paid') {
        cashCollected += txn.amount;
      }
    } else if (txn.method === 'UPI (Demo)') {
      if (txn.upiVerificationStatus === 'verified' && txn.status === 'paid') {
        verifiedUpiCollected += txn.amount;
      } else if (txn.upiVerificationStatus === 'pending-manual-check') {
        pendingUpiAmount += txn.amount;
        pendingUpiCount += 1;
      } else if (txn.upiVerificationStatus === 'rejected') {
        rejectedUpiAmount += txn.amount;
        rejectedUpiCount += 1;
      }
    } else {
      if (txn.status === 'paid') {
        otherMethodsCollected += txn.amount;
      }
    }
  }

  const totalCollected = Number(
    (cashCollected + verifiedUpiCollected + otherMethodsCollected).toFixed(2)
  );

  // Outstanding unpaid order balance (excluding cancelled orders and excluding orders awaiting manual UPI check)
  const unpaidOrdersBalance = Number(
    orders
      .filter(
        (o) =>
          o.status !== 'cancelled' &&
          (o.paymentStatus === 'pending' || o.paymentStatus === 'partially-paid') &&
          o.upiVerificationStatus !== 'pending-manual-check'
      )
      .reduce((sum, o) => sum + Math.max(0, o.totalAmount - (o.paidAmount ?? 0)), 0)
      .toFixed(2)
  );

  return {
    cashCollected: Number(cashCollected.toFixed(2)),
    verifiedUpiCollected: Number(verifiedUpiCollected.toFixed(2)),
    pendingUpiAmount: Number(pendingUpiAmount.toFixed(2)),
    pendingUpiCount,
    rejectedUpiAmount: Number(rejectedUpiAmount.toFixed(2)),
    rejectedUpiCount,
    otherMethodsCollected: Number(otherMethodsCollected.toFixed(2)),
    totalCollected,
    unpaidOrdersBalance,
    totalTransactions: transactions.length,
  };
}

export function calculateExpensesTotal(expenses: Expense[]): number {
  return Number(
    expenses
      .filter((e) => !e.status || e.status === 'paid')
      .reduce((sum, e) => sum + e.amount, 0)
      .toFixed(2)
  );
}

/**
 * Net Collection = Collected Payments - Recorded Expenses (distinct from accounting profit).
 */
export function calculateNetCollection(
  collectedPayments: number,
  recordedExpenses: number
): number {
  return Number((collectedPayments - recordedExpenses).toFixed(2));
}

export function calculateOrderOverview(orders: Order[]): OrderOverviewMetrics {
  let dineIn = 0;
  let takeaway = 0;
  let onlinePickup = 0;
  let completed = 0;
  let cancelled = 0;
  let pending = 0;

  for (const o of orders) {
    if (o.channel === 'dine-in') dineIn += 1;
    else if (o.channel === 'takeaway') takeaway += 1;
    else if (o.channel === 'online-pickup') onlinePickup += 1;

    if (o.status === 'completed') completed += 1;
    else if (o.status === 'cancelled') cancelled += 1;
    else if (o.status === 'pending' || o.status === 'confirmed' || o.status === 'preparing' || o.status === 'ready') {
      pending += 1;
    }
  }

  return {
    total: orders.length,
    dineIn,
    takeaway,
    onlinePickup,
    completed,
    cancelled,
    pending,
    onlineCount: onlinePickup,
    offlineCount: dineIn + takeaway,
  };
}

export function calculateKitchenOverview(
  orders: Order[],
  nowMs: number = Date.now()
): KitchenOverviewMetrics {
  let newKot = 0;
  let confirmed = 0;
  let preparing = 0;
  let ready = 0;
  let completed = 0;
  let delayed = 0;

  for (const o of orders) {
    if (o.channel === 'online-pickup' && !o.isReleasedToKitchen) continue;
    if (o.status === 'pending') newKot += 1;
    else if (o.status === 'confirmed') confirmed += 1;
    else if (o.status === 'preparing') preparing += 1;
    else if (o.status === 'ready') ready += 1;
    else if (o.status === 'completed') completed += 1;

    if (
      (o.status === 'pending' || o.status === 'confirmed' || o.status === 'preparing') &&
      o.estimatedReadyAt &&
      new Date(o.estimatedReadyAt).getTime() < nowMs
    ) {
      delayed += 1;
    }
  }

  return { newKot, confirmed, preparing, ready, completed, delayed };
}

export function calculateInventoryAlerts(inventory: InventoryItem[]): InventoryAlertSummary {
  const outOfStockItems = inventory.filter((i) => i.currentStock === 0);
  const lowStockItems = inventory.filter(
    (i) => i.currentStock > 0 && i.currentStock <= i.reorderLevel
  );
  const itemsRequiringPurchase = inventory.filter((i) => i.currentStock <= i.reorderLevel);
  const recentlyUpdatedItems = [...inventory]
    .sort((a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime())
    .slice(0, 4);

  return {
    lowStockItems,
    outOfStockItems,
    recentlyUpdatedItems,
    itemsRequiringPurchase,
  };
}

export function calculatePopularFoods(orders: Order[], foodItems: FoodItem[]): PopularFoodRank[] {
  const validOrders = getValidSalesOrders(orders);
  const categoryByFoodId = new Map(foodItems.map((f) => [f.id, f.categoryName]));
  const stats = new Map<
    string,
    { foodItemId: string; name: string; categoryName: string; quantitySold: number; revenueGenerated: number }
  >();

  for (const order of validOrders) {
    for (const item of order.items) {
      const existing = stats.get(item.foodItemId);
      const lineRev = item.unitPrice * item.quantity;
      if (existing) {
        existing.quantitySold += item.quantity;
        existing.revenueGenerated += lineRev;
      } else {
        stats.set(item.foodItemId, {
          foodItemId: item.foodItemId,
          name: item.name,
          categoryName: categoryByFoodId.get(item.foodItemId) ?? 'Menu Item',
          quantitySold: item.quantity,
          revenueGenerated: lineRev,
        });
      }
    }
  }

  return Array.from(stats.values())
    .sort((a, b) => b.quantitySold - a.quantitySold || b.revenueGenerated - a.revenueGenerated)
    .slice(0, 6)
    .map((entry, idx) => ({
      rank: idx + 1,
      ...entry,
      revenueGenerated: Number(entry.revenueGenerated.toFixed(2)),
    }));
}

export function buildRevenueSeries(
  orders: Order[],
  expenses: Expense[]
): RevenueSeriesPoint[] {
  const validOrders = getValidSalesOrders(orders);
  const byDate = new Map<string, RevenueSeriesPoint>();

  for (const o of validOrders) {
    const key = toLocalDateKey(o.createdAt);
    const point = byDate.get(key) ?? {
      label: key.slice(5),
      revenue: 0,
      orders: 0,
      onlineRevenue: 0,
      offlineRevenue: 0,
      expenses: 0,
    };
    point.revenue = Number((point.revenue + o.totalAmount).toFixed(2));
    point.orders += 1;
    if (isOnlineChannel(o.channel)) {
      point.onlineRevenue = Number((point.onlineRevenue + o.totalAmount).toFixed(2));
    } else {
      point.offlineRevenue = Number((point.offlineRevenue + o.totalAmount).toFixed(2));
    }
    byDate.set(key, point);
  }

  for (const exp of expenses) {
    const key = toLocalDateKey(exp.date);
    const point = byDate.get(key) ?? {
      label: key.slice(5),
      revenue: 0,
      orders: 0,
      onlineRevenue: 0,
      offlineRevenue: 0,
      expenses: 0,
    };
    point.expenses = Number((point.expenses + exp.amount).toFixed(2));
    byDate.set(key, point);
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, v]) => v);
}

export function buildPaymentDistribution(
  overview: PaymentOverviewMetrics,
  transactions: PaymentTransaction[]
): PaymentDistributionPoint[] {
  const cashCount = transactions.filter((t) => t.method === 'Cash' && t.status === 'paid').length;
  const verifiedUpiCount = transactions.filter(
    (t) => t.method === 'UPI (Demo)' && t.upiVerificationStatus === 'verified' && t.status === 'paid'
  ).length;
  const otherCount = transactions.filter(
    (t) => t.method !== 'Cash' && t.method !== 'UPI (Demo)' && t.status === 'paid'
  ).length;

  return [
    { method: 'Cash', amount: overview.cashCollected, count: cashCount },
    { method: 'Verified UPI', amount: overview.verifiedUpiCollected, count: verifiedUpiCount },
    { method: 'Card / Other', amount: overview.otherMethodsCollected, count: otherCount },
    { method: 'Pending UPI', amount: overview.pendingUpiAmount, count: overview.pendingUpiCount },
  ].filter((d) => d.amount > 0 || d.count > 0);
}

export function calculateKpis(
  allOrders: Order[],
  filteredOrders: Order[],
  filteredTransactions: PaymentTransaction[],
  filteredExpenses: Expense[],
  range: DashboardDateRange,
  now: Date = new Date()
): DashboardKpiMetrics {
  const todayKey = getLocalDateKey(now);
  const todayOrdersAll = allOrders.filter((o) => toLocalDateKey(o.createdAt) === todayKey);
  const todayTotalSales = calculateGrossOrderValue(todayOrdersAll);
  const todayCompletedSales = calculateCompletedSales(todayOrdersAll);

  const grossOrderValue = calculateGrossOrderValue(filteredOrders);
  const completedSales = calculateCompletedSales(filteredOrders);

  const paymentOverview = calculatePaymentOverview(filteredTransactions, filteredOrders);
  const totalExpenses = calculateExpensesTotal(filteredExpenses);
  const netCollection = calculateNetCollection(paymentOverview.totalCollected, totalExpenses);

  const orderOverview = calculateOrderOverview(filteredOrders);

  // Previous-period comparison when demo data supports it
  const [sy, sm, sd] = range.startDate.split('-').map(Number);
  const [ey, em, ed] = range.endDate.split('-').map(Number);
  const startLocal = new Date(sy, sm - 1, sd);
  const endLocal = new Date(ey, em - 1, ed);
  const spanDays = Math.max(1, Math.round((endLocal.getTime() - startLocal.getTime()) / 86400000) + 1);
  const prevEnd = getLocalDateKey(addLocalDays(startLocal, -1));
  const prevStart = getLocalDateKey(addLocalDays(startLocal, -spanDays));

  const prevOrders = getValidSalesOrders(
    allOrders.filter((o) => {
      const k = toLocalDateKey(o.createdAt);
      return k >= prevStart && k <= prevEnd;
    })
  );
  const previousPeriodGrossOrderValue =
    prevOrders.length > 0
      ? Number(prevOrders.reduce((sum, o) => sum + o.totalAmount, 0).toFixed(2))
      : null;

  const revenueChangePercent =
    previousPeriodGrossOrderValue && previousPeriodGrossOrderValue > 0
      ? Number(
          (((grossOrderValue - previousPeriodGrossOrderValue) / previousPeriodGrossOrderValue) * 100).toFixed(1)
        )
      : null;

  return {
    todayTotalSales,
    todayCompletedSales,
    todayTotalOrders: todayOrdersAll.length,
    completedOrders: orderOverview.completed,
    pendingOrders: orderOverview.pending,
    onlineOrders: orderOverview.onlineCount,
    offlineOrders: orderOverview.offlineCount,
    grossOrderValue,
    completedSales,
    outstandingBalance: paymentOverview.unpaidOrdersBalance,
    totalExpenses,
    collectedPayments: paymentOverview.totalCollected,
    netCollection,
    pendingUpiCount: paymentOverview.pendingUpiCount,
    pendingUpiAmount: paymentOverview.pendingUpiAmount,
    previousPeriodGrossOrderValue,
    revenueChangePercent,
  };
}

export function filterRecentOrders(orders: Order[], filters: RecentOrderFilters): Order[] {
  const q = filters.search.trim().toLowerCase();
  return orders.filter((o) => {
    if (q) {
      const matchNum = o.orderNumber.toLowerCase().includes(q);
      const matchName = o.customerName.toLowerCase().includes(q);
      if (!matchNum && !matchName) return false;
    }
    if (filters.channelGroup === 'online' && !isOnlineChannel(o.channel)) return false;
    if (filters.channelGroup === 'offline' && isOnlineChannel(o.channel)) return false;
    if (filters.orderStatus !== 'all' && o.status !== filters.orderStatus) return false;
    if (filters.paymentStatus !== 'all' && o.paymentStatus !== filters.paymentStatus) return false;
    return true;
  });
}
