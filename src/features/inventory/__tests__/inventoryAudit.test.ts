import { describe, expect, it } from 'vitest';
import {
  calculateInventorySummary,
  convertToBaseUnit,
  reconcileItemStock,
} from '@/features/inventory/utils';
import { mockInventoryService } from '@/services/mock/inventoryService';

describe('F8.1 Inventory & Purchase Integrity Audit', () => {
  it('1. prevents duplicate GRN submission when the same idempotencyKey is reused', async () => {
    const item = await mockInventoryService.createInventoryItem({
      name: 'Audit Basmati Test',
      sku: `AUD-GRN-${Date.now()}`,
      category: 'Grains & Staples',
      unit: 'kg',
      purchaseUnit: 'bag',
      conversionFactor: 25,
      openingStock: 10,
      reorderLevel: 5,
      unitCost: 120,
      supplierId: 'sup-1',
    });

    const po = await mockInventoryService.createPurchaseOrder({
      supplierId: 'sup-1',
      items: [
        {
          itemId: item.id,
          itemName: item.name,
          sku: item.sku,
          orderedQty: 2,
          purchaseUnit: 'bag',
          baseUnit: 'kg',
          conversionFactor: 25,
          unitCost: 3000,
        },
      ],
    });

    const idemKey = `grn-idem-${Date.now()}`;
    const grn1 = await mockInventoryService.receivePurchaseOrder({
      poId: po.id,
      lines: [{ itemId: item.id, currentReceivedQty: 1, rejectedQty: 0 }],
      idempotencyKey: idemKey,
    });
    const grn2 = await mockInventoryService.receivePurchaseOrder({
      poId: po.id,
      lines: [{ itemId: item.id, currentReceivedQty: 1, rejectedQty: 0 }],
      idempotencyKey: idemKey,
    });

    expect(grn2.id).toBe(grn1.id);
    expect(grn2.grnNumber).toBe(grn1.grnNumber);

    const updated = await mockInventoryService.getInventoryItemById(item.id);
    // 10 opening + 1 bag (25 kg) = 35 kg, NOT 60 kg
    expect(updated?.currentStock).toBe(35);
  });

  it('2. prevents duplicate purchase return completion and enforces Draft -> Approved -> Returned', async () => {
    const item = await mockInventoryService.createInventoryItem({
      name: 'Audit Return Item',
      sku: `AUD-RET-${Date.now()}`,
      category: 'Spices & Oils',
      unit: 'kg',
      purchaseUnit: 'kg',
      conversionFactor: 1,
      openingStock: 0,
      reorderLevel: 2,
      unitCost: 200,
      supplierId: 'sup-1',
    });

    const po = await mockInventoryService.createPurchaseOrder({
      supplierId: 'sup-1',
      items: [
        {
          itemId: item.id,
          itemName: item.name,
          sku: item.sku,
          orderedQty: 10,
          purchaseUnit: 'kg',
          baseUnit: 'kg',
          conversionFactor: 1,
          unitCost: 200,
        },
      ],
    });

    await mockInventoryService.receivePurchaseOrder({
      poId: po.id,
      lines: [{ itemId: item.id, currentReceivedQty: 10, rejectedQty: 0 }],
    });

    const pr = await mockInventoryService.createPurchaseReturn({
      poNumber: po.poNumber,
      itemId: item.id,
      quantity: 4,
      reason: 'Damaged packaging',
    });

    // Draft cannot be completed directly
    await expect(mockInventoryService.completePurchaseReturn(pr.id)).rejects.toThrow(/approved/i);

    const stockBeforeComplete = await mockInventoryService.getInventoryItemById(item.id);
    expect(stockBeforeComplete?.currentStock).toBe(10);

    await mockInventoryService.approvePurchaseReturn(pr.id);
    const stockAfterApprove = await mockInventoryService.getInventoryItemById(item.id);
    expect(stockAfterApprove?.currentStock).toBe(10);

    const completed = await mockInventoryService.completePurchaseReturn(pr.id);
    expect(completed.status).toBe('returned');

    const stockAfterComplete = await mockInventoryService.getInventoryItemById(item.id);
    expect(stockAfterComplete?.currentStock).toBe(6);

    // Second completion must fail
    await expect(mockInventoryService.completePurchaseReturn(pr.id)).rejects.toThrow(
      /already been completed/i
    );
  });

  it('3. prevents duplicate stock adjustment when idempotencyKey is reused and requires reason', async () => {
    const item = await mockInventoryService.createInventoryItem({
      name: 'Audit Adj Item',
      sku: `AUD-ADJ-${Date.now()}`,
      category: 'Fresh Produce',
      unit: 'kg',
      openingStock: 20,
      reorderLevel: 5,
      unitCost: 40,
      supplierId: 'sup-1',
    });

    const idemKey = `adj-idem-${Date.now()}`;
    const adj1 = await mockInventoryService.createStockAdjustment({
      itemId: item.id,
      location: 'store',
      direction: 'out',
      quantity: 3,
      reason: 'Spoilage',
      idempotencyKey: idemKey,
    });
    const adj2 = await mockInventoryService.createStockAdjustment({
      itemId: item.id,
      location: 'store',
      direction: 'out',
      quantity: 3,
      reason: 'Spoilage',
      idempotencyKey: idemKey,
    });

    expect(adj2.id).toBe(adj1.id);
    const updated = await mockInventoryService.getInventoryItemById(item.id);
    expect(updated?.currentStock).toBe(17);

    await expect(
      mockInventoryService.createStockAdjustment({
        itemId: item.id,
        location: 'store',
        direction: 'out',
        quantity: 1,
        reason: 'Other',
      })
    ).rejects.toThrow(/mandatory note/i);
  });

  it('4. prevents duplicate Kitchen transfer and keeps total hotel stock unchanged', async () => {
    const item = await mockInventoryService.createInventoryItem({
      name: 'Audit Transfer Item',
      sku: `AUD-TRF-${Date.now()}`,
      category: 'Dairy & Paneer',
      unit: 'kg',
      openingStock: 15,
      reorderLevel: 4,
      unitCost: 350,
      supplierId: 'sup-1',
    });

    const idemKey = `trf-idem-${Date.now()}`;
    const t1 = await mockInventoryService.recordKitchenInward({
      itemId: item.id,
      quantity: 6,
      unit: 'kg',
      idempotencyKey: idemKey,
    });
    const t2 = await mockInventoryService.recordKitchenInward({
      itemId: item.id,
      quantity: 6,
      unit: 'kg',
      idempotencyKey: idemKey,
    });

    expect(t2.id).toBe(t1.id);
    const updated = await mockInventoryService.getInventoryItemById(item.id);
    expect(updated?.locationStock).toEqual({ store: 9, kitchen: 6 });
    expect(updated?.currentStock).toBe(15);
  });

  it('5 & 6. reconciles Store, Kitchen, and Total Hotel Stock independently against ledger movements', async () => {
    const item = await mockInventoryService.createInventoryItem({
      name: 'Audit Reconcile Item',
      sku: `AUD-REC-${Date.now()}`,
      category: 'Grains & Staples',
      unit: 'kg',
      purchaseUnit: 'bag',
      conversionFactor: 10,
      openingStock: 20,
      reorderLevel: 5,
      unitCost: 90,
      supplierId: 'sup-1',
    });

    const po = await mockInventoryService.createPurchaseOrder({
      supplierId: 'sup-1',
      items: [
        {
          itemId: item.id,
          itemName: item.name,
          sku: item.sku,
          orderedQty: 2,
          purchaseUnit: 'bag',
          baseUnit: 'kg',
          conversionFactor: 10,
          unitCost: 900,
        },
      ],
    });
    await mockInventoryService.receivePurchaseOrder({
      poId: po.id,
      lines: [{ itemId: item.id, currentReceivedQty: 1, rejectedQty: 0 }],
    }); // +10 kg to store => store 30, kitchen 0

    await mockInventoryService.recordKitchenInward({
      itemId: item.id,
      quantity: 12,
      unit: 'kg',
    }); // store 18, kitchen 12

    await mockInventoryService.recordKitchenOutward({
      itemId: item.id,
      quantity: 2,
      unit: 'kg',
    }); // store 20, kitchen 10

    await mockInventoryService.createStockAdjustment({
      itemId: item.id,
      location: 'kitchen',
      direction: 'out',
      quantity: 1.5,
      reason: 'Wastage',
    }); // store 20, kitchen 8.5, total 28.5

    const latest = (await mockInventoryService.getInventoryItemById(item.id))!;
    const movements = await mockInventoryService.getItemStockHistory(item.id);
    const rec = reconcileItemStock(latest, movements);

    expect(rec.isReconciled).toBe(true);
    expect(rec.discrepancy).toBe(0);
    expect(rec.ledgerStoreBalance).toBe(20);
    expect(rec.ledgerKitchenBalance).toBe(8.5);
    expect(rec.ledgerTotalBalance).toBe(28.5);
    expect(rec.recordedStoreBalance + rec.recordedKitchenBalance).toBe(rec.recordedTotalBalance);
  });

  it('7. enforces ledger immutability and blocks direct currentStock or locationStock edits', async () => {
    const item = await mockInventoryService.createInventoryItem({
      name: 'Audit Immutability Item',
      sku: `AUD-IMM-${Date.now()}`,
      category: 'Packaging',
      unit: 'pcs',
      openingStock: 50,
      reorderLevel: 10,
      unitCost: 5,
      supplierId: 'sup-1',
    });

    await expect(
      mockInventoryService.updateInventoryItem(item.id, { currentStock: 999 } as never)
    ).rejects.toThrow(/disallowed/i);

    await expect(
      mockInventoryService.updateInventoryItem(item.id, {
        locationStock: { store: 999, kitchen: 0 },
      } as never)
    ).rejects.toThrow(/disallowed/i);

    const movementsBefore = await mockInventoryService.getItemStockHistory(item.id);
    const initialLen = movementsBefore.length;
    movementsBefore.pop();
    const movementsAfter = await mockInventoryService.getItemStockHistory(item.id);
    expect(movementsAfter.length).toBe(initialLen);
  });

  it('8. prevents negative location stock on Store adjustments, Kitchen transfers, and Purchase Returns', async () => {
    const item = await mockInventoryService.createInventoryItem({
      name: 'Audit Negative Guard',
      sku: `AUD-NEG-${Date.now()}`,
      category: 'Dairy & Paneer',
      unit: 'kg',
      openingStock: 0,
      reorderLevel: 2,
      unitCost: 300,
      supplierId: 'sup-1',
    });

    const po = await mockInventoryService.createPurchaseOrder({
      supplierId: 'sup-1',
      items: [
        {
          itemId: item.id,
          itemName: item.name,
          sku: item.sku,
          orderedQty: 10,
          purchaseUnit: 'kg',
          baseUnit: 'kg',
          conversionFactor: 1,
          unitCost: 300,
        },
      ],
    });
    await mockInventoryService.receivePurchaseOrder({
      poId: po.id,
      lines: [{ itemId: item.id, currentReceivedQty: 10, rejectedQty: 0 }],
    });

    await mockInventoryService.recordKitchenInward({
      itemId: item.id,
      quantity: 8,
      unit: 'kg',
    }); // store: 2, kitchen: 8

    // Cannot transfer 3 kg from store (only 2 available)
    await expect(
      mockInventoryService.recordKitchenInward({ itemId: item.id, quantity: 3, unit: 'kg' })
    ).rejects.toThrow(/insufficient store stock/i);

    // Cannot transfer 9 kg from kitchen (only 8 available)
    await expect(
      mockInventoryService.recordKitchenOutward({ itemId: item.id, quantity: 9, unit: 'kg' })
    ).rejects.toThrow(/insufficient kitchen stock/i);

    // Cannot adjust kitchen below zero
    await expect(
      mockInventoryService.createStockAdjustment({
        itemId: item.id,
        location: 'kitchen',
        direction: 'out',
        quantity: 9,
        reason: 'Damage',
      })
    ).rejects.toThrow(/below zero/i);

    // Purchase return of 5 kg when store only has 2 kg must be blocked (kitchen holds 8)
    const pr = await mockInventoryService.createPurchaseReturn({
      poNumber: po.poNumber,
      itemId: item.id,
      quantity: 5,
      reason: 'Quality mismatch',
    });
    await mockInventoryService.approvePurchaseReturn(pr.id);
    await expect(mockInventoryService.completePurchaseReturn(pr.id)).rejects.toThrow(
      /insufficient store stock/i
    );
  });

  it('9. handles Draft/Ordered POs, partial GRN, rejected quantities, and over-receiving limits', async () => {
    const item = await mockInventoryService.createInventoryItem({
      name: 'Audit Partial GRN',
      sku: `AUD-PGRN-${Date.now()}`,
      category: 'Beverages',
      unit: 'bottle',
      purchaseUnit: 'carton',
      conversionFactor: 24,
      openingStock: 10,
      reorderLevel: 12,
      unitCost: 20,
      supplierId: 'sup-1',
    });

    const draftPo = await mockInventoryService.createPurchaseOrder({
      supplierId: 'sup-1',
      asDraft: true,
      items: [
        {
          itemId: item.id,
          itemName: item.name,
          sku: item.sku,
          orderedQty: 3,
          purchaseUnit: 'carton',
          baseUnit: 'bottle',
          conversionFactor: 24,
          unitCost: 480,
        },
      ],
    });

    // Draft PO cannot be received and does not change stock
    await expect(
      mockInventoryService.receivePurchaseOrder({
        poId: draftPo.id,
        lines: [{ itemId: item.id, currentReceivedQty: 1, rejectedQty: 0 }],
      })
    ).rejects.toThrow(/draft/i);
    expect((await mockInventoryService.getInventoryItemById(item.id))?.currentStock).toBe(10);

    await mockInventoryService.confirmPurchaseOrder(draftPo.id);
    expect((await mockInventoryService.getInventoryItemById(item.id))?.currentStock).toBe(10);

    // Partial GRN: 1 accepted carton (24 bottles) + 1 rejected carton (0 bottles added)
    await mockInventoryService.receivePurchaseOrder({
      poId: draftPo.id,
      lines: [{ itemId: item.id, currentReceivedQty: 1, rejectedQty: 1 }],
    });

    const afterPartial = await mockInventoryService.getInventoryItemById(item.id);
    expect(afterPartial?.currentStock).toBe(34); // 10 + 24

    const poPartial = await mockInventoryService.getPurchaseOrderById(draftPo.id);
    expect(poPartial?.status).toBe('partially-received');

    // Remaining outstanding is 3 - (1+1) = 1 carton; trying to receive 2 must fail
    await expect(
      mockInventoryService.receivePurchaseOrder({
        poId: draftPo.id,
        lines: [{ itemId: item.id, currentReceivedQty: 2, rejectedQty: 0 }],
      })
    ).rejects.toThrow(/exceeds|more than outstanding/i);
  });

  it('10. enforces purchase return quantity limits against eligible received stock', async () => {
    const item = await mockInventoryService.createInventoryItem({
      name: 'Audit Return Limit',
      sku: `AUD-RLIM-${Date.now()}`,
      category: 'Spices & Oils',
      unit: 'liters',
      openingStock: 50,
      reorderLevel: 10,
      unitCost: 150,
      supplierId: 'sup-1',
    });

    const po = await mockInventoryService.createPurchaseOrder({
      supplierId: 'sup-1',
      items: [
        {
          itemId: item.id,
          itemName: item.name,
          sku: item.sku,
          orderedQty: 10,
          purchaseUnit: 'liters',
          baseUnit: 'liters',
          conversionFactor: 1,
          unitCost: 150,
        },
      ],
    });
    await mockInventoryService.receivePurchaseOrder({
      poId: po.id,
      lines: [{ itemId: item.id, currentReceivedQty: 6, rejectedQty: 0 }],
    });

    await expect(
      mockInventoryService.createPurchaseReturn({
        poNumber: po.poNumber,
        itemId: item.id,
        quantity: 7,
        reason: 'Over return',
      })
    ).rejects.toThrow(/exceeds eligible received/i);
  });

  it('11. preserves unit conversion precision and keeps historical GRN snapshots intact', async () => {
    expect(convertToBaseUnit(0.25, 'bag', 'kg', 'bag', 25)).toBe(6.25);
    expect(convertToBaseUnit(1.5, 'kg', 'g')).toBe(1500);
    expect(() => convertToBaseUnit(1, 'kg', 'liters')).toThrow(/incompatible unit/i);

    const item = await mockInventoryService.createInventoryItem({
      name: 'Audit Snapshot Item',
      sku: `AUD-SNAP-${Date.now()}`,
      category: 'Grains & Staples',
      unit: 'kg',
      purchaseUnit: 'bag',
      conversionFactor: 25,
      openingStock: 0,
      reorderLevel: 5,
      unitCost: 100,
      supplierId: 'sup-1',
    });

    const po = await mockInventoryService.createPurchaseOrder({
      supplierId: 'sup-1',
      items: [
        {
          itemId: item.id,
          itemName: item.name,
          sku: item.sku,
          orderedQty: 1,
          purchaseUnit: 'bag',
          baseUnit: 'kg',
          conversionFactor: 25,
          unitCost: 2500,
        },
      ],
    });

    const grn = await mockInventoryService.receivePurchaseOrder({
      poId: po.id,
      lines: [{ itemId: item.id, currentReceivedQty: 1, rejectedQty: 0 }],
    });

    // Updating item conversionFactor & unitCost later must not rewrite historical GRN
    await mockInventoryService.updateInventoryItem(item.id, {
      conversionFactor: 50,
      unitCost: 140,
    });

    const grns = await mockInventoryService.getGoodsReceivedNotes();
    const savedGrn = grns.find((g) => g.id === grn.id);
    expect(savedGrn?.items[0].conversionFactor).toBe(25);
    expect(savedGrn?.items[0].unitCost).toBe(2500);
  });

  it('12. verifies stock valuation uses configured unitCost and protects inactive/linked suppliers', async () => {
    const sup = await mockInventoryService.createSupplier({
      name: 'Audit Inactive Supplier',
      category: 'Fresh Produce',
      contactPerson: 'Test',
      phone: '9876543210',
      gstin: '27AAAAA0000A1Z5',
      outstandingBalance: 0,
      isActive: false,
    });

    const item = await mockInventoryService.createInventoryItem({
      name: 'Audit Valuation Item',
      sku: `AUD-VAL-${Date.now()}`,
      category: 'Fresh Produce',
      unit: 'kg',
      openingStock: 10,
      reorderLevel: 2,
      unitCost: 50,
      supplierId: 'sup-1',
    });

    // Inactive supplier blocked for new PO
    await expect(
      mockInventoryService.createPurchaseOrder({
        supplierId: sup.id,
        items: [
          {
            itemId: item.id,
            itemName: item.name,
            sku: item.sku,
            orderedQty: 1,
            purchaseUnit: 'kg',
            baseUnit: 'kg',
            conversionFactor: 1,
            unitCost: 50,
          },
        ],
      })
    ).rejects.toThrow(/inactive supplier/i);

    // Linked supplier cannot be deleted
    await expect(mockInventoryService.deleteSupplier('sup-1')).rejects.toThrow(/cannot delete/i);

    // Stock valuation calculation: currentStock * unitCost
    const summary = calculateInventorySummary([item], [], [], [], '2026-12-31');
    expect(summary.totalStockValue).toBe(500);
  });
});
