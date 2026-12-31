import {
  DEMO_INVENTORY,
  DEMO_PURCHASES,
  DEMO_PURCHASE_RETURNS,
  DEMO_SUPPLIERS,
} from '@/data/demoData';
import { getLocalDateKey } from '@/features/dashboard/calculations';
import {
  calculateInventorySummary,
  convertToBaseUnit,
  getInventoryStatus,
} from '@/features/inventory/utils';
import type {
  CreateInventoryItemInput,
  CreatePurchaseOrderInput,
  CreatePurchaseReturnInput,
  CreateStockAdjustmentInput,
  IInventoryService,
  KitchenTransferInput,
  ReceivePurchaseInput,
} from '@/services/interfaces';
import type {
  FoodRecipe,
  GoodsReceivedNote,
  GrnLineItem,
  InventoryItem,
  KitchenStockTransfer,
  PurchaseOrder,
  PurchaseOrderLine,
  PurchaseReturn,
  RecipeIngredient,
  StockAdjustment,
  StockMovement,
  StockMovementType,
  Supplier,
} from '@/types';

const delay = (ms = 80) => new Promise((resolve) => setTimeout(resolve, ms));

let suppliersStore: Supplier[] = DEMO_SUPPLIERS.map((s) => ({ ...s, isActive: s.isActive ?? true }));

let inventoryStore: InventoryItem[] = DEMO_INVENTORY.map((item) => ({
  ...item,
  isActive: item.isActive ?? true,
  purchaseUnit: item.purchaseUnit ?? item.unit,
  conversionFactor: item.conversionFactor ?? 1,
  reorderQuantity: item.reorderQuantity ?? Math.max(10, item.reorderLevel * 2),
  locationStock: item.locationStock ?? { store: item.currentStock, kitchen: 0 },
}));

let movementsStore: StockMovement[] = inventoryStore
  .filter((i) => i.currentStock > 0)
  .map((i) => ({
    id: `mov-open-${i.id}`,
    itemId: i.id,
    itemName: i.name,
    location: 'store' as const,
    movementType: 'Opening Stock' as const,
    quantityBase: i.currentStock,
    direction: 'in' as const,
    referenceDoc: 'OPENING-DEMO',
    unitCost: i.unitCost,
    previousStock: 0,
    newStock: i.currentStock,
    timestamp: i.lastUpdated,
    notes: 'Demo opening balance',
    createdBy: 'System',
  }));

let purchaseOrdersStore: PurchaseOrder[] = DEMO_PURCHASES.map((po) => {
  if (po.id === 'po-1') {
    return {
      ...po,
      items: [
        {
          itemId: 'inv-2',
          itemName: 'Fresh Malai Paneer',
          sku: 'DRY-004',
          orderedQty: 25,
          receivedQty: 0,
          rejectedQty: 0,
          purchaseUnit: 'kg',
          baseUnit: 'kg',
          conversionFactor: 1,
          unitCost: 360,
        },
        {
          itemId: 'inv-3',
          itemName: 'Cultured White Butter',
          sku: 'DRY-007',
          orderedQty: 10,
          receivedQty: 0,
          rejectedQty: 0,
          purchaseUnit: 'kg',
          baseUnit: 'kg',
          conversionFactor: 1,
          unitCost: 520,
        },
      ],
    };
  }
  return { ...po, items: po.items ?? [] };
});

let grnStore: GoodsReceivedNote[] = [];
let returnsStore: PurchaseReturn[] = [...DEMO_PURCHASE_RETURNS];
let transfersStore: KitchenStockTransfer[] = [];
let adjustmentsStore: StockAdjustment[] = [];
let recipesStore: FoodRecipe[] = [
  {
    foodItemId: 'food-13',
    foodItemName: 'Hyderabadi Chicken Dum Biryani',
    ingredients: [
      { inventoryItemId: 'inv-1', itemName: 'Aged Basmati Rice (Royal)', unit: 'kg', quantityPerServing: 0.25 },
      { inventoryItemId: 'inv-5', itemName: 'Refined Groundnut Oil', unit: 'liters', quantityPerServing: 0.03 },
    ],
    autoDeductEnabled: false,
    updatedAt: '2026-12-30T10:00:00+05:30',
  },
];

let poSeq = 90;
let grnSeq = 100;
let trfSeq = 200;
let retSeq = 16;

function appendMovement(input: Omit<StockMovement, 'id'>): StockMovement {
  if (input.idempotencyKey) {
    const existing = movementsStore.find((m) => m.idempotencyKey === input.idempotencyKey);
    if (existing) return existing;
  }
  const mov: StockMovement = {
    ...input,
    id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  };
  movementsStore = [mov, ...movementsStore];
  return mov;
}

export const mockInventoryService: IInventoryService = {
  async getInventory() {
    await delay();
    return [...inventoryStore];
  },

  async getInventoryItems() {
    return this.getInventory();
  },

  async getInventoryItemById(id: string) {
    await delay(50);
    return inventoryStore.find((i) => i.id === id);
  },

  async createInventoryItem(input: CreateInventoryItemInput) {
    await delay(80);
    if (!input.name.trim()) throw new Error('Item name is required.');
    const skuNorm = input.sku.trim().toLowerCase();
    if (!skuNorm) throw new Error('SKU is required.');
    if (inventoryStore.some((i) => i.sku.trim().toLowerCase() === skuNorm)) {
      throw new Error(`SKU "${input.sku.trim()}" already exists.`);
    }
    if (input.openingStock < 0 || input.reorderLevel < 0) {
      throw new Error('Stock quantities and minimum stock cannot be negative.');
    }
    const conv = input.conversionFactor ?? 1;
    if (conv <= 0) throw new Error('Conversion factor must be positive.');

    const sup = suppliersStore.find((s) => s.id === input.supplierId);
    const nowIso = new Date().toISOString();
    const newItem: InventoryItem = {
      id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: input.name.trim(),
      sku: input.sku.trim().toUpperCase(),
      description: input.description?.trim() || undefined,
      category: input.category.trim() || 'Other',
      currentStock: Number(input.openingStock.toFixed(4)),
      unit: input.unit.trim(),
      purchaseUnit: input.purchaseUnit?.trim() || input.unit.trim(),
      conversionFactor: conv,
      reorderLevel: input.reorderLevel,
      reorderQuantity: input.reorderQuantity ?? Math.max(10, input.reorderLevel * 2),
      unitCost: input.unitCost,
      supplierId: input.supplierId,
      supplierName: sup?.name ?? 'Unknown Supplier',
      isActive: input.isActive ?? true,
      locationStock: { store: Number(input.openingStock.toFixed(4)), kitchen: 0 },
      lastUpdated: nowIso,
    };

    inventoryStore = [newItem, ...inventoryStore];

    if (newItem.currentStock > 0) {
      appendMovement({
        itemId: newItem.id,
        itemName: newItem.name,
        location: 'store',
        movementType: 'Opening Stock',
        quantityBase: newItem.currentStock,
        direction: 'in',
        referenceDoc: `OPEN-${newItem.sku}`,
        unitCost: newItem.unitCost,
        previousStock: 0,
        newStock: newItem.currentStock,
        timestamp: nowIso,
        notes: 'Opening stock on item creation',
        createdBy: 'Manager',
      });
    }

    return newItem;
  },

  async updateInventoryItem(id, patch) {
    await delay(70);
    const idx = inventoryStore.findIndex((i) => i.id === id);
    if (idx === -1) throw new Error('Inventory item not found.');
    const current = inventoryStore[idx];

    if (
      'currentStock' in (patch as Record<string, unknown>) ||
      'locationStock' in (patch as Record<string, unknown>)
    ) {
      throw new Error('Direct edits to currentStock are disallowed. Use GRN or Stock Adjustment.');
    }

    if (patch.sku !== undefined) {
      const skuNorm = patch.sku.trim().toLowerCase();
      if (!skuNorm) throw new Error('SKU is required.');
      if (inventoryStore.some((i) => i.id !== id && i.sku.trim().toLowerCase() === skuNorm)) {
        throw new Error(`SKU "${patch.sku.trim()}" already exists.`);
      }
    }
    if (patch.reorderLevel !== undefined && patch.reorderLevel < 0) {
      throw new Error('Minimum stock level cannot be negative.');
    }
    if (patch.conversionFactor !== undefined && patch.conversionFactor <= 0) {
      throw new Error('Conversion factor must be positive.');
    }

    const sup = patch.supplierId
      ? suppliersStore.find((s) => s.id === patch.supplierId)
      : undefined;

    const updated: InventoryItem = {
      ...current,
      ...patch,
      name: patch.name !== undefined ? patch.name.trim() : current.name,
      sku: patch.sku !== undefined ? patch.sku.trim().toUpperCase() : current.sku,
      supplierName: sup ? sup.name : current.supplierName,
      lastUpdated: new Date().toISOString(),
    };

    inventoryStore = [
      ...inventoryStore.slice(0, idx),
      updated,
      ...inventoryStore.slice(idx + 1),
    ];
    return updated;
  },

  async deactivateInventoryItem(id: string) {
    return this.updateInventoryItem(id, { isActive: false });
  },

  async getInventorySummary(todayDateKey = getLocalDateKey()) {
    await delay(50);
    return calculateInventorySummary(
      inventoryStore,
      movementsStore,
      purchaseOrdersStore,
      returnsStore,
      todayDateKey
    );
  },

  async getInventoryCategories() {
    await delay(40);
    const defaults = [
      'Grains & Staples',
      'Dairy & Paneer',
      'Spices & Oils',
      'Fresh Produce',
      'Packaging',
      'Beverages',
      'Other',
    ];
    const fromItems = inventoryStore.map((i) => i.category);
    return Array.from(new Set([...defaults, ...fromItems]));
  },

  async getStockMovements() {
    await delay(60);
    return [...movementsStore];
  },

  async getItemStockHistory(itemId: string) {
    await delay(50);
    return movementsStore.filter((m) => m.itemId === itemId);
  },

  // Suppliers
  async getSuppliers() {
    await delay();
    return [...suppliersStore];
  },

  async createSupplier(input) {
    await delay(70);
    if (!input.name.trim()) throw new Error('Supplier name is required.');
    if (input.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
      throw new Error('Invalid supplier email format.');
    }
    const newSup: Supplier = {
      ...input,
      id: `sup-${Date.now()}`,
      name: input.name.trim(),
      isActive: input.isActive ?? true,
    };
    suppliersStore = [newSup, ...suppliersStore];
    return newSup;
  },

  async updateSupplier(id, patch) {
    await delay(70);
    const idx = suppliersStore.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error('Supplier not found.');
    if (patch.name !== undefined && !patch.name.trim()) {
      throw new Error('Supplier name is required.');
    }
    if (patch.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patch.email.trim())) {
      throw new Error('Invalid supplier email format.');
    }
    const updated: Supplier = { ...suppliersStore[idx], ...patch };
    suppliersStore = [
      ...suppliersStore.slice(0, idx),
      updated,
      ...suppliersStore.slice(idx + 1),
    ];
    return updated;
  },

  async deactivateSupplier(id: string) {
    return this.updateSupplier(id, { isActive: false });
  },

  async deleteSupplier(id: string) {
    await delay(60);
    const linked = purchaseOrdersStore.some((po) => po.supplierId === id);
    if (linked) {
      throw new Error('Cannot delete a supplier linked to historical purchase orders. Deactivate instead.');
    }
    suppliersStore = suppliersStore.filter((s) => s.id !== id);
  },

  // Purchases & GRN
  async getPurchases() {
    await delay();
    return [...purchaseOrdersStore];
  },

  async getPurchaseOrders() {
    return this.getPurchases();
  },

  async getPurchaseOrderById(id: string) {
    await delay(50);
    return purchaseOrdersStore.find((po) => po.id === id || po.poNumber === id);
  },

  async createPurchaseOrder(input: CreatePurchaseOrderInput) {
    await delay(80);
    const sup = suppliersStore.find((s) => s.id === input.supplierId);
    if (!sup) throw new Error('Supplier not found.');
    if (sup.isActive === false) {
      throw new Error(`Inactive supplier "${sup.name}" cannot be selected for a new purchase order.`);
    }
    if (input.items.length === 0) throw new Error('Add at least one item to the purchase order.');

    for (const line of input.items) {
      const inv = inventoryStore.find((i) => i.id === line.itemId);
      if (!inv) throw new Error(`Inventory item ${line.itemName} not found.`);
      if (inv.isActive === false) {
        throw new Error(`Inactive item "${inv.name}" cannot be added to a new purchase order.`);
      }
      if (line.orderedQty <= 0) throw new Error('Ordered quantity must be greater than zero.');
    }

    poSeq += 1;
    const poNumber = `PO-2026-${String(poSeq).padStart(3, '0')}`;
    const lines: PurchaseOrderLine[] = input.items.map((l) => ({
      ...l,
      receivedQty: 0,
      rejectedQty: 0,
    }));

    const itemsGross = lines.reduce((s, l) => s + l.orderedQty * l.unitCost, 0);
    const totalAmount = Number(
      Math.max(
        0,
        itemsGross - (input.discount ?? 0) + (input.gstAmount ?? 0) + (input.otherCharges ?? 0)
      ).toFixed(2)
    );

    const newPo: PurchaseOrder = {
      id: `po-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      poNumber,
      supplierId: sup.id,
      supplierName: sup.name,
      date: input.date ?? getLocalDateKey(),
      expectedDeliveryDate: input.expectedDeliveryDate,
      itemsSummary: lines.map((l) => `${l.itemName} (${l.orderedQty} ${l.purchaseUnit})`).join(', '),
      items: lines,
      discount: input.discount ?? 0,
      gstAmount: input.gstAmount ?? 0,
      otherCharges: input.otherCharges ?? 0,
      totalAmount,
      notes: input.notes?.trim() || undefined,
      status: input.asDraft ? 'draft' : 'ordered',
    };

    purchaseOrdersStore = [newPo, ...purchaseOrdersStore];
    return newPo;
  },

  async updatePurchaseOrder(id, patch) {
    await delay(70);
    const idx = purchaseOrdersStore.findIndex((po) => po.id === id);
    if (idx === -1) throw new Error('Purchase order not found.');
    const current = purchaseOrdersStore[idx];
    if (current.status !== 'draft') {
      throw new Error('Only draft purchase orders can be edited.');
    }
    const lines: PurchaseOrderLine[] = patch.items
      ? patch.items.map((l) => ({ ...l, receivedQty: 0, rejectedQty: 0 }))
      : current.items ?? [];
    const itemsGross = lines.reduce((s, l) => s + l.orderedQty * l.unitCost, 0);
    const totalAmount = Number(
      Math.max(
        0,
        itemsGross -
          (patch.discount ?? current.discount ?? 0) +
          (patch.gstAmount ?? current.gstAmount ?? 0) +
          (patch.otherCharges ?? current.otherCharges ?? 0)
      ).toFixed(2)
    );

    const updated: PurchaseOrder = {
      ...current,
      expectedDeliveryDate: patch.expectedDeliveryDate ?? current.expectedDeliveryDate,
      notes: patch.notes ?? current.notes,
      items: lines,
      itemsSummary:
        lines.length > 0
          ? lines.map((l) => `${l.itemName} (${l.orderedQty} ${l.purchaseUnit})`).join(', ')
          : current.itemsSummary,
      totalAmount,
    };

    purchaseOrdersStore = [
      ...purchaseOrdersStore.slice(0, idx),
      updated,
      ...purchaseOrdersStore.slice(idx + 1),
    ];
    return updated;
  },

  async confirmPurchaseOrder(id: string) {
    await delay(60);
    const idx = purchaseOrdersStore.findIndex((po) => po.id === id);
    if (idx === -1) throw new Error('Purchase order not found.');
    const current = purchaseOrdersStore[idx];
    if (current.status !== 'draft') {
      throw new Error('Only draft purchase orders can be confirmed.');
    }
    const updated: PurchaseOrder = { ...current, status: 'ordered' };
    purchaseOrdersStore = [
      ...purchaseOrdersStore.slice(0, idx),
      updated,
      ...purchaseOrdersStore.slice(idx + 1),
    ];
    return updated;
  },

  async cancelPurchaseOrder(id: string) {
    await delay(60);
    const idx = purchaseOrdersStore.findIndex((po) => po.id === id);
    if (idx === -1) throw new Error('Purchase order not found.');
    const current = purchaseOrdersStore[idx];
    if (current.status === 'received' || current.status === 'partially-received') {
      throw new Error('Cannot cancel a purchase order that has already received goods.');
    }
    const updated: PurchaseOrder = { ...current, status: 'cancelled' };
    purchaseOrdersStore = [
      ...purchaseOrdersStore.slice(0, idx),
      updated,
      ...purchaseOrdersStore.slice(idx + 1),
    ];
    return updated;
  },

  async receivePurchaseOrder(input: ReceivePurchaseInput) {
    await delay(90);
    if (input.idempotencyKey) {
      const dupGrn = grnStore.find((g) => g.id === input.idempotencyKey);
      if (dupGrn) return dupGrn;
    }

    const poIdx = purchaseOrdersStore.findIndex((po) => po.id === input.poId);
    if (poIdx === -1) throw new Error('Purchase order not found.');
    const po = purchaseOrdersStore[poIdx];
    if (po.status !== 'ordered' && po.status !== 'partially-received') {
      throw new Error(`Cannot receive goods for PO in "${po.status}" status.`);
    }

    const poLines = [...(po.items ?? [])];
    if (poLines.length === 0) throw new Error('Purchase order has no line items.');

    grnSeq += 1;
    const grnNumber = `GRN-2026-${String(grnSeq).padStart(3, '0')}`;
    const nowIso = new Date().toISOString();
    const grnLines: GrnLineItem[] = [];

    for (const reqLine of input.lines) {
      const lineIdx = poLines.findIndex((l) => l.itemId === reqLine.itemId);
      if (lineIdx === -1) throw new Error('Item not found on purchase order.');
      const poLine = poLines[lineIdx];

      const totalProcessedBefore = poLine.receivedQty + poLine.rejectedQty;
      const outstanding = poLine.orderedQty - totalProcessedBefore;
      const acceptedQty = reqLine.currentReceivedQty;
      const rejectedQty = reqLine.rejectedQty;

      if (acceptedQty < 0 || rejectedQty < 0) {
        throw new Error('Received and rejected quantities cannot be negative.');
      }
      if (acceptedQty + rejectedQty === 0) continue;
      if (acceptedQty + rejectedQty > outstanding) {
        throw new Error(
          `Cannot receive more than outstanding quantity (${outstanding} ${poLine.purchaseUnit}) for ${poLine.itemName}.`
        );
      }

      // Only acceptedQty increases available stock!
      if (acceptedQty > 0) {
        const invIdx = inventoryStore.findIndex((i) => i.id === poLine.itemId);
        if (invIdx === -1) throw new Error(`Inventory item ${poLine.itemName} not found.`);
        const inv = inventoryStore[invIdx];

        const baseQty = convertToBaseUnit(
          acceptedQty,
          poLine.purchaseUnit,
          inv.unit,
          inv.purchaseUnit,
          poLine.conversionFactor
        );

        const prevTotal = inv.currentStock;
        const newTotal = Number((prevTotal + baseQty).toFixed(4));
        const storePrev = inv.locationStock?.store ?? prevTotal;
        const kitchenPrev = inv.locationStock?.kitchen ?? 0;

        inventoryStore[invIdx] = {
          ...inv,
          currentStock: newTotal,
          locationStock: {
            store: Number((storePrev + baseQty).toFixed(4)),
            kitchen: kitchenPrev,
          },
          lastUpdated: nowIso,
        };

        appendMovement({
          itemId: inv.id,
          itemName: inv.name,
          location: 'store',
          movementType: 'Purchase Inward',
          quantityBase: baseQty,
          direction: 'in',
          referenceDoc: grnNumber,
          unitCost: poLine.unitCost,
          previousStock: prevTotal,
          newStock: newTotal,
          timestamp: nowIso,
          notes: `PO ${po.poNumber} • Accepted ${acceptedQty} ${poLine.purchaseUnit} (Rejected: ${rejectedQty})`,
          createdBy: 'Manager',
        });
      }

      poLines[lineIdx] = {
        ...poLine,
        receivedQty: poLine.receivedQty + acceptedQty,
        rejectedQty: poLine.rejectedQty + rejectedQty,
      };

      grnLines.push({
        itemId: poLine.itemId,
        itemName: poLine.itemName,
        orderedQty: poLine.orderedQty,
        previouslyReceivedQty: totalProcessedBefore,
        currentReceivedQty: acceptedQty + rejectedQty,
        rejectedQty,
        acceptedQty,
        purchaseUnit: poLine.purchaseUnit,
        baseUnit: poLine.baseUnit,
        conversionFactor: poLine.conversionFactor,
        unitCost: poLine.unitCost,
      });
    }

    if (grnLines.length === 0) {
      throw new Error('Enter at least one received or rejected quantity.');
    }

    const allDone = poLines.every((l) => l.receivedQty + l.rejectedQty >= l.orderedQty);
    purchaseOrdersStore[poIdx] = {
      ...po,
      items: poLines,
      status: allDone ? 'received' : 'partially-received',
    };

    const grn: GoodsReceivedNote = {
      id: input.idempotencyKey ?? `grn-${Date.now()}`,
      grnNumber,
      poId: po.id,
      poNumber: po.poNumber,
      supplierId: po.supplierId,
      supplierName: po.supplierName,
      receivedAt: nowIso,
      items: grnLines,
      notes: input.notes?.trim() || undefined,
    };

    grnStore = [grn, ...grnStore];
    return grn;
  },

  async getGoodsReceivedNotes() {
    await delay(50);
    return [...grnStore];
  },

  async getPurchaseHistory() {
    return this.getPurchases();
  },

  // Kitchen Inward / Outward (Balanced Store <-> Kitchen transfers)
  async recordKitchenInward(input: KitchenTransferInput) {
    await delay(70);
    if (input.idempotencyKey) {
      const existing = transfersStore.find((t) => t.idempotencyKey === input.idempotencyKey);
      if (existing) return existing;
    }
    if (input.quantity <= 0) throw new Error('Transfer quantity must be greater than zero.');

    const idx = inventoryStore.findIndex((i) => i.id === input.itemId);
    if (idx === -1) throw new Error('Inventory item not found.');
    const item = inventoryStore[idx];

    const baseQty = convertToBaseUnit(
      input.quantity,
      input.unit,
      item.unit,
      item.purchaseUnit,
      item.conversionFactor
    );

    const storeStock = item.locationStock?.store ?? item.currentStock;
    const kitchenStock = item.locationStock?.kitchen ?? 0;

    if (baseQty > storeStock) {
      throw new Error(
        `Insufficient Store stock for ${item.name} (Available in Store: ${storeStock} ${item.unit}).`
      );
    }

    trfSeq += 1;
    const transferNumber = `KI-${trfSeq}`;
    const nowIso = new Date().toISOString();

    const newStore = Number((storeStock - baseQty).toFixed(4));
    const newKitchen = Number((kitchenStock + baseQty).toFixed(4));

    inventoryStore[idx] = {
      ...item,
      currentStock: Number((newStore + newKitchen).toFixed(4)), // Total hotel stock unchanged!
      locationStock: { store: newStore, kitchen: newKitchen },
      lastUpdated: nowIso,
    };

    appendMovement({
      itemId: item.id,
      itemName: item.name,
      location: 'store',
      movementType: 'Kitchen Transfer Out',
      quantityBase: baseQty,
      direction: 'out',
      referenceDoc: transferNumber,
      previousStock: storeStock,
      newStock: newStore,
      timestamp: nowIso,
      notes: input.notes ?? 'Transferred from Store to Kitchen',
      createdBy: 'Manager',
    });

    appendMovement({
      itemId: item.id,
      itemName: item.name,
      location: 'kitchen',
      movementType: 'Kitchen Transfer In',
      quantityBase: baseQty,
      direction: 'in',
      referenceDoc: transferNumber,
      previousStock: kitchenStock,
      newStock: newKitchen,
      timestamp: nowIso,
      notes: input.notes ?? 'Received in Kitchen from Store',
      createdBy: 'Manager',
    });

    const transfer: KitchenStockTransfer = {
      id: `trf-${Date.now()}`,
      transferNumber,
      direction: 'inward',
      itemId: item.id,
      itemName: item.name,
      quantity: input.quantity,
      unit: input.unit,
      baseQuantity: baseQty,
      fromLocation: 'store',
      toLocation: 'kitchen',
      reason: input.reason,
      notes: input.notes,
      timestamp: nowIso,
      idempotencyKey: input.idempotencyKey,
    };
    transfersStore = [transfer, ...transfersStore];
    return transfer;
  },

  async recordKitchenOutward(input: KitchenTransferInput) {
    await delay(70);
    if (input.idempotencyKey) {
      const existing = transfersStore.find((t) => t.idempotencyKey === input.idempotencyKey);
      if (existing) return existing;
    }
    if (input.quantity <= 0) throw new Error('Transfer quantity must be greater than zero.');

    const idx = inventoryStore.findIndex((i) => i.id === input.itemId);
    if (idx === -1) throw new Error('Inventory item not found.');
    const item = inventoryStore[idx];

    const baseQty = convertToBaseUnit(
      input.quantity,
      input.unit,
      item.unit,
      item.purchaseUnit,
      item.conversionFactor
    );

    const storeStock = item.locationStock?.store ?? item.currentStock;
    const kitchenStock = item.locationStock?.kitchen ?? 0;

    if (baseQty > kitchenStock) {
      throw new Error(
        `Insufficient Kitchen stock for ${item.name} (Available in Kitchen: ${kitchenStock} ${item.unit}).`
      );
    }

    trfSeq += 1;
    const transferNumber = `KO-${trfSeq}`;
    const nowIso = new Date().toISOString();

    const newKitchen = Number((kitchenStock - baseQty).toFixed(4));
    const newStore = Number((storeStock + baseQty).toFixed(4));

    inventoryStore[idx] = {
      ...item,
      currentStock: Number((newStore + newKitchen).toFixed(4)),
      locationStock: { store: newStore, kitchen: newKitchen },
      lastUpdated: nowIso,
    };

    appendMovement({
      itemId: item.id,
      itemName: item.name,
      location: 'kitchen',
      movementType: 'Kitchen Transfer Out',
      quantityBase: baseQty,
      direction: 'out',
      referenceDoc: transferNumber,
      previousStock: kitchenStock,
      newStock: newKitchen,
      timestamp: nowIso,
      notes: input.notes ?? 'Returned from Kitchen to Store',
      createdBy: 'Manager',
    });

    appendMovement({
      itemId: item.id,
      itemName: item.name,
      location: 'store',
      movementType: 'Kitchen Transfer In',
      quantityBase: baseQty,
      direction: 'in',
      referenceDoc: transferNumber,
      previousStock: storeStock,
      newStock: newStore,
      timestamp: nowIso,
      notes: input.notes ?? 'Returned to Store from Kitchen',
      createdBy: 'Manager',
    });

    const transfer: KitchenStockTransfer = {
      id: `trf-${Date.now()}`,
      transferNumber,
      direction: 'outward',
      itemId: item.id,
      itemName: item.name,
      quantity: input.quantity,
      unit: input.unit,
      baseQuantity: baseQty,
      fromLocation: 'kitchen',
      toLocation: 'store',
      reason: input.reason,
      notes: input.notes,
      timestamp: nowIso,
      idempotencyKey: input.idempotencyKey,
    };
    transfersStore = [transfer, ...transfersStore];
    return transfer;
  },

  async getKitchenStockTransfers() {
    await delay(50);
    return [...transfersStore];
  },

  // Purchase Returns
  async getPurchaseReturns() {
    await delay();
    return [...returnsStore];
  },

  async createPurchaseReturn(input: CreatePurchaseReturnInput) {
    await delay(70);
    if (input.quantity <= 0) throw new Error('Return quantity must be greater than zero.');
    if (!input.reason.trim()) throw new Error('Return reason is required.');

    const po = purchaseOrdersStore.find((p) => p.poNumber === input.poNumber);
    if (!po) throw new Error('Original purchase order not found.');

    const item = inventoryStore.find((i) => i.id === input.itemId);
    if (!item) throw new Error('Inventory item not found.');

    const poLine = (po.items ?? []).find((l) => l.itemId === input.itemId);
    const eligibleReceived = poLine ? poLine.receivedQty : item.currentStock;
    const alreadyReturned = returnsStore
      .filter(
        (r) =>
          r.poNumber === input.poNumber &&
          r.itemId === input.itemId &&
          r.status !== 'rejected'
      )
      .reduce((s, r) => s + (r.quantity ?? 0), 0);

    if (input.quantity > eligibleReceived - alreadyReturned) {
      throw new Error(
        `Return quantity exceeds eligible received quantity (${eligibleReceived - alreadyReturned}).`
      );
    }

    if (input.quantity > item.currentStock) {
      throw new Error(`Insufficient current stock (${item.currentStock}) to return.`);
    }

    retSeq += 1;
    const returnNumber = `PR-2026-${String(retSeq).padStart(3, '0')}`;
    const unitCost = poLine?.unitCost ?? item.unitCost;

    const created: PurchaseReturn = {
      id: `pr-${Date.now()}`,
      returnNumber,
      poNumber: po.poNumber,
      grnNumber: input.grnNumber,
      supplierId: po.supplierId,
      supplierName: po.supplierName,
      date: getLocalDateKey(),
      itemId: item.id,
      itemName: item.name,
      quantity: input.quantity,
      unitCost,
      reason: input.reason.trim(),
      notes: input.notes?.trim() || undefined,
      creditAmount: Number((input.quantity * unitCost).toFixed(2)),
      status: 'draft',
    };

    returnsStore = [created, ...returnsStore];
    return created;
  },

  async approvePurchaseReturn(id: string) {
    await delay(60);
    const idx = returnsStore.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error('Purchase return not found.');
    const current = returnsStore[idx];
    if (current.status !== 'draft' && current.status !== 'pending') {
      throw new Error('Only draft or pending purchase returns can be approved.');
    }
    const updated: PurchaseReturn = { ...current, status: 'approved' };
    returnsStore = [
      ...returnsStore.slice(0, idx),
      updated,
      ...returnsStore.slice(idx + 1),
    ];
    return updated;
  },

  async completePurchaseReturn(id: string) {
    await delay(70);
    const idx = returnsStore.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error('Purchase return not found.');
    const current = returnsStore[idx];
    if (current.status === 'returned' || current.status === 'credited') {
      throw new Error('Purchase return has already been completed.');
    }
    if (current.status !== 'approved') {
      throw new Error('Purchase return must be approved before completion.');
    }

    if (current.itemId && current.quantity && current.quantity > 0) {
      const invIdx = inventoryStore.findIndex((i) => i.id === current.itemId);
      if (invIdx === -1) throw new Error('Inventory item not found.');
      const inv = inventoryStore[invIdx];
      if (current.quantity > inv.currentStock) {
        throw new Error('Insufficient stock to complete purchase return.');
      }

      const prevStock = inv.currentStock;
      const storePrev = inv.locationStock?.store ?? prevStock;
      const kitchenPrev = inv.locationStock?.kitchen ?? 0;
      if (current.quantity > storePrev) {
        throw new Error(
          `Insufficient Store stock (${storePrev} ${inv.unit}) to complete purchase return. Transfer stock back from Kitchen first.`
        );
      }
      const newStock = Number((prevStock - current.quantity).toFixed(4));
      const newStore = Number((storePrev - current.quantity).toFixed(4));

      inventoryStore[invIdx] = {
        ...inv,
        currentStock: newStock,
        locationStock: { store: newStore, kitchen: kitchenPrev },
        lastUpdated: new Date().toISOString(),
      };

      appendMovement({
        itemId: inv.id,
        itemName: inv.name,
        location: 'store',
        movementType: 'Purchase Return',
        quantityBase: current.quantity,
        direction: 'out',
        referenceDoc: current.returnNumber,
        unitCost: current.unitCost,
        previousStock: prevStock,
        newStock,
        timestamp: new Date().toISOString(),
        notes: current.reason,
        createdBy: 'Manager',
      });
    }

    const updated: PurchaseReturn = { ...current, status: 'returned' };
    returnsStore = [
      ...returnsStore.slice(0, idx),
      updated,
      ...returnsStore.slice(idx + 1),
    ];
    return updated;
  },

  // Stock Adjustments
  async adjustStock(id: string, delta: number) {
    if (delta === 0) return inventoryStore.find((i) => i.id === id);
    await this.createStockAdjustment({
      itemId: id,
      location: 'store',
      direction: delta > 0 ? 'in' : 'out',
      quantity: Math.abs(delta),
      reason: 'Physical stock correction',
      notes: 'Quick stock adjustment',
      managerName: 'Manager',
    });
    return inventoryStore.find((i) => i.id === id);
  },

  async createStockAdjustment(input: CreateStockAdjustmentInput) {
    await delay(70);
    if (input.idempotencyKey) {
      const existingAdj = adjustmentsStore.find(
        (a) => a.idempotencyKey === input.idempotencyKey
      );
      if (existingAdj) return existingAdj;
    }
    if (input.quantity <= 0) throw new Error('Adjustment quantity must be greater than zero.');
    if (!input.reason) throw new Error('Adjustment reason is required.');
    if (input.reason === 'Other' && !input.notes?.trim()) {
      throw new Error('Mandatory note is required when reason is Other.');
    }

    const idx = inventoryStore.findIndex((i) => i.id === input.itemId);
    if (idx === -1) throw new Error('Inventory item not found.');
    const item = inventoryStore[idx];

    const storePrev = item.locationStock?.store ?? item.currentStock;
    const kitchenPrev = item.locationStock?.kitchen ?? 0;
    const locPrev = input.location === 'store' ? storePrev : kitchenPrev;

    if (input.direction === 'out' && input.quantity > locPrev) {
      throw new Error(
        `Cannot reduce ${input.location} stock below zero (Current: ${locPrev} ${item.unit}).`
      );
    }

    const locNew =
      input.direction === 'in'
        ? Number((locPrev + input.quantity).toFixed(4))
        : Number((locPrev - input.quantity).toFixed(4));
    const newStore = input.location === 'store' ? locNew : storePrev;
    const newKitchen = input.location === 'kitchen' ? locNew : kitchenPrev;
    const prevTotal = item.currentStock;
    const newTotal = Number((newStore + newKitchen).toFixed(4));
    const nowIso = new Date().toISOString();

    inventoryStore[idx] = {
      ...item,
      currentStock: newTotal,
      locationStock: { store: newStore, kitchen: newKitchen },
      lastUpdated: nowIso,
    };

    const movType: StockMovementType =
      input.reason === 'Wastage'
        ? 'Wastage'
        : input.reason === 'Spoilage'
          ? 'Spoilage'
          : input.direction === 'in'
            ? 'Stock Adjustment In'
            : 'Stock Adjustment Out';

    const adjRef = `ADJ-${Date.now().toString().slice(-6)}`;
    appendMovement({
      itemId: item.id,
      itemName: item.name,
      location: input.location,
      movementType: movType,
      quantityBase: input.quantity,
      direction: input.direction,
      referenceDoc: adjRef,
      unitCost: item.unitCost,
      previousStock: prevTotal,
      newStock: newTotal,
      timestamp: nowIso,
      notes: input.notes?.trim() || input.reason,
      createdBy: input.managerName ?? 'Manager',
    });

    const adj: StockAdjustment = {
      id: `adj-${Date.now()}`,
      itemId: item.id,
      itemName: item.name,
      location: input.location,
      direction: input.direction,
      quantity: input.quantity,
      reason: input.reason,
      notes: input.notes?.trim() || undefined,
      managerName: input.managerName ?? 'Manager',
      timestamp: nowIso,
      idempotencyKey: input.idempotencyKey,
    };
    adjustmentsStore = [adj, ...adjustmentsStore];
    return adj;
  },

  async getStockAdjustments() {
    await delay(50);
    return [...adjustmentsStore];
  },

  // Recipes (Optional preparation, autoDeductEnabled always false)
  async getFoodRecipes() {
    await delay(50);
    return [...recipesStore];
  },

  async saveFoodRecipe(
    foodItemId: string,
    foodItemName: string,
    ingredients: RecipeIngredient[]
  ) {
    await delay(60);
    const validIngredients = ingredients.filter((i) => i.quantityPerServing > 0);
    const idx = recipesStore.findIndex((r) => r.foodItemId === foodItemId);
    const recipe: FoodRecipe = {
      foodItemId,
      foodItemName,
      ingredients: validIngredients,
      autoDeductEnabled: false,
      updatedAt: new Date().toISOString(),
    };
    if (idx === -1) {
      recipesStore = [recipe, ...recipesStore];
    } else {
      recipesStore = [
        ...recipesStore.slice(0, idx),
        recipe,
        ...recipesStore.slice(idx + 1),
      ];
    }
    return recipe;
  },

  // Reports
  async getInventoryReport() {
    await delay(60);
    const totalValue = Number(
      inventoryStore.reduce((s, i) => s + i.currentStock * i.unitCost, 0).toFixed(2)
    );
    return {
      totalValue,
      lowStock: inventoryStore.filter((i) => getInventoryStatus(i) === 'low-stock'),
      outOfStock: inventoryStore.filter((i) => getInventoryStatus(i) === 'out-of-stock'),
      items: [...inventoryStore],
    };
  },

  async getPurchaseReport() {
    await delay(60);
    const totalPurchased = Number(
      purchaseOrdersStore
        .filter((po) => po.status !== 'cancelled')
        .reduce((s, po) => s + po.totalAmount, 0)
        .toFixed(2)
    );
    const totalReturned = Number(
      returnsStore
        .filter((r) => r.status === 'returned' || r.status === 'credited')
        .reduce((s, r) => s + r.creditAmount, 0)
        .toFixed(2)
    );
    return {
      totalPurchased,
      totalReturned,
      ordersCount: purchaseOrdersStore.length,
      orders: [...purchaseOrdersStore],
      returns: [...returnsStore],
    };
  },

  async getSupplierReport() {
    await delay(60);
    return suppliersStore.map((supplier) => {
      const supPos = purchaseOrdersStore.filter(
        (po) => po.supplierId === supplier.id && po.status !== 'cancelled'
      );
      return {
        supplier,
        orderCount: supPos.length,
        totalPurchased: Number(supPos.reduce((s, po) => s + po.totalAmount, 0).toFixed(2)),
      };
    });
  },
};
