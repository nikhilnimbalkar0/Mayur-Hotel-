import { describe, expect, it } from 'vitest';
import { calculatePaymentOverview } from '@/features/dashboard/calculations';
import { orderService, paymentService } from '@/services';
import { hasValidUpiConfig } from '../utils';

describe('Online Order Management & Kitchen Release Gate (F6)', () => {
  it('detects missing static UPI configuration', () => {
    expect(hasValidUpiConfig('', 'Mayur Hotel')).toBe(false);
    expect(hasValidUpiConfig('mayurhotel.demo@upi', '')).toBe(false);
    expect(hasValidUpiConfig('mayurhotel.demo@upi', 'Mayur Hotel')).toBe(true);
  });

  it('enforces customer confirmation before approval and records confirmation history', async () => {
    const order = await orderService.createOrder({
      customerName: 'Online Flow Guest',
      customerPhone: '+91 98222 11111',
      channel: 'online-pickup',
      items: [
        { foodItemId: 'food-1', name: 'Paneer Tikka Angara', quantity: 1, unitPrice: 340, dietary: 'veg' },
      ],
    });

    const onlineQueue = await orderService.getOnlineOrders();
    expect(onlineQueue.some((o) => o.id === order.id)).toBe(true);

    // Unreachable customer cannot be approved
    await orderService.recordCustomerConfirmation(order.id, 'customer-unreachable', 'No answer');
    await expect(orderService.approveOnlineOrder(order.id)).rejects.toThrow(
      /Customer must be confirmed/
    );

    // Confirm customer -> history recorded -> approve succeeds
    const confirmed = await orderService.recordCustomerConfirmation(
      order.id,
      'customer-confirmed',
      'Confirmed pickup'
    );
    expect(confirmed.confirmationHistory).toHaveLength(2);
    const approved = await orderService.approveOnlineOrder(order.id);
    expect(approved.managerApprovalStatus).toBe('approved');

    // Still NOT visible in Kitchen before verified payment & release
    const kitchenBefore = await orderService.getKitchenOrders();
    expect(kitchenBefore.some((k) => k.id === order.id)).toBe(false);
  });

  it('blocks Kitchen release on UTR/screenshot alone, incorrect verified amount, and duplicate bank refs', async () => {
    const order = await orderService.createOrder({
      customerName: 'Verify Gate Guest',
      customerPhone: '+91 98222 22222',
      channel: 'online-pickup',
      items: [
        { foodItemId: 'food-5', name: 'Mayur Signature Dal Makhani', quantity: 1, unitPrice: 360, dietary: 'veg' },
      ],
    });

    await orderService.recordCustomerConfirmation(order.id, 'customer-confirmed');
    await orderService.approveOnlineOrder(order.id);

    // Submit UTR + screenshot -> stays pending verification & blocked from Kitchen
    const submitted = await orderService.recordCustomerPaymentSubmission(order.id, {
      utrReference: 'UTR-GATE-1001',
      submittedAmount: order.totalAmount,
      screenshotFilename: 'proof.png',
    });
    expect(submitted.paymentStatus).toBe('pending-verification');
    await expect(orderService.releaseOnlineOrderToKitchen(order.id)).rejects.toThrow(
      /Full payment must be manually verified/
    );

    // Duplicate UTR rejected
    await expect(
      orderService.recordCustomerPaymentSubmission(order.id, {
        utrReference: 'UTR-GATE-1001',
        submittedAmount: order.totalAmount,
      })
    ).rejects.toThrow(/Duplicate UTR/);

    // Incorrect verified amount blocks verification
    await expect(
      orderService.verifyOnlinePayment(order.id, {
        result: 'verified',
        verifiedAmount: 100,
        actualBankRef: 'BANK-REF-1001',
      })
    ).rejects.toThrow(/does not match/);

    // Correct verified amount succeeds
    const verified = await orderService.verifyOnlinePayment(order.id, {
      result: 'verified',
      verifiedAmount: order.totalAmount,
      actualBankRef: 'BANK-REF-1001',
    });
    expect(verified.paymentStatus).toBe('paid');
    expect(verified.upiVerificationStatus).toBe('verified');

    // Duplicate bank ref on another order is rejected
    const order2 = await orderService.createOrder({
      customerName: 'Second Guest',
      customerPhone: '+91 98222 33333',
      channel: 'online-pickup',
      items: [
        { foodItemId: 'food-5', name: 'Mayur Signature Dal Makhani', quantity: 1, unitPrice: 360, dietary: 'veg' },
      ],
    });
    await orderService.recordCustomerConfirmation(order2.id, 'customer-confirmed');
    await orderService.approveOnlineOrder(order2.id);
    await expect(
      orderService.verifyOnlinePayment(order2.id, {
        result: 'verified',
        verifiedAmount: order2.totalAmount,
        actualBankRef: 'BANK-REF-1001',
      })
    ).rejects.toThrow(/already been verified on another order/);

    // Release to Kitchen -> generates 1 KOT; duplicate release blocked
    const { order: released, kot } = await orderService.releaseOnlineOrderToKitchen(order.id);
    expect(released.isReleasedToKitchen).toBe(true);
    expect(kot.orderId).toBe(order.id);
    await expect(orderService.releaseOnlineOrderToKitchen(order.id)).rejects.toThrow(
      /already been released/
    );

    // Collection blocked before Ready; allowed after Ready with label 'Collected'
    await expect(orderService.recordOnlineOrderCollection(order.id)).rejects.toThrow(
      /only be marked Collected after Kitchen marks it Ready/
    );

    await orderService.updateKitchenOrderStatus(order.id, 'preparing');
    await orderService.updateKitchenItemStatus(order.id, 0, 'ready');
    await orderService.updateKitchenOrderStatus(order.id, 'ready');
    const collected = await orderService.recordOnlineOrderCollection(order.id);
    expect(collected.status).toBe('completed');
    expect(collected.completionLabel).toBe('Collected');
  });

  it('prevents rejected/cancelled orders from Kitchen release and records refund-required for paid cancellations', async () => {
    const rejected = await orderService.createOrder({
      customerName: 'Rejected Guest',
      customerPhone: '+91 98222 44444',
      channel: 'online-pickup',
      items: [
        { foodItemId: 'food-10', name: 'Garlic Butter Naan', quantity: 2, unitPrice: 95, dietary: 'veg' },
      ],
    });
    await orderService.rejectOnlineOrder(rejected.id, 'Item unavailable');
    await expect(orderService.releaseOnlineOrderToKitchen(rejected.id)).rejects.toThrow(
      /Rejected or cancelled/
    );

    // Paid order cancelled -> preserves payment history & marks refund-required
    const paidOrder = await orderService.createOrder({
      customerName: 'Refund Guest',
      customerPhone: '+91 98222 55555',
      channel: 'online-pickup',
      items: [
        { foodItemId: 'food-10', name: 'Garlic Butter Naan', quantity: 2, unitPrice: 95, dietary: 'veg' },
      ],
    });
    await orderService.recordCustomerConfirmation(paidOrder.id, 'customer-confirmed');
    await orderService.approveOnlineOrder(paidOrder.id);
    await orderService.verifyOnlinePayment(paidOrder.id, {
      result: 'verified',
      verifiedAmount: paidOrder.totalAmount,
      actualBankRef: `BANK-REF-CANCEL-${Date.now()}`,
    });

    const cancelledPaid = await orderService.cancelOnlineOrder(
      paidOrder.id,
      'Customer unable to pick up'
    );
    expect(cancelledPaid.status).toBe('cancelled');
    expect(cancelledPaid.refundStatus).toBe('refund-required');
    expect(cancelledPaid.paymentSubmissions?.length).toBeGreaterThan(0);
    await expect(orderService.releaseOnlineOrderToKitchen(paidOrder.id)).rejects.toThrow(
      /Rejected or cancelled/
    );
  });

  it('does not count pending verification payments as collected revenue', async () => {
    const txns = await paymentService.getTransactions();
    const orders = await orderService.getOrders();
    const overview = calculatePaymentOverview(txns, orders);
    expect(overview.pendingUpiAmount).toBeGreaterThan(0);
    expect(overview.totalCollected).toBe(
      Number(
        (
          overview.cashCollected +
          overview.verifiedUpiCollected +
          overview.otherMethodsCollected
        ).toFixed(2)
      )
    );
  });
});
