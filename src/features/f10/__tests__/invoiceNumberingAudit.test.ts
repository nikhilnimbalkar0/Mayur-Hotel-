import { describe, expect, it } from 'vitest';
import { mockOrderService } from '@/services/mock/orderService';
import { allocateNextInvoiceNumber, mockPaymentService } from '@/services/mock/otherServices';
import {
  mockSettingsService,
  validateHotelSettings,
} from '@/services/mock/settingsAndPermissionService';
import type { OrderItem } from '@/types';

const sampleItem: OrderItem = {
  foodItemId: 'food-1',
  name: 'Paneer Tikka',
  quantity: 1,
  unitPrice: 320,
  dietary: 'veg',
};

describe('F10.2 Invoice Numbering & Historical Snapshot Integrity', () => {
  it('1. generates sequential unique invoice numbers and skips existing collisions', async () => {
    mockSettingsService.resetDemoSettings(true);
    // INV-MH-8841 already exists in DEMO_INVOICES; setting nextInvoiceNumber to 8841 must skip it!
    mockSettingsService.updateSettings({ invoicePrefix: 'INV-MH', nextInvoiceNumber: 8841 });

    const invNum1 = allocateNextInvoiceNumber();
    expect(invNum1).not.toBe('INV-MH-8841');

    const invoices = await mockPaymentService.getInvoices();
    const existingNums = new Set(invoices.map((i) => i.invoiceNumber));
    expect(existingNums.has(invNum1)).toBe(false);

    const invNum2 = allocateNextInvoiceNumber();
    expect(invNum2).not.toBe(invNum1);
    mockSettingsService.resetDemoSettings(true);
  });

  it('2. uses updated invoicePrefix and nextInvoiceNumber for new POS orders without rewriting historical invoices', async () => {
    mockSettingsService.resetDemoSettings(true);
    const beforeInvoices = await mockPaymentService.getInvoices();
    const historical = beforeInvoices.find((i) => i.invoiceNumber === 'INV-MH-8841');
    expect(historical).toBeTruthy();
    const historicalSnapshot = { ...historical! };

    // Change hotel profile, prefix, nextInvoiceNumber, and default GST
    mockSettingsService.updateSettings({
      hotelName: 'Mayur Heritage Updated',
      invoicePrefix: 'MH-FY27',
      nextInvoiceNumber: 101,
      defaultGstPercent: 18,
    });

    const { order } = await mockOrderService.createPosOrder({
      customerName: 'Snapshot Audit Guest',
      customerPhone: '9820099887',
      channel: 'takeaway',
      items: [sampleItem],
      discountType: 'fixed',
      discountValue: 0,
      paymentLegs: [{ method: 'Cash', amount: 336 }],
    });

    expect(order.invoiceNumber).toBe('MH-FY27-101');

    const afterInvoices = await mockPaymentService.getInvoices();
    const createdInv = afterInvoices.find((i) => i.invoiceNumber === 'MH-FY27-101');
    expect(createdInv).toBeTruthy();
    expect(createdInv?.subtotal).toBe(320);

    // Historical invoice remains 100% untouched
    const historicalAfter = afterInvoices.find((i) => i.invoiceNumber === 'INV-MH-8841');
    expect(historicalAfter?.invoiceNumber).toBe(historicalSnapshot.invoiceNumber);
    expect(historicalAfter?.cgst).toBe(historicalSnapshot.cgst);
    expect(historicalAfter?.sgst).toBe(historicalSnapshot.sgst);
    expect(historicalAfter?.totalAmount).toBe(historicalSnapshot.totalAmount);

    mockSettingsService.resetDemoSettings(true);
  });

  it('3. prevents duplicate invoice creation on repeated idempotent POS submission and repeated registration', async () => {
    mockSettingsService.resetDemoSettings(true);
    const key = `pos-inv-idem-${Date.now()}`;
    const res1 = await mockOrderService.createPosOrder({
      idempotencyKey: key,
      customerName: 'Idem Guest',
      customerPhone: '9820011220',
      channel: 'parcel',
      items: [sampleItem],
      discountType: 'fixed',
      discountValue: 0,
      paymentLegs: [{ method: 'Cash', amount: 336 }],
    });
    const res2 = await mockOrderService.createPosOrder({
      idempotencyKey: key,
      customerName: 'Idem Guest',
      customerPhone: '9820011220',
      channel: 'parcel',
      items: [sampleItem],
      discountType: 'fixed',
      discountValue: 0,
      paymentLegs: [{ method: 'Cash', amount: 336 }],
    });

    expect(res2.order.invoiceNumber).toBe(res1.order.invoiceNumber);

    // Calling registerPosBillingAndPayments again must not duplicate or overwrite
    await mockPaymentService.registerPosBillingAndPayments(res1.order, 8, 8, []);
    const allInvoices = await mockPaymentService.getInvoices();
    const matches = allInvoices.filter((i) => i.invoiceNumber === res1.order.invoiceNumber);
    expect(matches.length).toBe(1);
  });

  it('4. retains void/cancelled invoice identifiers and rejects empty prefix or invalid nextInvoiceNumber', async () => {
    expect(() => validateHotelSettings({ invoicePrefix: '' })).toThrow(/invoice prefix/i);
    expect(() => validateHotelSettings({ nextInvoiceNumber: 0 })).toThrow(/positive integer/i);
    expect(() => validateHotelSettings({ nextInvoiceNumber: 12.5 })).toThrow(/positive integer/i);

    const invoices = await mockPaymentService.getInvoices();
    const voidInvoices = invoices.filter((i) => i.status === 'void' || i.isCancelled);
    for (const v of voidInvoices) {
      expect(v.invoiceNumber).toBeTruthy();
    }

    // Creating a new invoice after void invoices still gets a unique sequential number
    const nextNum = allocateNextInvoiceNumber();
    expect(invoices.some((i) => i.invoiceNumber === nextNum)).toBe(false);
    mockSettingsService.resetDemoSettings(true);
  });
});
