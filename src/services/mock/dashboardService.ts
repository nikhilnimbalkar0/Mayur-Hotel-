import { DEMO_ACTIVITIES } from '@/data/demoData';
import {
  buildPaymentDistribution,
  buildRevenueSeries,
  calculateInventoryAlerts,
  calculateKitchenOverview,
  calculateKpis,
  calculateOrderOverview,
  calculatePaymentOverview,
  calculatePopularFoods,
  isWithinDateRange,
} from '@/features/dashboard/calculations';
import type { DashboardDateRange, DashboardPayload } from '@/features/dashboard/types';
import type { IDashboardService } from '@/services/interfaces';
import { mockFoodService } from './foodService';
import { mockOrderService } from './orderService';
import { mockInventoryService } from './inventoryService';
import {
  mockPaymentService,
  mockStaffAndExpenseService,
} from './otherServices';

export const mockDashboardService: IDashboardService = {
  async getDashboardData(range: DashboardDateRange): Promise<DashboardPayload> {
    const [allOrders, allTransactions, allExpenses, inventory, foodItems] = await Promise.all([
      mockOrderService.getOrders(),
      mockPaymentService.getTransactions(),
      mockStaffAndExpenseService.getExpenses(),
      mockInventoryService.getInventory(),
      mockFoodService.getFoodItems(),
    ]);

    const filteredOrders = allOrders.filter((o) => isWithinDateRange(o.createdAt, range));
    const filteredTransactions = allTransactions.filter((t) =>
      isWithinDateRange(t.timestamp, range)
    );
    const filteredExpenses = allExpenses.filter((e) => isWithinDateRange(e.date, range));

    const kpis = calculateKpis(
      allOrders,
      filteredOrders,
      filteredTransactions,
      filteredExpenses,
      range
    );
    const orderOverview = calculateOrderOverview(filteredOrders);
    const paymentOverview = calculatePaymentOverview(filteredTransactions, filteredOrders);
    const kitchenOverview = calculateKitchenOverview(allOrders);
    const inventoryAlerts = calculateInventoryAlerts(inventory);
    const popularFoods = calculatePopularFoods(filteredOrders, foodItems);
    const revenueSeries = buildRevenueSeries(filteredOrders, filteredExpenses);
    const paymentDistribution = buildPaymentDistribution(paymentOverview, filteredTransactions);

    return {
      range,
      kpis,
      orderOverview,
      paymentOverview,
      kitchenOverview,
      inventoryAlerts,
      popularFoods,
      revenueSeries,
      paymentDistribution,
      filteredOrders,
      activities: DEMO_ACTIVITIES,
    };
  },
};
