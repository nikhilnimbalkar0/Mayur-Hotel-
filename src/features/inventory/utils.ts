import { toLocalDateKey } from '@/features/dashboard/calculations';
import type {
  InventoryItem,
  InventorySummary,
  PurchaseOrder,
  PurchaseReturn,
  StockMovement,
} from '@/types';

export type InventoryStockStatus = 'in-stock' | 'low-stock' | 'out-of-stock' | 'inactive';

const WEIGHT_TO_KG: Record<string, number> = {
  kg: 1,
  g: 0.001,
  gram: 0.001,
  grams: 0.001,
};

const VOLUME_TO_LITERS: Record<string, number> = {
  l: 1,
  liter: 1,
  liters: 1,
  litre: 1,
  litres: 1,
  ml: 0.001,
};

const COUNT_UNITS = new Set(['pcs', 'piece', 'pieces', 'bottle', 'bottles', 'packets', 'packet']);

export function convertToBaseUnit(
  quantity: number,
  fromUnit: string,
  baseUnit: string,
  purchaseUnit?: string,
  conversionFactor?: number
): number {
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new Error('Quantity cannot be negative.');
  }
  const from = fromUnit.trim().toLowerCase();
  const base = baseUnit.trim().toLowerCase();

  if (from === base) {
    return Number(quantity.toFixed(4));
  }

  if (purchaseUnit && from === purchaseUnit.trim().toLowerCase()) {
    if (!conversionFactor || conversionFactor <= 0) {
      throw new Error('Conversion factor must be greater than zero.');
    }
    return Number((quantity * conversionFactor).toFixed(4));
  }

  if (from in WEIGHT_TO_KG && base in WEIGHT_TO_KG) {
    const inKg = quantity * WEIGHT_TO_KG[from];
    return Number((inKg / WEIGHT_TO_KG[base]).toFixed(4));
  }

  if (from in VOLUME_TO_LITERS && base in VOLUME_TO_LITERS) {
    const inL = quantity * VOLUME_TO_LITERS[from];
    return Number((inL / VOLUME_TO_LITERS[base]).toFixed(4));
  }

  if (COUNT_UNITS.has(from) && COUNT_UNITS.has(base)) {
    return Number(quantity.toFixed(4));
  }

  throw new Error(`Incompatible unit conversion from "${fromUnit}" to "${baseUnit}".`);
}

export function getInventoryStatus(item: InventoryItem): InventoryStockStatus {
  if (item.isActive === false) return 'inactive';
  if (item.currentStock <= 0) return 'out-of-stock';
  if (item.currentStock <= item.reorderLevel) return 'low-stock';
  return 'in-stock';
}

export function getSuggestedReorderQty(item: InventoryItem): number {
  if (item.currentStock > item.reorderLevel) return 0;
  if (item.reorderQuantity && item.reorderQuantity > 0) {
    return item.reorderQuantity;
  }
  return Math.max(1, item.reorderLevel * 2 - item.currentStock);
}

export function calculateInventorySummary(
  items: InventoryItem[],
  movements: StockMovement[],
  purchaseOrders: PurchaseOrder[],
  purchaseReturns: PurchaseReturn[],
  todayDateKey: string
): InventorySummary {
  const activeItems = items.filter((i) => i.isActive !== false);
  const totalStockValue = Number(
    activeItems.reduce((sum, i) => sum + i.currentStock * i.unitCost, 0).toFixed(2)
  );
  const lowStockCount = activeItems.filter((i) => getInventoryStatus(i) === 'low-stock').length;
  const outOfStockCount = activeItems.filter((i) => getInventoryStatus(i) === 'out-of-stock').length;

  const todayMovements = movements.filter((m) => toLocalDateKey(m.timestamp) === todayDateKey);
  const todayInwardCount = todayMovements.filter((m) => m.direction === 'in').length;
  const todayOutwardCount = todayMovements.filter((m) => m.direction === 'out').length;

  const pendingPurchaseOrders = purchaseOrders.filter(
    (po) => po.status === 'draft' || po.status === 'ordered' || po.status === 'partially-received'
  ).length;
  const pendingPurchaseReturns = purchaseReturns.filter(
    (pr) => pr.status === 'draft' || pr.status === 'approved' || pr.status === 'pending'
  ).length;

  return {
    totalItems: items.length,
    totalStockValue,
    lowStockCount,
    outOfStockCount,
    todayInwardCount,
    todayOutwardCount,
    pendingPurchaseOrders,
    pendingPurchaseReturns,
  };
}

export interface InventoryFilters {
  search: string;
  category: string;
  supplierId: string;
  status: 'all' | InventoryStockStatus;
  sortBy: 'name' | 'stock-asc' | 'stock-desc' | 'value-desc';
}

export function filterAndSortInventory(
  items: InventoryItem[],
  filters: InventoryFilters
): InventoryItem[] {
  const q = filters.search.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (q) {
      const match =
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      if (!match) return false;
    }
    if (filters.category !== 'all' && item.category !== filters.category) return false;
    if (filters.supplierId !== 'all' && item.supplierId !== filters.supplierId) return false;
    if (filters.status !== 'all' && getInventoryStatus(item) !== filters.status) return false;
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (filters.sortBy === 'stock-asc') return a.currentStock - b.currentStock;
    if (filters.sortBy === 'stock-desc') return b.currentStock - a.currentStock;
    if (filters.sortBy === 'value-desc') {
      return b.currentStock * b.unitCost - a.currentStock * a.unitCost;
    }
    return a.name.localeCompare(b.name);
  });
}

export interface ItemStockReconciliation {
  itemId: string;
  ledgerStoreBalance: number;
  ledgerKitchenBalance: number;
  ledgerTotalBalance: number;
  recordedStoreBalance: number;
  recordedKitchenBalance: number;
  recordedTotalBalance: number;
  isReconciled: boolean;
  discrepancy: number;
}

export function reconcileItemStock(
  item: InventoryItem,
  movements: StockMovement[]
): ItemStockReconciliation {
  const itemMovements = movements.filter((m) => m.itemId === item.id);
  let ledgerStore = 0;
  let ledgerKitchen = 0;

  for (const m of itemMovements) {
    const signed = m.direction === 'in' ? m.quantityBase : -m.quantityBase;
    if (m.location === 'store') {
      ledgerStore += signed;
    } else if (m.location === 'kitchen') {
      ledgerKitchen += signed;
    }
  }

  const ledgerStoreBalance = Number(ledgerStore.toFixed(4));
  const ledgerKitchenBalance = Number(ledgerKitchen.toFixed(4));
  const ledgerTotalBalance = Number((ledgerStore + ledgerKitchen).toFixed(4));

  const recordedStoreBalance = Number((item.locationStock?.store ?? item.currentStock).toFixed(4));
  const recordedKitchenBalance = Number((item.locationStock?.kitchen ?? 0).toFixed(4));
  const recordedTotalBalance = Number(item.currentStock.toFixed(4));

  const discrepancy = Number(
    (
      Math.abs(ledgerStoreBalance - recordedStoreBalance) +
      Math.abs(ledgerKitchenBalance - recordedKitchenBalance) +
      Math.abs(ledgerTotalBalance - recordedTotalBalance)
    ).toFixed(4)
  );

  return {
    itemId: item.id,
    ledgerStoreBalance,
    ledgerKitchenBalance,
    ledgerTotalBalance,
    recordedStoreBalance,
    recordedKitchenBalance,
    recordedTotalBalance,
    isReconciled: discrepancy === 0,
    discrepancy,
  };
}
