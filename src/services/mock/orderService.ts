import { DEMO_ORDERS } from '@/data/demoData';
import {
  areAllItemsReady,
  calculateKitchenSummary,
  DEFAULT_KITCHEN_SETTINGS,
  getCompletionActionLabel,
  isValidKitchenTransition,
} from '@/features/kitchen/utils';
import {
  calculateOnlineOrderSummary,
  canReleaseOnlineOrderToKitchen,
  isOnlinePickupOrder,
} from '@/features/online-orders/utils';
import { calculatePosBill } from '@/features/pos/calculations';
import type {
  CreateOrderInput,
  CreatePosOrderInput,
  IOrderService,
  RecordPaymentSubmissionInput,
  VerifyOnlinePaymentInput,
} from '@/services/interfaces';
import type {
  ConfirmationHistoryEntry,
  CustomerConfirmationStatus,
  CustomerPaymentSubmission,
  HeldOrder,
  KitchenItemStatus,
  KitchenSettings,
  KotTicket,
  ManagerActionEntry,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PosReceipt,
} from '@/types';
import { allocateNextInvoiceNumber, mockPaymentService } from './otherServices';

function buildKotNumber(orderNumber: string): string {
  return `KOT-${orderNumber.replace(/^MH-/, '')}`;
}

let ordersStore: Order[] = DEMO_ORDERS.map((o) => ({
  ...o,
  kotNumber: o.kotNumber ?? buildKotNumber(o.orderNumber),
}));

  let kotStore: KotTicket[] = ordersStore
  .filter((o) => o.status !== 'cancelled' && (o.channel !== 'online-pickup' || Boolean(o.isReleasedToKitchen)))
  .map((o) => ({
    id: `kot-${o.id}`,
    kotNumber: o.kotNumber ?? buildKotNumber(o.orderNumber),
    orderId: o.id,
    orderNumber: o.orderNumber,
    channel: o.channel,
    tableNumber: o.tableNumber,
    customerName: o.customerName,
    guestCount: o.guestCount,
    items: o.items,
    notes: o.notes,
    createdAt: o.createdAt,
    reprintCount: 0,
  }));

let kitchenSettingsStore: KitchenSettings = { ...DEFAULT_KITCHEN_SETTINGS };
let heldOrdersStore: HeldOrder[] = [];
let orderSequence = 2044 + DEMO_ORDERS.length;

const delay = (ms = 80) => new Promise((resolve) => setTimeout(resolve, ms));

function buildReceiptFromOrder(order: Order): PosReceipt {
  const cgst = Number((order.gstAmount / 2).toFixed(2));
  const sgst = Number((order.gstAmount - cgst).toFixed(2));
  return {
    invoiceNumber: order.invoiceNumber ?? `INV-${order.orderNumber}`,
    orderNumber: order.orderNumber,
    createdAt: order.createdAt,
    channel: order.channel,
    tableNumber: order.tableNumber,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    items: order.items,
    subtotal: order.subtotal,
    discountAmount: order.discountAmount ?? 0,
    cgst,
    sgst,
    roundOff: order.roundOff ?? 0,
    totalAmount: order.totalAmount,
    paymentMethod: order.paymentMethod ?? 'Unpaid',
    paymentStatus: order.paymentStatus,
  };
}

function ensureKotForOrder(order: Order): KotTicket {
  const existing = kotStore.find((k) => k.orderId === order.id);
  if (existing) return existing;

  const created: KotTicket = {
    id: `kot-${order.id}`,
    kotNumber: order.kotNumber ?? buildKotNumber(order.orderNumber),
    orderId: order.id,
    orderNumber: order.orderNumber,
    channel: order.channel,
    tableNumber: order.tableNumber,
    customerName: order.customerName,
    guestCount: order.guestCount,
    items: order.items,
    notes: order.notes,
    createdAt: order.createdAt,
    reprintCount: 0,
  };
  kotStore = [created, ...kotStore];
  return created;
}

export const mockOrderService: IOrderService = {
  async getOrders() {
    await delay();
    return [...ordersStore];
  },

  async getOrderById(id: string) {
    await delay(60);
    return ordersStore.find((order) => order.id === id || order.orderNumber === id);
  },

  async updateOrderStatus(id: string, status: OrderStatus) {
    await delay(60);
    const index = ordersStore.findIndex((order) => order.id === id);
    if (index === -1) return undefined;
    const updated = { ...ordersStore[index], status };
    ordersStore = [
      ...ordersStore.slice(0, index),
      updated,
      ...ordersStore.slice(index + 1),
    ];
    return updated;
  },

  async verifyOrderUpi(id: string, verified: boolean) {
    await delay(60);
    const index = ordersStore.findIndex((order) => order.id === id);
    if (index === -1) return undefined;
    const updated: Order = {
      ...ordersStore[index],
      upiVerificationStatus: verified ? 'verified' : 'rejected',
      paymentStatus: verified ? 'paid' : 'pending',
    };
    ordersStore = [
      ...ordersStore.slice(0, index),
      updated,
      ...ordersStore.slice(index + 1),
    ];
    return updated;
  },

  async createOrder(input: CreateOrderInput) {
    await delay(100);
    const subtotal = input.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const gstAmount = Number((subtotal * 0.05).toFixed(2));
    const totalAmount = Number((subtotal + gstAmount).toFixed(2));
    orderSequence += 1;
    const orderNumber = `MH-${orderSequence}`;
    const kotNumber = buildKotNumber(orderNumber);

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderNumber,
      kotNumber,
      invoiceNumber: `INV-${orderNumber}`,
      customerId: 'cust-demo',
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      channel: input.channel,
      tableNumber: input.tableNumber,
      status: 'confirmed',
      items: input.items.map((item) => ({ ...item, kitchenStatus: item.kitchenStatus ?? 'pending' })),
      subtotal,
      gstAmount,
      totalAmount,
      paymentStatus: input.paymentMethod ? 'paid' : 'pending',
      paymentMethod: input.paymentMethod,
      createdAt: new Date().toISOString(),
      estimatedReadyAt: new Date(Date.now() + 20 * 60 * 1000).toISOString(),
      notes: input.notes,
    };

    ordersStore = [newOrder, ...ordersStore];
    ensureKotForOrder(newOrder);
    return newOrder;
  },

  async createPosOrder(input: CreatePosOrderInput) {
    await delay(100);

    if (input.idempotencyKey) {
      const existing = ordersStore.find((o) => o.idempotencyKey === input.idempotencyKey);
      if (existing) {
        return { order: existing, receipt: buildReceiptFromOrder(existing) };
      }
    }

    if (input.channel === 'dine-in' && !input.tableNumber?.trim()) {
      throw new Error('Table number is required for dine-in orders.');
    }
    if (input.items.length === 0) {
      throw new Error('Cannot create an order with an empty cart.');
    }

    const bill = calculatePosBill(input.items, input.discountType, input.discountValue);
    orderSequence += 1;
    const orderNumber = `MH-${orderSequence}`;
    const kotNumber = buildKotNumber(orderNumber);
    const invoiceNumber = allocateNextInvoiceNumber();

    const activeLegs = input.paymentLegs.filter((l) => l.amount > 0);
    const hasUpiLeg = activeLegs.some((l) => l.method === 'UPI (Demo)');
    const upiLeg = activeLegs.find((l) => l.method === 'UPI (Demo)');
    const immediatePaid = activeLegs
      .filter((l) => l.method !== 'UPI (Demo)')
      .reduce((s, l) => s + l.amount, 0);
    const totalAttempted = activeLegs.reduce((s, l) => s + l.amount, 0);

    let paymentStatus: PaymentStatus = 'pending';
    if (hasUpiLeg && immediatePaid === 0 && totalAttempted >= bill.finalPayable) {
      paymentStatus = 'pending-verification';
    } else if (immediatePaid >= bill.finalPayable) {
      paymentStatus = 'paid';
    } else if (totalAttempted > 0) {
      paymentStatus = hasUpiLeg ? 'pending-verification' : 'partially-paid';
    }

    let paymentMethod: PaymentMethod | undefined;
    if (activeLegs.length > 1) {
      paymentMethod = 'Split (Demo)';
    } else if (activeLegs.length === 1) {
      paymentMethod = activeLegs[0].method;
    }

    const newOrder: Order = {
      id: `ord-pos-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      orderNumber,
      kotNumber,
      invoiceNumber,
      customerId: 'cust-walkin',
      customerName: input.customerName.trim() || 'Walk-in Guest',
      customerPhone: input.customerPhone.trim() || '—',
      channel: input.channel,
      tableNumber: input.channel === 'dine-in' ? input.tableNumber?.trim() : undefined,
      guestCount: input.guestCount,
      status: 'confirmed',
      items: input.items.map((item) => ({ ...item, kitchenStatus: 'pending' })),
      subtotal: bill.subtotalAfterItemDiscounts,
      discountType: input.discountType,
      discountValue: input.discountValue,
      discountAmount: bill.orderDiscountAmount,
      gstAmount: bill.gstAmount,
      roundOff: bill.roundOff,
      totalAmount: bill.finalPayable,
      paidAmount: Number(immediatePaid.toFixed(2)),
      paymentStatus,
      paymentMethod,
      upiVerificationStatus: hasUpiLeg ? 'pending-manual-check' : 'not-applicable',
      submittedUtr: upiLeg?.reference,
      idempotencyKey: input.idempotencyKey,
      createdAt: new Date().toISOString(),
      estimatedReadyAt: new Date(Date.now() + 20 * 60 * 1000).toISOString(),
      notes: input.notes?.trim() || undefined,
    };

    ordersStore = [newOrder, ...ordersStore];
    ensureKotForOrder(newOrder);

    await mockPaymentService.registerPosBillingAndPayments(
      newOrder,
      bill.cgst,
      bill.sgst,
      activeLegs
    );

    return { order: newOrder, receipt: buildReceiptFromOrder(newOrder) };
  },

  async getPosOrders() {
    await delay(80);
    return ordersStore.filter((o) => o.channel !== 'online-pickup');
  },

  async getPosOrderById(id: string) {
    await delay(60);
    return ordersStore.find((o) => o.id === id || o.orderNumber === id);
  },

  async updatePosOrder(id: string, patch: Partial<Order>) {
    await delay(60);
    const idx = ordersStore.findIndex((o) => o.id === id);
    if (idx === -1) return undefined;
    const updated = { ...ordersStore[idx], ...patch };
    ordersStore = [
      ...ordersStore.slice(0, idx),
      updated,
      ...ordersStore.slice(idx + 1),
    ];
    return updated;
  },

  async holdOrder(input) {
    await delay(60);
    const held: HeldOrder = {
      ...input,
      id: `held-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      heldAt: new Date().toISOString(),
    };
    heldOrdersStore = [held, ...heldOrdersStore];
    return held;
  },

  async getHeldOrders() {
    await delay(50);
    return [...heldOrdersStore];
  },

  async resumeHeldOrder(id: string) {
    await delay(50);
    const found = heldOrdersStore.find((h) => h.id === id);
    if (!found) return undefined;
    heldOrdersStore = heldOrdersStore.filter((h) => h.id !== id);
    return found;
  },

  async deleteHeldOrder(id: string) {
    await delay(50);
    heldOrdersStore = heldOrdersStore.filter((h) => h.id !== id);
  },

  async generatePosReceipt(orderId: string) {
    await delay(50);
    const found = ordersStore.find((o) => o.id === orderId || o.orderNumber === orderId);
    return found ? buildReceiptFromOrder(found) : undefined;
  },

  async getPosOrderHistory() {
    await delay(80);
    return ordersStore.filter((o) => o.channel !== 'online-pickup');
  },

  // Kitchen & KOT operations
  async getKitchenOrders() {
    await delay(80);
    return ordersStore
      .filter(
        (o) =>
          o.status !== 'cancelled' &&
          (o.channel !== 'online-pickup' || Boolean(o.isReleasedToKitchen))
      )
      .map((o) => ({
        ...o,
        kotNumber: o.kotNumber ?? buildKotNumber(o.orderNumber),
      }));
  },

  async getKitchenOrderById(id: string) {
    await delay(50);
    const found = ordersStore.find((o) => o.id === id || o.orderNumber === id);
    if (!found) return undefined;
    return {
      ...found,
      kotNumber: found.kotNumber ?? buildKotNumber(found.orderNumber),
    };
  },

  async getKitchenSummary(nowMs = Date.now()) {
    await delay(50);
    return calculateKitchenSummary(ordersStore, kitchenSettingsStore, nowMs);
  },

  async updateKitchenOrderStatus(id: string, nextStatus: OrderStatus) {
    await delay(60);
    const idx = ordersStore.findIndex((o) => o.id === id);
    if (idx === -1) {
      throw new Error('Kitchen order not found.');
    }
    const current = ordersStore[idx];

    if (!isValidKitchenTransition(current.status, nextStatus)) {
      throw new Error(
        `Invalid kitchen status transition from "${current.status}" to "${nextStatus}".`
      );
    }

    if (nextStatus === 'ready' && !areAllItemsReady(current)) {
      throw new Error(
        'All items must be marked Ready before marking the entire order Ready.'
      );
    }

    const updatedItems =
      nextStatus === 'ready' || nextStatus === 'completed'
        ? current.items.map((item) => ({ ...item, kitchenStatus: 'ready' as KitchenItemStatus }))
        : current.items;

    const updated: Order = {
      ...current,
      status: nextStatus,
      completionLabel:
        nextStatus === 'completed' ? getCompletionActionLabel(current.channel) : current.completionLabel,
      items: updatedItems,
    };

    ordersStore = [
      ...ordersStore.slice(0, idx),
      updated,
      ...ordersStore.slice(idx + 1),
    ];

    // Sync KOT item view without creating a duplicate KOT
    kotStore = kotStore.map((k) => (k.orderId === id ? { ...k, items: updatedItems } : k));

    return updated;
  },

  async updateKitchenItemStatus(orderId: string, itemIndex: number, status: KitchenItemStatus) {
    await delay(50);
    const idx = ordersStore.findIndex((o) => o.id === orderId);
    if (idx === -1) {
      throw new Error('Kitchen order not found.');
    }
    const current = ordersStore[idx];
    if (current.status === 'completed' || current.status === 'cancelled') {
      throw new Error('Cannot update item preparation status on a completed or cancelled order.');
    }
    if (itemIndex < 0 || itemIndex >= current.items.length) {
      throw new Error('Invalid order item index.');
    }

    const updatedItems = current.items.map((item, i) =>
      i === itemIndex ? { ...item, kitchenStatus: status } : item
    );

    const updated: Order = {
      ...current,
      items: updatedItems,
    };

    ordersStore = [
      ...ordersStore.slice(0, idx),
      updated,
      ...ordersStore.slice(idx + 1),
    ];

    kotStore = kotStore.map((k) => (k.orderId === orderId ? { ...k, items: updatedItems } : k));
    return updated;
  },

  async getKotByOrderId(orderId: string) {
    await delay(50);
    const existing = kotStore.find((k) => k.orderId === orderId);
    if (existing) return existing;
    const order = ordersStore.find((o) => o.id === orderId);
    return order ? ensureKotForOrder(order) : undefined;
  },

  async generateKot(orderId: string, isReprint = false) {
    await delay(50);
    const order = ordersStore.find((o) => o.id === orderId);
    if (!order) {
      throw new Error('Order not found for KOT generation.');
    }
    if (order.channel === 'online-pickup' && !order.isReleasedToKitchen) {
      throw new Error(
        'Online pickup order cannot generate a KOT until confirmation, approval, and payment verification are complete.'
      );
    }
    const kot = ensureKotForOrder(order);
    if (isReprint) {
      const updatedKot: KotTicket = { ...kot, reprintCount: kot.reprintCount + 1 };
      kotStore = kotStore.map((k) => (k.id === kot.id ? updatedKot : k));
      return updatedKot;
    }
    return kot;
  },

  async getKotHistory() {
    await delay(60);
    return [...kotStore];
  },

  async getKitchenSettings() {
    await delay(40);
    return { ...kitchenSettingsStore };
  },

  async updateKitchenSettings(patch: Partial<KitchenSettings>) {
    await delay(40);
    kitchenSettingsStore = {
      normalMaxMinutes:
        patch.normalMaxMinutes !== undefined
          ? Math.max(1, patch.normalMaxMinutes)
          : kitchenSettingsStore.normalMaxMinutes,
      delayedMaxMinutes:
        patch.delayedMaxMinutes !== undefined
          ? Math.max(2, patch.delayedMaxMinutes)
          : kitchenSettingsStore.delayedMaxMinutes,
    };
    return { ...kitchenSettingsStore };
  },

  // Online Order Management operations (F6)
  async getOnlineOrders() {
    await delay(80);
    return ordersStore.filter(isOnlinePickupOrder);
  },

  async getOnlineOrderById(id: string) {
    await delay(50);
    return ordersStore.find(
      (o) => isOnlinePickupOrder(o) && (o.id === id || o.orderNumber === id)
    );
  },

  async getOnlineOrderSummary() {
    await delay(50);
    return calculateOnlineOrderSummary(ordersStore);
  },

  async recordCustomerConfirmation(
    id: string,
    status: CustomerConfirmationStatus,
    note?: string
  ) {
    await delay(60);
    const idx = ordersStore.findIndex((o) => o.id === id && isOnlinePickupOrder(o));
    if (idx === -1) throw new Error('Online order not found.');
    const current = ordersStore[idx];
    if (current.status === 'cancelled' || current.status === 'completed') {
      throw new Error('Cannot update confirmation on a cancelled or completed order.');
    }

    const nowIso = new Date().toISOString();
    const confEntry: ConfirmationHistoryEntry = {
      id: `ch-${Date.now()}`,
      status,
      note: note?.trim() || undefined,
      timestamp: nowIso,
      recordedBy: 'Manager',
    };
    const actionEntry: ManagerActionEntry = {
      id: `ah-${Date.now()}`,
      action: `Customer Confirmation: ${status.replace('-', ' ')}`,
      note: note?.trim() || undefined,
      timestamp: nowIso,
      actor: 'Manager',
    };

    const isCustCancel = status === 'customer-cancelled';
    const updated: Order = {
      ...current,
      customerConfirmationStatus: status,
      status: isCustCancel ? 'cancelled' : current.status,
      cancellationReason: isCustCancel ? note?.trim() || 'Customer requested cancellation' : current.cancellationReason,
      refundStatus:
        isCustCancel && current.paymentStatus === 'paid'
          ? 'refund-required'
          : current.refundStatus,
      confirmationHistory: [...(current.confirmationHistory ?? []), confEntry],
      actionHistory: [...(current.actionHistory ?? []), actionEntry],
    };

    ordersStore = [...ordersStore.slice(0, idx), updated, ...ordersStore.slice(idx + 1)];
    if (isCustCancel) {
      mockPaymentService.markOrderCancelled(updated.orderNumber);
    }
    return updated;
  },

  async approveOnlineOrder(id: string, note?: string) {
    await delay(60);
    const idx = ordersStore.findIndex((o) => o.id === id && isOnlinePickupOrder(o));
    if (idx === -1) throw new Error('Online order not found.');
    const current = ordersStore[idx];

    if (current.status === 'cancelled') {
      throw new Error('Cancelled orders cannot be approved.');
    }
    if (current.customerConfirmationStatus !== 'customer-confirmed') {
      throw new Error('Customer must be confirmed before manager approval.');
    }

    const nowIso = new Date().toISOString();
    const actionEntry: ManagerActionEntry = {
      id: `ah-${Date.now()}`,
      action: 'Manager Approved Order',
      note: note?.trim() || undefined,
      timestamp: nowIso,
      actor: 'Manager',
    };

    const updated: Order = {
      ...current,
      managerApprovalStatus: 'approved',
      actionHistory: [...(current.actionHistory ?? []), actionEntry],
    };

    ordersStore = [...ordersStore.slice(0, idx), updated, ...ordersStore.slice(idx + 1)];
    return updated;
  },

  async rejectOnlineOrder(id: string, reason: string) {
    await delay(60);
    if (!reason.trim()) throw new Error('Rejection reason is required.');
    const idx = ordersStore.findIndex((o) => o.id === id && isOnlinePickupOrder(o));
    if (idx === -1) throw new Error('Online order not found.');
    const current = ordersStore[idx];
    if (current.status === 'completed') {
      throw new Error('Completed orders cannot be rejected.');
    }

    const nowIso = new Date().toISOString();
    const actionEntry: ManagerActionEntry = {
      id: `ah-${Date.now()}`,
      action: 'Order Rejected',
      note: reason.trim(),
      timestamp: nowIso,
      actor: 'Manager',
    };

    const updated: Order = {
      ...current,
      customerConfirmationStatus: 'rejected',
      managerApprovalStatus: 'rejected',
      status: 'cancelled',
      cancellationReason: reason.trim(),
      refundStatus: current.paymentStatus === 'paid' ? 'refund-required' : 'not-required',
      actionHistory: [...(current.actionHistory ?? []), actionEntry],
    };

    ordersStore = [...ordersStore.slice(0, idx), updated, ...ordersStore.slice(idx + 1)];
    mockPaymentService.markOrderCancelled(updated.orderNumber);
    return updated;
  },

  async recordCustomerPaymentSubmission(id: string, input: RecordPaymentSubmissionInput) {
    await delay(60);
    const utr = input.utrReference.trim();
    if (!utr) throw new Error('UTR / transaction reference is required.');
    if (!Number.isFinite(input.submittedAmount) || input.submittedAmount <= 0) {
      throw new Error('Submitted amount must be greater than zero.');
    }

    const idx = ordersStore.findIndex((o) => o.id === id && isOnlinePickupOrder(o));
    if (idx === -1) throw new Error('Online order not found.');
    const current = ordersStore[idx];

    if (current.status === 'cancelled') {
      throw new Error('Cannot record payment submission on a cancelled order.');
    }
    if (current.upiVerificationStatus === 'verified' && current.paymentStatus === 'paid') {
      throw new Error('Payment for this order is already verified and paid.');
    }

    // Prevent duplicate UTR submission across orders without deleting original records
    const duplicateUtr = ordersStore.some(
      (o) =>
        (o.submittedUtr && o.submittedUtr.toLowerCase() === utr.toLowerCase()) ||
        (o.paymentSubmissions ?? []).some(
          (ps) => ps.utrReference.toLowerCase() === utr.toLowerCase()
        )
    );
    if (duplicateUtr) {
      throw new Error(`Duplicate UTR reference "${utr}" has already been recorded.`);
    }

    const nowIso = new Date().toISOString();
    const submission: CustomerPaymentSubmission = {
      id: `ps-${Date.now()}`,
      method: 'UPI',
      utrReference: utr,
      submittedAmount: Number(input.submittedAmount.toFixed(2)),
      submittedAt: nowIso,
      screenshotFilename: input.screenshotFilename?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
      status: 'pending-verification',
    };

    const actionEntry: ManagerActionEntry = {
      id: `ah-${Date.now()}`,
      action: 'Customer Payment Submission Recorded (Pending Verification)',
      note: `UTR: ${utr} • ₹${submission.submittedAmount}`,
      timestamp: nowIso,
      actor: 'Manager',
    };

    const updated: Order = {
      ...current,
      paymentMethod: 'UPI (Demo)',
      paymentStatus: 'pending-verification',
      upiVerificationStatus: 'pending-manual-check',
      submittedUtr: utr,
      paymentSubmissions: [...(current.paymentSubmissions ?? []), submission],
      actionHistory: [...(current.actionHistory ?? []), actionEntry],
    };

    ordersStore = [...ordersStore.slice(0, idx), updated, ...ordersStore.slice(idx + 1)];
    return updated;
  },

  async verifyOnlinePayment(id: string, input: VerifyOnlinePaymentInput) {
    await delay(80);
    const bankRef = input.actualBankRef.trim();
    if (!bankRef) throw new Error('Actual bank/UPI reference is required.');

    const idx = ordersStore.findIndex((o) => o.id === id && isOnlinePickupOrder(o));
    if (idx === -1) throw new Error('Online order not found.');
    const current = ordersStore[idx];

    if (current.status === 'cancelled') {
      throw new Error('Cannot verify payment for a cancelled order.');
    }
    if (current.upiVerificationStatus === 'verified' && current.paymentStatus === 'paid') {
      throw new Error('Payment for this order has already been verified.');
    }

    if (input.result === 'verified') {
      if (Number(input.verifiedAmount.toFixed(2)) !== Number(current.totalAmount.toFixed(2))) {
        throw new Error(
          `Verified amount (₹${input.verifiedAmount}) does not match order payable amount (₹${current.totalAmount}). Order remains blocked.`
        );
      }

      // Prevent same bank reference from being verified against multiple orders
      const refUsedElsewhere = ordersStore.some(
        (o) =>
          o.id !== id &&
          (o.paymentSubmissions ?? []).some(
            (ps) =>
              ps.status === 'verified' &&
              ps.actualBankRef?.toLowerCase() === bankRef.toLowerCase()
          )
      );
      if (refUsedElsewhere) {
        throw new Error(`Transaction reference "${bankRef}" has already been verified on another order.`);
      }
    }

    const nowIso = new Date().toISOString();
    const submissions = [...(current.paymentSubmissions ?? [])];
    if (submissions.length > 0) {
      const lastIdx = submissions.length - 1;
      submissions[lastIdx] = {
        ...submissions[lastIdx],
        status: input.result,
        verifiedAmount: input.verifiedAmount,
        actualBankRef: bankRef,
        verificationNote: input.note?.trim() || undefined,
        verifiedAt: nowIso,
      };
    } else {
      submissions.push({
        id: `ps-${Date.now()}`,
        method: 'UPI',
        utrReference: current.submittedUtr ?? bankRef,
        submittedAmount: input.verifiedAmount,
        submittedAt: nowIso,
        status: input.result,
        verifiedAmount: input.verifiedAmount,
        actualBankRef: bankRef,
        verificationNote: input.note?.trim() || undefined,
        verifiedAt: nowIso,
      });
    }

    const actionEntry: ManagerActionEntry = {
      id: `ah-${Date.now()}`,
      action:
        input.result === 'verified'
          ? 'Manual UPI Payment Verified'
          : 'Manual UPI Payment Rejected',
      note: `Ref: ${bankRef} • ₹${input.verifiedAmount}${input.note ? ` • ${input.note}` : ''}`,
      timestamp: nowIso,
      actor: 'Manager',
    };

    const updated: Order = {
      ...current,
      upiVerificationStatus: input.result,
      paymentStatus: input.result === 'verified' ? 'paid' : 'pending',
      paidAmount: input.result === 'verified' ? current.totalAmount : current.paidAmount,
      paymentSubmissions: submissions,
      actionHistory: [...(current.actionHistory ?? []), actionEntry],
    };

    ordersStore = [...ordersStore.slice(0, idx), updated, ...ordersStore.slice(idx + 1)];

    if (input.result === 'verified') {
      const cgst = Number((updated.gstAmount / 2).toFixed(2));
      const sgst = Number((updated.gstAmount - cgst).toFixed(2));
      await mockPaymentService.registerPosBillingAndPayments(updated, cgst, sgst, [
        { method: 'UPI (Demo)', amount: updated.totalAmount, reference: bankRef },
      ]);
    }

    return updated;
  },

  async getPaymentVerificationHistory(id: string) {
    await delay(40);
    const found = ordersStore.find((o) => o.id === id && isOnlinePickupOrder(o));
    return found?.paymentSubmissions ?? [];
  },

  async releaseOnlineOrderToKitchen(id: string) {
    await delay(80);
    const idx = ordersStore.findIndex((o) => o.id === id && isOnlinePickupOrder(o));
    if (idx === -1) throw new Error('Online order not found.');
    const current = ordersStore[idx];

    const gate = canReleaseOnlineOrderToKitchen(current);
    if (!gate.allowed) {
      throw new Error(gate.reason ?? 'Kitchen release gate requirements not met.');
    }

    const nowIso = new Date().toISOString();
    const kotNumber = current.kotNumber ?? buildKotNumber(current.orderNumber);
    const actionEntry: ManagerActionEntry = {
      id: `ah-${Date.now()}`,
      action: `Released to Kitchen (${kotNumber})`,
      timestamp: nowIso,
      actor: 'Manager',
    };

    const updated: Order = {
      ...current,
      kotNumber,
      status: 'confirmed',
      isReleasedToKitchen: true,
      releasedToKitchenAt: nowIso,
      items: current.items.map((item) => ({ ...item, kitchenStatus: item.kitchenStatus ?? 'pending' })),
      actionHistory: [...(current.actionHistory ?? []), actionEntry],
    };

    ordersStore = [...ordersStore.slice(0, idx), updated, ...ordersStore.slice(idx + 1)];
    const kot = ensureKotForOrder(updated);
    return { order: updated, kot };
  },

  async cancelOnlineOrder(id: string, reason: string) {
    await delay(60);
    if (!reason.trim()) throw new Error('Cancellation reason is required.');
    const idx = ordersStore.findIndex((o) => o.id === id && isOnlinePickupOrder(o));
    if (idx === -1) throw new Error('Online order not found.');
    const current = ordersStore[idx];
    if (current.status === 'completed') {
      throw new Error('Completed orders cannot be cancelled.');
    }

    const nowIso = new Date().toISOString();
    const actionEntry: ManagerActionEntry = {
      id: `ah-${Date.now()}`,
      action: 'Order Cancelled by Manager',
      note: reason.trim(),
      timestamp: nowIso,
      actor: 'Manager',
    };

    const updated: Order = {
      ...current,
      status: 'cancelled',
      isReleasedToKitchen: false,
      cancellationReason: reason.trim(),
      refundStatus: current.paymentStatus === 'paid' ? 'refund-required' : 'not-required',
      actionHistory: [...(current.actionHistory ?? []), actionEntry],
    };

    ordersStore = [...ordersStore.slice(0, idx), updated, ...ordersStore.slice(idx + 1)];
    mockPaymentService.markOrderCancelled(updated.orderNumber);
    return updated;
  },

  async recordOnlineOrderCollection(id: string) {
    await delay(60);
    const idx = ordersStore.findIndex((o) => o.id === id && isOnlinePickupOrder(o));
    if (idx === -1) throw new Error('Online order not found.');
    const current = ordersStore[idx];

    if (current.status !== 'ready') {
      throw new Error('Order can only be marked Collected after Kitchen marks it Ready.');
    }

    const nowIso = new Date().toISOString();
    const actionEntry: ManagerActionEntry = {
      id: `ah-${Date.now()}`,
      action: 'Order Collected by Customer',
      timestamp: nowIso,
      actor: 'Manager',
    };

    const updated: Order = {
      ...current,
      status: 'completed',
      completionLabel: 'Collected',
      items: current.items.map((item) => ({ ...item, kitchenStatus: 'ready' })),
      actionHistory: [...(current.actionHistory ?? []), actionEntry],
    };

    ordersStore = [...ordersStore.slice(0, idx), updated, ...ordersStore.slice(idx + 1)];
    return updated;
  },

  async getOnlineOrderHistory() {
    await delay(80);
    return ordersStore.filter(isOnlinePickupOrder);
  },
};
