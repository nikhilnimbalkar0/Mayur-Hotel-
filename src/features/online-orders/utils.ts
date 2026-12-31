import type { OnlineOrderSummary, Order } from '@/types';

export type OnlineOrderTab =
  | 'new-requests'
  | 'confirmation'
  | 'payment'
  | 'kitchen-collection'
  | 'completed'
  | 'rejected-cancelled'
  | 'all';

export function isOnlinePickupOrder(order: Order): boolean {
  return order.channel === 'online-pickup';
}

export function canReleaseOnlineOrderToKitchen(order: Order): {
  allowed: boolean;
  reason?: string;
} {
  if (order.channel !== 'online-pickup') {
    return { allowed: false, reason: 'Only online pickup orders use the online release gate.' };
  }
  if (order.status === 'cancelled' || order.managerApprovalStatus === 'rejected') {
    return { allowed: false, reason: 'Rejected or cancelled orders cannot be released to Kitchen.' };
  }
  if (order.isReleasedToKitchen) {
    return { allowed: false, reason: 'Order has already been released to Kitchen.' };
  }
  if (order.customerConfirmationStatus !== 'customer-confirmed') {
    return { allowed: false, reason: 'Customer phone confirmation must be recorded first.' };
  }
  if (order.managerApprovalStatus !== 'approved') {
    return { allowed: false, reason: 'Manager order approval is required before release.' };
  }
  if (order.upiVerificationStatus !== 'verified' || order.paymentStatus !== 'paid') {
    return {
      allowed: false,
      reason: 'Full payment must be manually verified by the manager before Kitchen release.',
    };
  }
  return { allowed: true };
}

export function calculateOnlineOrderSummary(orders: Order[]): OnlineOrderSummary {
  const online = orders.filter(isOnlinePickupOrder);

  let newRequests = 0;
  let awaitingConfirmation = 0;
  let confirmed = 0;
  let awaitingPayment = 0;
  let pendingVerification = 0;
  let paidApproved = 0;
  let preparing = 0;
  let readyForCollection = 0;
  let rejectedCancelled = 0;

  for (const o of online) {
    if (o.status === 'cancelled' || o.managerApprovalStatus === 'rejected') {
      rejectedCancelled += 1;
      continue;
    }

    const conf = o.customerConfirmationStatus ?? 'new-request';
    if (conf === 'new-request') newRequests += 1;
    if (conf === 'new-request' || conf === 'calling-customer' || conf === 'customer-unreachable') {
      awaitingConfirmation += 1;
    }
    if (conf === 'customer-confirmed') confirmed += 1;

    if (o.managerApprovalStatus === 'approved' && o.paymentStatus !== 'paid') {
      if (o.upiVerificationStatus === 'pending-manual-check') {
        pendingVerification += 1;
      } else {
        awaitingPayment += 1;
      }
    }

    if (o.managerApprovalStatus === 'approved' && o.upiVerificationStatus === 'verified' && o.paymentStatus === 'paid') {
      paidApproved += 1;
    }

    if (o.isReleasedToKitchen && o.status === 'preparing') preparing += 1;
    if (o.isReleasedToKitchen && o.status === 'ready') readyForCollection += 1;
  }

  return {
    newRequests,
    awaitingConfirmation,
    confirmed,
    awaitingPayment,
    pendingVerification,
    paidApproved,
    preparing,
    readyForCollection,
    rejectedCancelled,
  };
}

export function filterOnlineOrders(
  orders: Order[],
  tab: OnlineOrderTab,
  search: string
): Order[] {
  const q = search.trim().toLowerCase();

  return orders
    .filter(isOnlinePickupOrder)
    .filter((o) => {
      if (q) {
        const match =
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerPhone.toLowerCase().includes(q) ||
          (o.submittedUtr ?? '').toLowerCase().includes(q);
        if (!match) return false;
      }

      if (tab === 'all') return true;
      if (tab === 'rejected-cancelled') {
        return o.status === 'cancelled' || o.managerApprovalStatus === 'rejected';
      }
      if (o.status === 'cancelled' || o.managerApprovalStatus === 'rejected') {
        return false;
      }
      if (tab === 'completed') return o.status === 'completed';
      if (o.status === 'completed') return false;

      const conf = o.customerConfirmationStatus ?? 'new-request';
      if (tab === 'new-requests') return conf === 'new-request' && !o.isReleasedToKitchen;
      if (tab === 'confirmation') {
        return (
          conf === 'new-request' ||
          conf === 'calling-customer' ||
          conf === 'customer-unreachable' ||
          (conf === 'customer-confirmed' && o.managerApprovalStatus !== 'approved')
        );
      }
      if (tab === 'payment') {
        return o.managerApprovalStatus === 'approved' && !o.isReleasedToKitchen;
      }
      if (tab === 'kitchen-collection') {
        return Boolean(o.isReleasedToKitchen);
      }
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function hasValidUpiConfig(vpa?: string, payeeName?: string): boolean {
  return Boolean(vpa?.trim() && payeeName?.trim());
}
