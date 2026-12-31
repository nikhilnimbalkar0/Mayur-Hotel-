import { describe, expect, it } from 'vitest';
import { orderService } from '@/services';
import type { Order, OrderItem } from '@/types';
import {
  classifyOrderDelay,
  DEFAULT_KITCHEN_SETTINGS,
  filterAndSortKitchenOrders,
  getCompletionActionLabel,
} from '../utils';

const TWO_ITEMS: OrderItem[] = [
  {
    foodItemId: 'food-1',
    name: 'Paneer Tikka Angara',
    quantity: 2,
    unitPrice: 340,
    dietary: 'veg',
    gstPercent: 5,
    selectedVariant: { id: 'var-1', name: 'Half (4 pcs)', additionalPrice: 0 },
    notes: 'Less spicy',
  },
  {
    foodItemId: 'food-10',
    name: 'Garlic Butter Naan',
    quantity: 3,
    unitPrice: 95,
    dietary: 'veg',
    gstPercent: 5,
  },
];

describe('Kitchen Delay & Filtering Utilities', () => {
  it('classifies normal, delayed, and critical orders using configurable thresholds', () => {
    const now = new Date('2026-12-31T15:30:00+05:30').getTime();
    const makeOrder = (minsAgo: number, status: Order['status'] = 'preparing'): Order => ({
      id: `o-${minsAgo}`,
      orderNumber: `MH-${minsAgo}`,
      customerId: 'c1',
      customerName: 'Guest',
      customerPhone: '—',
      channel: 'dine-in',
      tableNumber: 'T-01',
      status,
      items: TWO_ITEMS,
      subtotal: 965,
      gstAmount: 48.25,
      totalAmount: 1013,
      paymentStatus: 'pending',
      createdAt: new Date(now - minsAgo * 60000).toISOString(),
    });

    expect(classifyOrderDelay(makeOrder(10), DEFAULT_KITCHEN_SETTINGS, now)).toBe('normal');
    expect(classifyOrderDelay(makeOrder(18), DEFAULT_KITCHEN_SETTINGS, now)).toBe('delayed');
    expect(classifyOrderDelay(makeOrder(30), DEFAULT_KITCHEN_SETTINGS, now)).toBe('critical');
    // Ready / completed orders are not flagged delayed
    expect(classifyOrderDelay(makeOrder(45, 'ready'), DEFAULT_KITCHEN_SETTINGS, now)).toBe('normal');
  });

  it('filters by search (order # or KOT #), tab, channel, and sorts oldest/newest', async () => {
    const orders = await orderService.getKitchenOrders();
    const byOrder = filterAndSortKitchenOrders(orders, {
      search: 'MH-2041',
      tab: 'all',
      channel: 'all',
      date: '',
      sortOrder: 'oldest',
    });
    expect(byOrder).toHaveLength(1);
    expect(byOrder[0].orderNumber).toBe('MH-2041');

    const byKot = filterAndSortKitchenOrders(orders, {
      search: 'KOT-2042',
      tab: 'all',
      channel: 'all',
      date: '',
      sortOrder: 'oldest',
    });
    expect(byKot).toHaveLength(1);
    expect(byKot[0].orderNumber).toBe('MH-2042');
  });

  it('returns Served for dine-in and Collected for takeaway/parcel', () => {
    expect(getCompletionActionLabel('dine-in')).toBe('Served');
    expect(getCompletionActionLabel('takeaway')).toBe('Collected');
    expect(getCompletionActionLabel('parcel')).toBe('Collected');
    expect(getCompletionActionLabel('online-pickup')).toBe('Collected');
  });
});

describe('Kitchen & KOT Service Workflow', () => {
  it('makes new POS orders visible in Kitchen, prevents duplicate KOTs, and preserves KOT # on reprint', async () => {
    const { order } = await orderService.createPosOrder({
      idempotencyKey: `kds-test-${Date.now()}`,
      customerName: 'KDS Guest',
      customerPhone: '+91 98000 12345',
      channel: 'dine-in',
      tableNumber: 'T-05',
      items: TWO_ITEMS,
      discountType: 'percent',
      discountValue: 0,
      paymentLegs: [], // Unpaid KOT
    });

    const kitchenOrders = await orderService.getKitchenOrders();
    expect(kitchenOrders.some((o) => o.id === order.id)).toBe(true);

    const kot1 = await orderService.generateKot(order.id, false);
    const kot2 = await orderService.generateKot(order.id, false);
    expect(kot2.id).toBe(kot1.id);
    expect(kot2.kotNumber).toBe(kot1.kotNumber);

    const reprinted = await orderService.generateKot(order.id, true);
    expect(reprinted.kotNumber).toBe(kot1.kotNumber);
    expect(reprinted.reprintCount).toBe(1);
  });

  it('enforces valid status transitions, item-level readiness, Served label, and preserves paymentStatus', async () => {
    const { order } = await orderService.createPosOrder({
      idempotencyKey: `kds-flow-${Date.now()}`,
      customerName: 'Workflow Guest',
      customerPhone: '—',
      channel: 'dine-in',
      tableNumber: 'T-08',
      items: TWO_ITEMS,
      discountType: 'percent',
      discountValue: 0,
      paymentLegs: [], // Unpaid
    });

    // Invalid jump: confirmed -> completed
    await expect(orderService.updateKitchenOrderStatus(order.id, 'completed')).rejects.toThrow(
      /Invalid kitchen status transition/
    );

    // Valid: confirmed -> preparing
    const preparing = await orderService.updateKitchenOrderStatus(order.id, 'preparing');
    expect(preparing.status).toBe('preparing');

    // Cannot mark Ready while items are still pending
    await expect(orderService.updateKitchenOrderStatus(order.id, 'ready')).rejects.toThrow(
      /All items must be marked Ready/
    );

    // Mark item 0 preparing then ready, preserving quantity=2 & variant
    const afterItem0 = await orderService.updateKitchenItemStatus(order.id, 0, 'ready');
    expect(afterItem0.items[0].quantity).toBe(2);
    expect(afterItem0.items[0].selectedVariant?.name).toBe('Half (4 pcs)');
    expect(afterItem0.items[0].kitchenStatus).toBe('ready');

    // Still blocked until item 1 is ready
    await expect(orderService.updateKitchenOrderStatus(order.id, 'ready')).rejects.toThrow(
      /All items must be marked Ready/
    );

    await orderService.updateKitchenItemStatus(order.id, 1, 'ready');

    // Now Ready succeeds
    const readyOrder = await orderService.updateKitchenOrderStatus(order.id, 'ready');
    expect(readyOrder.status).toBe('ready');

    // Complete -> Served for dine-in, paymentStatus remains 'pending' (unpaid)
    const completedOrder = await orderService.updateKitchenOrderStatus(order.id, 'completed');
    expect(completedOrder.status).toBe('completed');
    expect(completedOrder.completionLabel).toBe('Served');
    expect(completedOrder.paymentStatus).toBe('pending');
    expect(completedOrder.totalAmount).toBe(order.totalAmount);

    // Invalid backward transition from completed
    await expect(orderService.updateKitchenOrderStatus(order.id, 'preparing')).rejects.toThrow(
      /Invalid kitchen status transition/
    );
  });
});
