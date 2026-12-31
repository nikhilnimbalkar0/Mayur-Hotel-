import { describe, expect, it } from 'vitest';
import { DEMO_EXPENSES, DEMO_ORDERS, DEMO_TRANSACTIONS } from '@/data/demoData';
import {
  calculateCompletedSales,
  calculateExpensesTotal,
  calculateGrossOrderValue,
  calculateKpis,
  calculateNetCollection,
  calculatePaymentOverview,
  isWithinDateRange,
  resolveDateRange,
} from '../calculations';

describe('Dashboard Financial Calculations', () => {
  it('excludes cancelled orders from Gross Order Value and Completed Sales', () => {
    const gross = calculateGrossOrderValue(DEMO_ORDERS);
    const completed = calculateCompletedSales(DEMO_ORDERS);
    const cancelledOrder = DEMO_ORDERS.find((o) => o.status === 'cancelled');
    expect(cancelledOrder).toBeDefined();

    // Cancelled order MH-2038 (546) must not be included
    const allSum = DEMO_ORDERS.reduce((s, o) => s + o.totalAmount, 0);
    expect(gross).toBeCloseTo(allSum - (cancelledOrder?.totalAmount ?? 0), 2);
    expect(completed).toBeLessThan(gross);
  });

  it('classifies pending/preparing/ready orders under Gross Order Value but NOT Completed Sales', () => {
    const pendingOrActive = DEMO_ORDERS.filter(
      (o) => o.status === 'pending' || o.status === 'confirmed' || o.status === 'preparing' || o.status === 'ready'
    );
    const activeSum = pendingOrActive.reduce((s, o) => s + o.totalAmount, 0);
    const gross = calculateGrossOrderValue(DEMO_ORDERS);
    const completed = calculateCompletedSales(DEMO_ORDERS);

    expect(gross - completed).toBeCloseTo(activeSum, 2);
  });

  it('counts only manager-verified UPI, cash, and card as Collected Payments and excludes pending/rejected UPI', () => {
    const overview = calculatePaymentOverview(DEMO_TRANSACTIONS, DEMO_ORDERS);

    expect(overview.cashCollected).toBe(3864);
    expect(overview.verifiedUpiCollected).toBe(2730);
    expect(overview.otherMethodsCollected).toBe(2551.5);
    expect(overview.pendingUpiCount).toBe(1);
    expect(overview.pendingUpiAmount).toBe(1165.5);
    expect(overview.rejectedUpiCount).toBe(1);
    expect(overview.rejectedUpiAmount).toBe(546);
    expect(overview.totalCollected).toBe(9145.5);
  });

  it('calculates Outstanding Balance separately from pending UPI and collected payments', () => {
    const overview = calculatePaymentOverview(DEMO_TRANSACTIONS, DEMO_ORDERS);
    // ord-101 (MH-2041, ₹1034.25) is preparing & pending payment without pending-manual-check
    expect(overview.unpaidOrdersBalance).toBe(1034.25);
  });

  it('calculates Expense Totals and Net Collection accurately', () => {
    const expensesTotal = calculateExpensesTotal(DEMO_EXPENSES);
    expect(expensesTotal).toBe(24900);
    expect(calculateNetCollection(7990.5, expensesTotal)).toBe(-16909.5);
  });
});

describe('Dashboard Date Boundaries & Empty Current Day', () => {
  const dec31 = new Date(2026, 11, 31, 12, 15, 0);

  it('resolves Today to actual current local date and returns 0 for historical demo data', () => {
    const range = resolveDateRange('today', undefined, undefined, dec31);
    expect(range).toEqual({ preset: 'today', startDate: '2026-12-31', endDate: '2026-12-31' });

    const todayOrders = DEMO_ORDERS.filter((o) => isWithinDateRange(o.createdAt, range));
    const todayTxns = DEMO_TRANSACTIONS.filter((t) => isWithinDateRange(t.timestamp, range));
    const todayExps = DEMO_EXPENSES.filter((e) => isWithinDateRange(e.date, range));

    expect(todayOrders).toHaveLength(0);
    const kpis = calculateKpis(DEMO_ORDERS, todayOrders, todayTxns, todayExps, range, dec31);
    expect(kpis.todayTotalSales).toBe(0);
    expect(kpis.todayCompletedSales).toBe(0);
    expect(kpis.todayTotalOrders).toBe(0);
    expect(kpis.grossOrderValue).toBe(0);
    expect(kpis.collectedPayments).toBe(0);
  });

  it('resolves Last 7 Days to exactly 7 calendar days inclusive', () => {
    const range = resolveDateRange('7d', undefined, undefined, dec31);
    expect(range).toEqual({ preset: '7d', startDate: '2026-12-25', endDate: '2026-12-31' });
  });

  it('resolves Last 30 Days to exactly 30 calendar days inclusive', () => {
    const range = resolveDateRange('30d', undefined, undefined, dec31);
    expect(range).toEqual({ preset: '30d', startDate: '2026-12-02', endDate: '2026-12-31' });
  });

  it('resolves This Month to the full current calendar month', () => {
    const range = resolveDateRange('month', undefined, undefined, dec31);
    expect(range).toEqual({ preset: 'month', startDate: '2026-12-01', endDate: '2026-12-31' });
  });

  it('includes both boundary dates in Custom Range', () => {
    const range = resolveDateRange('custom', '2026-12-28', '2026-12-30', dec31);
    expect(range).toEqual({ preset: 'custom', startDate: '2026-12-28', endDate: '2026-12-30' });
    expect(isWithinDateRange('2026-12-28T19:40:00+05:30', range)).toBe(true);
    expect(isWithinDateRange('2026-12-30T17:25:00+05:30', range)).toBe(true);
    expect(isWithinDateRange('2026-12-27T21:10:00+05:30', range)).toBe(false);
  });
});
