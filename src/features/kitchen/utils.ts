import { toLocalDateKey } from '@/features/dashboard/calculations';
import type {
  KitchenItemStatus,
  KitchenSettings,
  KitchenSummary,
  Order,
  OrderChannel,
  OrderStatus,
} from '@/types';

export type KitchenTab = 'all' | 'new' | 'preparing' | 'ready' | 'completed';
export type DelaySeverity = 'normal' | 'delayed' | 'critical';

export interface KitchenFilters {
  search: string;
  tab: KitchenTab;
  channel: 'all' | OrderChannel;
  date: string;
  sortOrder: 'oldest' | 'newest';
}

export const DEFAULT_KITCHEN_SETTINGS: KitchenSettings = {
  normalMaxMinutes: 15,
  delayedMaxMinutes: 25,
};

export function getEffectiveItemStatus(
  itemStatus: KitchenItemStatus | undefined,
  orderStatus: OrderStatus
): KitchenItemStatus {
  if (orderStatus === 'ready' || orderStatus === 'completed') return 'ready';
  return itemStatus ?? 'pending';
}

export function getItemReadyProgress(order: Order): { readyCount: number; totalCount: number } {
  const totalCount = order.items.length;
  const readyCount = order.items.filter(
    (item) => getEffectiveItemStatus(item.kitchenStatus, order.status) === 'ready'
  ).length;
  return { readyCount, totalCount };
}

export function areAllItemsReady(order: Order): boolean {
  if (order.items.length === 0) return false;
  return order.items.every(
    (item) => getEffectiveItemStatus(item.kitchenStatus, order.status) === 'ready'
  );
}

export function isValidKitchenTransition(
  current: OrderStatus,
  next: OrderStatus
): boolean {
  if (current === 'pending' || current === 'confirmed') {
    return next === 'preparing';
  }
  if (current === 'preparing') {
    return next === 'ready';
  }
  if (current === 'ready') {
    return next === 'completed';
  }
  return false;
}

export function getCompletionActionLabel(channel: OrderChannel): 'Served' | 'Collected' {
  return channel === 'dine-in' ? 'Served' : 'Collected';
}

export function getElapsedMinutes(createdAt: string, nowMs: number = Date.now()): number {
  const createdMs = new Date(createdAt).getTime();
  if (Number.isNaN(createdMs)) return 0;
  return Math.max(0, Math.floor((nowMs - createdMs) / 60000));
}

export function formatElapsedAge(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export function classifyOrderDelay(
  order: Order,
  settings: KitchenSettings = DEFAULT_KITCHEN_SETTINGS,
  nowMs: number = Date.now()
): DelaySeverity {
  if (order.status === 'ready' || order.status === 'completed' || order.status === 'cancelled') {
    return 'normal';
  }
  const elapsed = getElapsedMinutes(order.createdAt, nowMs);
  if (elapsed > settings.delayedMaxMinutes) return 'critical';
  if (elapsed >= settings.normalMaxMinutes) return 'delayed';
  return 'normal';
}

export function calculateKitchenSummary(
  orders: Order[],
  settings: KitchenSettings = DEFAULT_KITCHEN_SETTINGS,
  nowMs: number = Date.now()
): KitchenSummary {
  let newOrders = 0;
  let preparing = 0;
  let ready = 0;
  let completed = 0;
  let delayedOrders = 0;

  for (const o of orders) {
    if (o.status === 'cancelled') continue;
    if (o.channel === 'online-pickup' && !o.isReleasedToKitchen) continue;
    if (o.status === 'pending' || o.status === 'confirmed') newOrders += 1;
    else if (o.status === 'preparing') preparing += 1;
    else if (o.status === 'ready') ready += 1;
    else if (o.status === 'completed') completed += 1;

    const severity = classifyOrderDelay(o, settings, nowMs);
    if (severity === 'delayed' || severity === 'critical') {
      delayedOrders += 1;
    }
  }

  return { newOrders, preparing, ready, completed, delayedOrders };
}

export function filterAndSortKitchenOrders(
  orders: Order[],
  filters: KitchenFilters
): Order[] {
  const q = filters.search.trim().toLowerCase();

  const filtered = orders.filter((o) => {
    if (o.status === 'cancelled') return false;

    if (filters.tab === 'new' && o.status !== 'pending' && o.status !== 'confirmed') {
      return false;
    }
    if (filters.tab === 'preparing' && o.status !== 'preparing') return false;
    if (filters.tab === 'ready' && o.status !== 'ready') return false;
    if (filters.tab === 'completed' && o.status !== 'completed') return false;

    if (filters.channel !== 'all' && o.channel !== filters.channel) return false;
    if (filters.date && toLocalDateKey(o.createdAt) !== filters.date) return false;

    if (q) {
      const kotNum = (o.kotNumber ?? `KOT-${o.orderNumber.replace('MH-', '')}`).toLowerCase();
      const match =
        o.orderNumber.toLowerCase().includes(q) ||
        kotNum.includes(q) ||
        o.customerName.toLowerCase().includes(q);
      if (!match) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    const timeA = new Date(a.createdAt).getTime();
    const timeB = new Date(b.createdAt).getTime();
    return filters.sortOrder === 'oldest' ? timeA - timeB : timeB - timeA;
  });
}

const SPECIAL_INSTRUCTION_KEYWORDS = [
  'less spicy',
  'extra spicy',
  'no onion',
  'no garlic',
  'allergy',
  'allergic',
  'nut',
  'gluten',
  'jain',
  'less oil',
];

export function isHighlightedInstruction(text?: string): boolean {
  if (!text) return false;
  const lower = text.toLowerCase();
  return SPECIAL_INSTRUCTION_KEYWORDS.some((kw) => lower.includes(kw));
}
