import { describe, expect, it } from 'vitest';
import { inventoryService, orderService } from '@/services';
import { convertToBaseUnit, getInventoryStatus, getSuggestedReorderQty } from '../utils';

describe('F8 Unit Conversion & Inventory Classification', () => {
  it('converts compatible units and rejects incompatible unit conversions', () => {
    expect(convertToBaseUnit(2, 'bag', 'kg', 'bag', 25)).toBe(50);
    expect(convertToBaseUnit(500, 'g', 'kg')).toBe(0.5);
    expect(convertToBaseUnit(250, 'ml', 'liters')).toBe(0.25);

    expect(() => convertToBaseUnit(5, 'kg', 'liters')).toThrow(/Incompatible unit conversion/);
    expect(() => convertToBaseUnit(-1, 'kg', 'kg')).toThrow(/cannot be negative/);
  });

  it('classifies low-stock / out-of-stock and calculates suggested reorder quantities', async () => {
    const items = await inventoryService.getInventoryItems();
    const outItem = items.find((i) => i.currentStock === 0)!;
    const lowItem = items.find((i) => i.currentStock > 0 && i.currentStock <= i.reorderLevel)!;

    expect(getInventoryStatus(outItem)).toBe('out-of-stock');
    expect(getInventoryStatus(lowItem)).toBe('low-stock');
    expect(getSuggestedReorderQty(outItem)).toBeGreaterThan(0);
  });
});

describe('F8 Inventory, Supplier, PO, GRN, Transfers, Returns & Ledger', () => {
  it('creates inventory item, rejects duplicate SKU, and blocks direct currentStock edits', async () => {
    const sku = `TST-INV-${Date.now()}`;
    const item = await inventoryService.createInventoryItem({
      name: 'Test Saffron Threads',
      sku,
      category: 'Spices & Oils',
      unit: 'kg',
      purchaseUnit: 'box',
      conversionFactor: 2,
      openingStock: 4,
      reorderLevel: 2,
      unitCost: 500,
      supplierId: 'sup-3',
    });
    expect(item.currentStock).toBe(4);

    // Duplicate SKU rejected
    await expect(
      inventoryService.createInventoryItem({
        name: 'Duplicate',
        sku,
        category: 'Spices & Oils',
        unit: 'kg',
        openingStock: 1,
        reorderLevel: 1,
        unitCost: 100,
        supplierId: 'sup-3',
      })
    ).rejects.toThrow(/already exists/);

    // Direct currentStock edit blocked
    await expect(
      inventoryService.updateInventoryItem(item.id, { currentStock: 99 } as never)
    ).rejects.toThrow(/Direct edits to currentStock are disallowed/);
  });

  it('supports supplier CRUD, deactivation, and blocks deleting suppliers linked to POs', async () => {
    await expect(inventoryService.deleteSupplier('sup-1')).rejects.toThrow(/Cannot delete a supplier/);

    const sup = await inventoryService.createSupplier({
      name: 'Test Vendor Co',
      category: 'Packaging',
      contactPerson: 'Amit',
      phone: '+91 98000 11223',
      email: 'amit@vendor.example.com',
      gstin: '27AABCT1111A1Z1',
      outstandingBalance: 0,
    });
    const deactivated = await inventoryService.deactivateSupplier(sup.id);
    expect(deactivated.isActive).toBe(false);
  });

  it('runs PO -> Partial/Full GRN -> Kitchen Inward/Outward -> Adjustment -> Return & reconciles ledger', async () => {
    const sku = `TST-FLOW-${Date.now()}`;
    const item = await inventoryService.createInventoryItem({
      name: 'Test Basmati Bag',
      sku,
      category: 'Grains & Staples',
      unit: 'kg',
      purchaseUnit: 'bag',
      conversionFactor: 10,
      openingStock: 10, // 10 kg in Store
      reorderLevel: 5,
      unitCost: 100,
      supplierId: 'sup-2',
    });

    // Draft PO does NOT increase stock
    const po = await inventoryService.createPurchaseOrder({
      supplierId: 'sup-2',
      items: [
        {
          itemId: item.id,
          itemName: item.name,
          sku: item.sku,
          orderedQty: 5, // 5 bags = 50 kg
          purchaseUnit: 'bag',
          baseUnit: 'kg',
          conversionFactor: 10,
          unitCost: 1000,
        },
      ],
      asDraft: true,
    });
    expect((await inventoryService.getInventoryItemById(item.id))?.currentStock).toBe(10);

    // Confirm PO -> still does NOT increase stock
    await inventoryService.confirmPurchaseOrder(po.id);
    expect((await inventoryService.getInventoryItemById(item.id))?.currentStock).toBe(10);

    // Partial GRN: 2 bags accepted (20 kg), 1 bag rejected (must NOT enter stock!)
    const grnIdem = `grn-idem-${Date.now()}`;
    const grn1 = await inventoryService.receivePurchaseOrder({
      poId: po.id,
      lines: [{ itemId: item.id, currentReceivedQty: 2, rejectedQty: 1 }],
      idempotencyKey: grnIdem,
    });
    expect(grn1.items[0].acceptedQty).toBe(2);
    expect((await inventoryService.getInventoryItemById(item.id))?.currentStock).toBe(30); // 10 + 20

    // Duplicate GRN with same idempotencyKey does NOT increase stock again
    await inventoryService.receivePurchaseOrder({
      poId: po.id,
      lines: [{ itemId: item.id, currentReceivedQty: 2, rejectedQty: 0 }],
      idempotencyKey: grnIdem,
    });
    expect((await inventoryService.getInventoryItemById(item.id))?.currentStock).toBe(30);

    // Cannot receive more than remaining 2 bags
    await expect(
      inventoryService.receivePurchaseOrder({
        poId: po.id,
        lines: [{ itemId: item.id, currentReceivedQty: 3, rejectedQty: 0 }],
      })
    ).rejects.toThrow(/Cannot receive more than outstanding/);

    // Receive remaining 2 bags -> PO becomes 'received', stock = 50 kg
    await inventoryService.receivePurchaseOrder({
      poId: po.id,
      lines: [{ itemId: item.id, currentReceivedQty: 2, rejectedQty: 0 }],
    });
    expect((await inventoryService.getPurchaseOrderById(po.id))?.status).toBe('received');
    expect((await inventoryService.getInventoryItemById(item.id))?.currentStock).toBe(50);

    // Kitchen Inward: move 15 kg Store -> Kitchen (total remains 50 kg!)
    await inventoryService.recordKitchenInward({
      itemId: item.id,
      quantity: 15,
      unit: 'kg',
    });
    let afterTrf = (await inventoryService.getInventoryItemById(item.id))!;
    expect(afterTrf.locationStock).toEqual({ store: 35, kitchen: 15 });
    expect(afterTrf.currentStock).toBe(50);

    // Kitchen Outward: move 5 kg Kitchen -> Store (total remains 50 kg!)
    await inventoryService.recordKitchenOutward({
      itemId: item.id,
      quantity: 5,
      unit: 'kg',
    });
    afterTrf = (await inventoryService.getInventoryItemById(item.id))!;
    expect(afterTrf.locationStock).toEqual({ store: 40, kitchen: 10 });
    expect(afterTrf.currentStock).toBe(50);

    // Negative transfer prevented
    await expect(
      inventoryService.recordKitchenOutward({
        itemId: item.id,
        quantity: 20,
        unit: 'kg',
      })
    ).rejects.toThrow(/Insufficient Kitchen stock/);

    // Stock adjustment: wastage 2 kg from Kitchen
    await inventoryService.createStockAdjustment({
      itemId: item.id,
      location: 'kitchen',
      direction: 'out',
      quantity: 2,
      reason: 'Wastage',
    });
    expect((await inventoryService.getInventoryItemById(item.id))?.currentStock).toBe(48);

    // Cannot adjust stock below zero
    await expect(
      inventoryService.createStockAdjustment({
        itemId: item.id,
        location: 'kitchen',
        direction: 'out',
        quantity: 50,
        reason: 'Spoilage',
      })
    ).rejects.toThrow(/Cannot reduce kitchen stock below zero/);

    // Purchase Return: 2 kg approved & completed reduces stock once
    const ret = await inventoryService.createPurchaseReturn({
      poNumber: po.poNumber,
      itemId: item.id,
      quantity: 2,
      reason: 'Damaged bag',
    });
    await inventoryService.approvePurchaseReturn(ret.id);
    await inventoryService.completePurchaseReturn(ret.id);
    expect((await inventoryService.getInventoryItemById(item.id))?.currentStock).toBe(46);

    // Duplicate completion prevented
    await expect(inventoryService.completePurchaseReturn(ret.id)).rejects.toThrow(
      /already been completed/
    );

    // Reconcile stock ledger for item: sum(in) - sum(out) === currentStock (46)
    const history = await inventoryService.getItemStockHistory(item.id);
    const netLedger = history.reduce(
      (sum, m) => sum + (m.direction === 'in' ? m.quantityBase : -m.quantityBase),
      0
    );
    expect(netLedger).toBe(46);
  });

  it('saves optional recipe mapping without auto-deducting stock on POS orders', async () => {
    const beforeRice = (await inventoryService.getInventoryItemById('inv-1'))!.currentStock;
    const recipe = await inventoryService.saveFoodRecipe('food-13', 'Hyderabadi Chicken Dum Biryani', [
      { inventoryItemId: 'inv-1', itemName: 'Aged Basmati Rice (Royal)', unit: 'kg', quantityPerServing: 0.25 },
    ]);
    expect(recipe.autoDeductEnabled).toBe(false);

    await orderService.createPosOrder({
      idempotencyKey: `pos-recipe-check-${Date.now()}`,
      customerName: 'Recipe Test',
      customerPhone: '—',
      channel: 'takeaway',
      items: [
        { foodItemId: 'food-13', name: 'Hyderabadi Chicken Dum Biryani', quantity: 2, unitPrice: 440, dietary: 'non-veg', gstPercent: 5 },
      ],
      discountType: 'percent',
      discountValue: 0,
      paymentLegs: [{ method: 'Cash', amount: 924 }],
    });

    const afterRice = (await inventoryService.getInventoryItemById('inv-1'))!.currentStock;
    expect(afterRice).toBe(beforeRice);
  });
});
