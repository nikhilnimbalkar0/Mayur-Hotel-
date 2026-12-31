import { describe, expect, it } from 'vitest';
import {
  calculateCompletedSales,
  calculateGrossOrderValue,
  calculatePaymentOverview,
  isWithinDateRange,
  resolveDateRange,
} from '@/features/dashboard/calculations';
import { orderService, paymentService } from '@/services';
import type { Order, PaymentTransaction } from '@/types';

describe('F6.1 Financial Audit & Regression Tests', () => {
  it('counts manually verified online payment as collected even BEFORE Kitchen release, and excludes it from Completed Sales', async () => {
    const beforeTxns = await paymentService.getTransactions();
    const beforeOrders = await orderService.getOrders();
    const beforeCollected = calculatePaymentOverview(beforeTxns, beforeOrders).totalCollected;

    const order = await orderService.createOrder({
      customerName: 'Pre-Release Paid Guest',
      customerPhone: '+91 98111 00001',
      channel: 'online-pickup',
      items: [
        { foodItemId: 'food-1', name: 'Paneer Tikka Angara', quantity: 1, unitPrice: 340, dietary: 'veg' },
      ],
    });
    await orderService.recordCustomerConfirmation(order.id, 'customer-confirmed');
    await orderService.approveOnlineOrder(order.id);

    // UTR submission alone must NOT count as collected
    await orderService.recordCustomerPaymentSubmission(order.id, {
      utrReference: `UTR-AUDIT-${Date.now()}`,
      submittedAmount: order.totalAmount,
      screenshotFilename: 'receipt.png',
    });
    const afterSubTxns = await paymentService.getTransactions();
    const afterSubOrders = await orderService.getOrders();
    expect(calculatePaymentOverview(afterSubTxns, afterSubOrders).totalCollected).toBe(beforeCollected);

    // Manual verification BEFORE Kitchen release -> counts as collected!
    await orderService.verifyOnlinePayment(order.id, {
      result: 'verified',
      verifiedAmount: order.totalAmount,
      actualBankRef: `BANK-AUDIT-${Date.now()}`,
    });

    // Cannot verify the same order's payment twice
    await expect(
      orderService.verifyOnlinePayment(order.id, {
        result: 'verified',
        verifiedAmount: order.totalAmount,
        actualBankRef: `BANK-AUDIT-2-${Date.now()}`,
      })
    ).rejects.toThrow(/already been verified/);

    const afterVerTxns = await paymentService.getTransactions();
    const afterVerOrders = await orderService.getOrders();
    const afterCollected = calculatePaymentOverview(afterVerTxns, afterVerOrders).totalCollected;
    expect(afterCollected).toBeCloseTo(beforeCollected + order.totalAmount, 2);

    // Order is still NOT released to Kitchen and NOT Completed Sales
    const latest = await orderService.getOnlineOrderById(order.id);
    expect(latest?.isReleasedToKitchen).toBeFalsy();
    const completedWithoutThis = calculateCompletedSales(
      afterVerOrders.filter((o) => o.id !== order.id)
    );
    expect(calculateCompletedSales(afterVerOrders)).toBe(completedWithoutThis);
  });

  it('retains collected-payment history when a paid order is cancelled and keeps refund-required separate from refunded', async () => {
    const order = await orderService.createOrder({
      customerName: 'Cancel Audit Guest',
      customerPhone: '+91 98111 00002',
      channel: 'online-pickup',
      items: [
        { foodItemId: 'food-10', name: 'Garlic Butter Naan', quantity: 2, unitPrice: 95, dietary: 'veg' },
      ],
    });
    await orderService.recordCustomerConfirmation(order.id, 'customer-confirmed');
    await orderService.approveOnlineOrder(order.id);
    await orderService.verifyOnlinePayment(order.id, {
      result: 'verified',
      verifiedAmount: order.totalAmount,
      actualBankRef: `BANK-CANCEL-AUDIT-${Date.now()}`,
    });

    const txnsBeforeCancel = await paymentService.getTransactions();
    const ordersBeforeCancel = await orderService.getOrders();
    const collectedBefore = calculatePaymentOverview(txnsBeforeCancel, ordersBeforeCancel).totalCollected;

    const cancelled = await orderService.cancelOnlineOrder(order.id, 'Guest unable to collect');
    expect(cancelled.refundStatus).toBe('refund-required');
    expect(cancelled.paymentStatus).toBe('paid'); // Not falsely marked refunded

    const txnsAfterCancel = await paymentService.getTransactions();
    const ordersAfterCancel = await orderService.getOrders();
    const collectedAfter = calculatePaymentOverview(txnsAfterCancel, ordersAfterCancel).totalCollected;

    // Collected payment history is retained; cancelled order excluded from Gross Order Value
    expect(collectedAfter).toBe(collectedBefore);
    expect(calculateGrossOrderValue(ordersAfterCancel)).toBe(
      calculateGrossOrderValue(ordersAfterCancel.filter((o) => o.id !== order.id))
    );
  });

  it('counts POS cash payments, excludes POS pending UPI, and computes partial outstanding balance accurately', () => {
    const mockOrders: Order[] = [
      {
        id: 'o-cash',
        orderNumber: 'MH-9001',
        customerId: 'c1',
        customerName: 'Cash Guest',
        customerPhone: '—',
        channel: 'dine-in',
        tableNumber: 'T-01',
        status: 'completed',
        items: [],
        subtotal: 500,
        gstAmount: 25,
        totalAmount: 525,
        paidAmount: 525,
        paymentStatus: 'paid',
        paymentMethod: 'Cash',
        createdAt: '2026-12-30T12:00:00+05:30',
      },
      {
        id: 'o-partial',
        orderNumber: 'MH-9002',
        customerId: 'c2',
        customerName: 'Partial Guest',
        customerPhone: '—',
        channel: 'takeaway',
        status: 'confirmed',
        items: [],
        subtotal: 1000,
        gstAmount: 50,
        totalAmount: 1050,
        paidAmount: 400,
        paymentStatus: 'partially-paid',
        paymentMethod: 'Cash',
        createdAt: '2026-12-30T12:05:00+05:30',
      },
      {
        id: 'o-upi-pend',
        orderNumber: 'MH-9003',
        customerId: 'c3',
        customerName: 'Pending UPI Guest',
        customerPhone: '—',
        channel: 'parcel',
        status: 'confirmed',
        items: [],
        subtotal: 600,
        gstAmount: 30,
        totalAmount: 630,
        paidAmount: 0,
        paymentStatus: 'pending-verification',
        paymentMethod: 'UPI (Demo)',
        upiVerificationStatus: 'pending-manual-check',
        createdAt: '2026-12-30T12:10:00+05:30',
      },
    ];

    const mockTxns: PaymentTransaction[] = [
      {
        id: 't1',
        transactionRef: 'DEMO-CSH-1',
        invoiceNumber: 'INV-9001',
        customerName: 'Cash Guest',
        amount: 525,
        method: 'Cash',
        status: 'paid',
        upiVerificationStatus: 'not-applicable',
        timestamp: '2026-12-30T12:00:00+05:30',
        isDemoTransaction: true,
      },
      {
        id: 't2',
        transactionRef: 'DEMO-CSH-2',
        invoiceNumber: 'INV-9002',
        customerName: 'Partial Guest',
        amount: 400,
        method: 'Cash',
        status: 'paid',
        upiVerificationStatus: 'not-applicable',
        timestamp: '2026-12-30T12:05:00+05:30',
        isDemoTransaction: true,
      },
      {
        id: 't3',
        transactionRef: 'DEMO-UPI-3',
        invoiceNumber: 'INV-9003',
        customerName: 'Pending UPI Guest',
        amount: 630,
        method: 'UPI (Demo)',
        status: 'pending',
        upiVerificationStatus: 'pending-manual-check',
        submittedUtr: '636499991111',
        timestamp: '2026-12-30T12:10:00+05:30',
        isDemoTransaction: true,
      },
    ];

    const overview = calculatePaymentOverview(mockTxns, mockOrders);
    expect(overview.cashCollected).toBe(925);
    expect(overview.verifiedUpiCollected).toBe(0);
    expect(overview.pendingUpiAmount).toBe(630);
    expect(overview.totalCollected).toBe(925);
    expect(overview.unpaidOrdersBalance).toBe(650); // 1050 - 400
  });

  it('preserves F2.1 date filtering boundaries', () => {
    const dec31 = new Date(2026, 11, 31, 15, 0, 0);
    const todayRange = resolveDateRange('today', undefined, undefined, dec31);
    expect(todayRange.startDate).toBe('2026-12-31');
    expect(isWithinDateRange('2026-12-30T17:25:00+05:30', todayRange)).toBe(false);
    expect(isWithinDateRange('2026-12-31T09:00:00+05:30', todayRange)).toBe(true);
  });
});
