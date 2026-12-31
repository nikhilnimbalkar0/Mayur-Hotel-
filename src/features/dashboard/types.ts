import type { InventoryItem, Order, OrderChannel, OrderStatus, PaymentStatus } from '@/types';

export type DateFilterPreset = 'today' | 'yesterday' | '7d' | '30d' | 'month' | 'custom';

export interface DashboardDateRange {
  preset: DateFilterPreset;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
}

export type ActivityType =
  | 'online-order-received'
  | 'online-order-approved'
  | 'upi-verified'
  | 'kitchen-started'
  | 'food-updated'
  | 'stock-adjusted'
  | 'purchase-recorded'
  | 'expense-recorded';

export interface DemoActivityItem {
  id: string;
  type: ActivityType;
  title: string;
  description: string;
  timestamp: string;
  isDemoActivity: true;
}

export interface DashboardKpiMetrics {
  todayTotalSales: number;
  todayCompletedSales: number;
  todayTotalOrders: number;
  completedOrders: number;
  pendingOrders: number;
  onlineOrders: number;
  offlineOrders: number;
  grossOrderValue: number;
  completedSales: number;
  outstandingBalance: number;
  totalExpenses: number;
  collectedPayments: number;
  netCollection: number;
  pendingUpiCount: number;
  pendingUpiAmount: number;
  previousPeriodGrossOrderValue: number | null;
  revenueChangePercent: number | null;
}

export interface OrderOverviewMetrics {
  total: number;
  dineIn: number;
  takeaway: number;
  onlinePickup: number;
  completed: number;
  cancelled: number;
  pending: number;
  onlineCount: number;
  offlineCount: number;
}

export interface PaymentOverviewMetrics {
  cashCollected: number;
  verifiedUpiCollected: number;
  pendingUpiAmount: number;
  pendingUpiCount: number;
  rejectedUpiAmount: number;
  rejectedUpiCount: number;
  otherMethodsCollected: number;
  totalCollected: number;
  unpaidOrdersBalance: number;
  totalTransactions: number;
}

export interface KitchenOverviewMetrics {
  newKot: number;
  confirmed: number;
  preparing: number;
  ready: number;
  completed: number;
  delayed: number;
}

export interface InventoryAlertSummary {
  lowStockItems: InventoryItem[];
  outOfStockItems: InventoryItem[];
  recentlyUpdatedItems: InventoryItem[];
  itemsRequiringPurchase: InventoryItem[];
}

export interface PopularFoodRank {
  rank: number;
  foodItemId: string;
  name: string;
  categoryName: string;
  quantitySold: number;
  revenueGenerated: number;
}

export interface RevenueSeriesPoint {
  label: string;
  revenue: number;
  orders: number;
  onlineRevenue: number;
  offlineRevenue: number;
  expenses: number;
}

export interface PaymentDistributionPoint {
  method: string;
  amount: number;
  count: number;
}

export interface DashboardPayload {
  range: DashboardDateRange;
  kpis: DashboardKpiMetrics;
  orderOverview: OrderOverviewMetrics;
  paymentOverview: PaymentOverviewMetrics;
  kitchenOverview: KitchenOverviewMetrics;
  inventoryAlerts: InventoryAlertSummary;
  popularFoods: PopularFoodRank[];
  revenueSeries: RevenueSeriesPoint[];
  paymentDistribution: PaymentDistributionPoint[];
  filteredOrders: Order[];
  activities: DemoActivityItem[];
}

export interface RecentOrderFilters {
  search: string;
  channelGroup: 'all' | 'online' | 'offline';
  orderStatus: 'all' | OrderStatus;
  paymentStatus: 'all' | PaymentStatus;
}

export function isOnlineChannel(channel: OrderChannel): boolean {
  return channel === 'online-pickup';
}
