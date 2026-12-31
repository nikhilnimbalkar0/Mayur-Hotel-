import { describe, expect, it } from 'vitest';
import { orderService, paymentService } from '@/services';
import type { OrderItem } from '@/types';
import {
  calculateCashChange,
  calculatePosBill,
  validateSplitPayment,
} from '../calculations';

const SAMPLE_ITEMS: OrderItem[] = [
  {
    foodItemId: 'food-13',
    name: 'Hyderabadi Chicken Dum Biryani',
    quantity: 1,
    unitPrice: 440,
    dietary: 'non-veg',
    gstPercent: 5,
    selectedVariant: { id: 'var-6', name: 'Full', additionalPrice: 260 },
    selectedAddOns: [{ id: 'add-7', name: 'Extra Burhani Raita', additionalPrice: 45 }],
  },
  {
    foodItemId: 'food-10',
    name: 'Garlic Butter Naan',
    quantity: 2,
    unitPrice: 95,
    dietary: 'veg',
    gstPercent: 5,
  },
];

describe('POS Bill & Payment Calculations', () => {
  it('calculates variant + add-on prices, 5% GST, and round-off accurately', () => {
    // Line 1: (440 + 260 + 45) * 1 = 745
    // Line 2: 95 * 2 = 190
    // Subtotal = 935, GST 5% = 46.75, Raw = 981.75, Final = 982, RoundOff = +0.25
    const bill = calculatePosBill(SAMPLE_ITEMS, 'percent', 0);
    expect(bill.baseItemsTotal).toBe(630);
    expect(bill.variantsAndAddOnsTotal).toBe(305);
    expect(bill.subtotalAfterItemDiscounts).toBe(935);
    expect(bill.gstAmount).toBe(46.75);
    expect(bill.rawTotal).toBe(981.75);
    expect(bill.finalPayable).toBe(982);
    expect(bill.roundOff).toBe(0.25);
  });

  it('applies percentage and fixed discounts before GST without duplicate GST', () => {
    // 10% discount on 935 = 93.50 -> taxable = 841.50 -> 5% GST = 42.08 -> raw = 883.58 -> final = 884
    const pctBill = calculatePosBill(SAMPLE_ITEMS, 'percent', 10);
    expect(pctBill.orderDiscountAmount).toBe(93.5);
    expect(pctBill.taxableAmount).toBe(841.5);
    expect(pctBill.gstAmount).toBe(42.08);
    expect(pctBill.finalPayable).toBe(884);

    const fixedBill = calculatePosBill(SAMPLE_ITEMS, 'fixed', 100);
    expect(fixedBill.orderDiscountAmount).toBe(100);
    expect(fixedBill.taxableAmount).toBe(835);
    expect(fixedBill.gstAmount).toBe(41.75);
    expect(fixedBill.finalPayable).toBe(877);
  });

  it('calculates cash change and prevents insufficient cash', () => {
    expect(calculateCashChange(982, 1000)).toEqual({ changeToReturn: 18, isSufficient: true });
    expect(calculateCashChange(982, 500)).toEqual({ changeToReturn: 0, isSufficient: false });
  });

  it('validates split payments and prevents overpayment', () => {
    expect(
      validateSplitPayment(982, [
        { method: 'Cash', amount: 500 },
        { method: 'Card (Demo)', amount: 482 },
      ])
    ).toEqual({ totalPaid: 982, remaining: 0, isOverpaid: false, valid: true });

    expect(
      validateSplitPayment(982, [
        { method: 'Cash', amount: 600 },
        { method: 'UPI (Demo)', amount: 500 },
      ])
    ).toEqual({ totalPaid: 1100, remaining: 0, isOverpaid: true, valid: false });
  });
});

describe('POS Mock Service Operations', () => {
  it('prevents duplicate order creation with idempotencyKey and syncs invoice & Kitchen', async () => {
    const key = `idem-${Date.now()}`;
    const first = await orderService.createPosOrder({
      idempotencyKey: key,
      customerName: 'POS Test Guest',
      customerPhone: '+91 98000 00001',
      channel: 'dine-in',
      tableNumber: 'T-11',
      items: SAMPLE_ITEMS,
      discountType: 'percent',
      discountValue: 0,
      paymentLegs: [{ method: 'Cash', amount: 982 }],
    });

    const duplicate = await orderService.createPosOrder({
      idempotencyKey: key,
      customerName: 'POS Test Guest',
      customerPhone: '+91 98000 00001',
      channel: 'dine-in',
      tableNumber: 'T-11',
      items: SAMPLE_ITEMS,
      discountType: 'percent',
      discountValue: 0,
      paymentLegs: [{ method: 'Cash', amount: 982 }],
    });

    expect(duplicate.order.id).toBe(first.order.id);
    expect(first.order.paymentStatus).toBe('paid');

    const invoices = await paymentService.getInvoices();
    expect(invoices.some((i) => i.invoiceNumber === first.order.invoiceNumber)).toBe(true);
  });

  it('marks staff-recorded UPI payment as pending-verification until manager verifies', async () => {
    const res = await orderService.createPosOrder({
      idempotencyKey: `idem-upi-${Date.now()}`,
      customerName: 'UPI Guest',
      customerPhone: '—',
      channel: 'parcel',
      items: SAMPLE_ITEMS,
      discountType: 'percent',
      discountValue: 0,
      paymentLegs: [{ method: 'UPI (Demo)', amount: 982, reference: '636499990001' }],
    });

    expect(res.order.paymentStatus).toBe('pending-verification');
    expect(res.order.upiVerificationStatus).toBe('pending-manual-check');
  });

  it('supports holding, resuming, and deleting held orders', async () => {
    const held = await orderService.holdOrder({
      channel: 'takeaway',
      customerName: 'Held Guest',
      customerPhone: '',
      discountType: 'percent',
      discountValue: 5,
      items: SAMPLE_ITEMS,
    });

    const list = await orderService.getHeldOrders();
    expect(list.some((h) => h.id === held.id)).toBe(true);

    const resumed = await orderService.resumeHeldOrder(held.id);
    expect(resumed?.id).toBe(held.id);

    const afterResume = await orderService.getHeldOrders();
    expect(afterResume.some((h) => h.id === held.id)).toBe(false);
  });
});
