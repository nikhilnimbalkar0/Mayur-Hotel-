import { describe, expect, it } from 'vitest';
import { getLocalDateKey, resolveDateRange } from '@/features/dashboard/calculations';
import { orderService, paymentService } from '@/services';
import { buildDailyCollectionReport, filterAndSortInvoices } from '../utils';

describe('F7 Billing & Payments Management', () => {
  it('retrieves invoices and keeps immutable totals while recording additional Cash, Card, UPI, and Split payments', async () => {
    // Create an unpaid POS order (₹1,013 total)
    const { order } = await orderService.createPosOrder({
      idempotencyKey: `f7-unpaid-${Date.now()}`,
      customerName: 'F7 Billing Guest',
      customerPhone: '+91 98000 77777',
      channel: 'dine-in',
      tableNumber: 'T-03',
      items: [
        { foodItemId: 'food-1', name: 'Paneer Tikka Angara', quantity: 2, unitPrice: 340, dietary: 'veg', gstPercent: 5 },
      ],
      discountType: 'percent',
      discountValue: 0,
      paymentLegs: [],
    });

    const inv = await paymentService.getInvoiceById(order.invoiceNumber!);
    expect(inv).toBeDefined();
    expect(inv?.status).toBe('unpaid');
    expect(inv?.balanceDue).toBe(order.totalAmount);
    const originalTotal = inv!.totalAmount;

    // Overpayment is rejected
    await expect(
      paymentService.recordAdditionalPayment(inv!.id, [
        { method: 'Cash', amount: originalTotal + 50 },
      ])
    ).rejects.toThrow(/exceeds remaining balance/);

    // Partial Split Payment: Cash ₹300 + UPI ₹200 (pending verification)
    const splitTxns = await paymentService.recordAdditionalPayment(inv!.id, [
      { method: 'Cash', amount: 300 },
      { method: 'UPI (Demo)', amount: 200, reference: `UTR-PART-${Date.now()}` },
    ]);
    expect(splitTxns).toHaveLength(2);

    // Only Cash ₹300 counts as collected; UPI ₹200 stays pending verification
    const afterSplit = await paymentService.getInvoiceById(inv!.id);
    expect(afterSplit?.totalAmount).toBe(originalTotal); // Immutable!
    expect(afterSplit?.amountPaid).toBe(300);
    expect(afterSplit?.status).toBe('partially-paid');

    // Partial UPI verification uses the intended transaction amount (200), not full order total
    const upiTxn = splitTxns.find((t) => t.method === 'UPI (Demo)')!;
    await expect(
      paymentService.verifyInvoicePayment(upiTxn.id, {
        result: 'verified',
        verifiedAmount: originalTotal,
        actualBankRef: `BANK-PART-${Date.now()}`,
      })
    ).rejects.toThrow(/must match the payment transaction amount/);

    const bankRef = `BANK-PART-OK-${Date.now()}`;
    const verifiedUpi = await paymentService.verifyInvoicePayment(upiTxn.id, {
      result: 'verified',
      verifiedAmount: 200,
      actualBankRef: bankRef,
    });
    expect(verifiedUpi.status).toBe('paid');

    // Duplicate verification prevented
    await expect(
      paymentService.verifyInvoicePayment(upiTxn.id, {
        result: 'verified',
        verifiedAmount: 200,
        actualBankRef: `OTHER-${Date.now()}`,
      })
    ).rejects.toThrow(/already been verified/);

    // Pay remaining balance via Card
    const afterUpiInv = await paymentService.getInvoiceById(inv!.id);
    expect(afterUpiInv?.amountPaid).toBe(500);
    const remaining = afterUpiInv!.balanceDue!;
    await paymentService.recordAdditionalPayment(inv!.id, [
      { method: 'Card (Demo)', amount: remaining },
    ]);

    const settledInv = await paymentService.getInvoiceById(inv!.id);
    expect(settledInv?.status).toBe('paid');
    expect(settledInv?.balanceDue).toBe(0);
    expect(settledInv?.totalAmount).toBe(originalTotal);
  });

  it('enforces refund rules: requires external ref, prevents exceeding collected amount, and preserves original transactions', async () => {
    const { order } = await orderService.createPosOrder({
      idempotencyKey: `f7-ref-${Date.now()}`,
      customerName: 'Refund Test Guest',
      customerPhone: '—',
      channel: 'takeaway',
      items: [
        { foodItemId: 'food-5', name: 'Mayur Signature Dal Makhani', quantity: 1, unitPrice: 360, dietary: 'veg', gstPercent: 5 },
      ],
      discountType: 'percent',
      discountValue: 0,
      paymentLegs: [{ method: 'Cash', amount: 378 }],
    });

    // Cannot refund more than collected
    await expect(
      paymentService.createRefundRecord({
        invoiceNumber: order.invoiceNumber!,
        orderNumber: order.orderNumber,
        refundAmount: 500,
        method: 'Cash',
      })
    ).rejects.toThrow(/exceeds remaining eligible collected amount/);

    const refund = await paymentService.createRefundRecord({
      invoiceNumber: order.invoiceNumber!,
      orderNumber: order.orderNumber,
      refundAmount: 200,
      method: 'Cash',
      managerNote: 'Partial return',
    });
    expect(refund.status).toBe('refund-required');

    // Duplicate refund exceeding remaining eligible (378 - 200 = 178) is blocked
    await expect(
      paymentService.createRefundRecord({
        invoiceNumber: order.invoiceNumber!,
        orderNumber: order.orderNumber,
        refundAmount: 200,
        method: 'Cash',
      })
    ).rejects.toThrow(/exceeds remaining eligible collected amount/);

    // Completing refund requires external reference
    await expect(
      paymentService.updateRefundStatus(refund.id, 'refund-completed', '')
    ).rejects.toThrow(/External refund reference is required/);

    const completed = await paymentService.updateRefundStatus(
      refund.id,
      'refund-completed',
      'CASH-VOUCHER-101'
    );
    expect(completed.status).toBe('refund-completed');

    // Original payment transaction is preserved
    const txns = await paymentService.getPaymentTransactions();
    expect(txns.some((t) => t.invoiceNumber === order.invoiceNumber && t.amount === 378)).toBe(true);
  });

  it('filters invoices and computes daily collection using actual transaction and refund completion dates', async () => {
    const invoices = await paymentService.getInvoices();
    const filtered = filterAndSortInvoices(invoices, {
      search: 'INV-MH-8841',
      orderType: 'all',
      status: 'all',
      date: '',
      sortBy: 'date-desc',
    });
    expect(filtered.some((i) => i.invoiceNumber === 'INV-MH-8841')).toBe(true);

    const todayKey = getLocalDateKey();
    const report = await paymentService.getDailyCollectionReport(todayKey);
    expect(report.date).toBe(todayKey);
    expect(report.netCollectionAfterRefunds).toBe(
      Number((report.totalCollected - report.refundCompletedAmount).toFixed(2))
    );

    const dec30Report = buildDailyCollectionReport(
      '2026-12-30',
      await paymentService.getPaymentTransactions(),
      await paymentService.getRefunds()
    );
    expect(dec30Report.totalCollected).toBeGreaterThan(0);

    // Yesterday date filter check
    const dec31 = new Date(2026, 11, 31, 12, 0, 0);
    expect(resolveDateRange('yesterday', undefined, undefined, dec31)).toEqual({
      preset: 'yesterday',
      startDate: '2026-12-30',
      endDate: '2026-12-30',
    });
  });
});
