import type { OrderItem, PosPaymentLeg } from '@/types';

export interface PosBillBreakdown {
  baseItemsTotal: number;
  variantsAndAddOnsTotal: number;
  itemDiscountsTotal: number;
  subtotalAfterItemDiscounts: number;
  orderDiscountAmount: number;
  taxableAmount: number;
  gstAmount: number;
  cgst: number;
  sgst: number;
  rawTotal: number;
  roundOff: number;
  finalPayable: number;
}

export function getEffectiveUnitPrice(item: OrderItem): number {
  const variantExtra = item.selectedVariant?.additionalPrice ?? 0;
  const addOnsExtra = (item.selectedAddOns ?? []).reduce((s, a) => s + a.additionalPrice, 0);
  return Number((item.unitPrice + variantExtra + addOnsExtra).toFixed(2));
}

export function getLineItemSubtotal(item: OrderItem): number {
  const gross = getEffectiveUnitPrice(item) * item.quantity;
  const discount = Math.min(gross, Math.max(0, item.itemDiscount ?? 0));
  return Number((gross - discount).toFixed(2));
}

export function calculatePosBill(
  items: OrderItem[],
  discountType: 'percent' | 'fixed' = 'percent',
  discountValue = 0
): PosBillBreakdown {
  if (items.length === 0) {
    return {
      baseItemsTotal: 0,
      variantsAndAddOnsTotal: 0,
      itemDiscountsTotal: 0,
      subtotalAfterItemDiscounts: 0,
      orderDiscountAmount: 0,
      taxableAmount: 0,
      gstAmount: 0,
      cgst: 0,
      sgst: 0,
      rawTotal: 0,
      roundOff: 0,
      finalPayable: 0,
    };
  }

  let baseItemsTotal = 0;
  let variantsAndAddOnsTotal = 0;
  let itemDiscountsTotal = 0;

  const lineNetTotals = items.map((item) => {
    const base = item.unitPrice * item.quantity;
    const extraPerUnit =
      (item.selectedVariant?.additionalPrice ?? 0) +
      (item.selectedAddOns ?? []).reduce((s, a) => s + a.additionalPrice, 0);
    const extras = extraPerUnit * item.quantity;
    const gross = base + extras;
    const disc = Math.min(gross, Math.max(0, item.itemDiscount ?? 0));
    baseItemsTotal += base;
    variantsAndAddOnsTotal += extras;
    itemDiscountsTotal += disc;
    return {
      net: gross - disc,
      gstPercent: item.gstPercent ?? 5,
    };
  });

  const subtotalAfterItemDiscounts = Number(
    (baseItemsTotal + variantsAndAddOnsTotal - itemDiscountsTotal).toFixed(2)
  );

  let orderDiscountAmount = 0;
  if (discountValue > 0 && subtotalAfterItemDiscounts > 0) {
    if (discountType === 'percent') {
      const clampedPct = Math.min(100, Math.max(0, discountValue));
      orderDiscountAmount = Number(((subtotalAfterItemDiscounts * clampedPct) / 100).toFixed(2));
    } else {
      orderDiscountAmount = Number(
        Math.min(subtotalAfterItemDiscounts, Math.max(0, discountValue)).toFixed(2)
      );
    }
  }

  const taxableAmount = Number((subtotalAfterItemDiscounts - orderDiscountAmount).toFixed(2));
  const discountRatio =
    subtotalAfterItemDiscounts > 0 ? taxableAmount / subtotalAfterItemDiscounts : 0;

  // Compute GST per item proportionally on post-discount taxable value (no duplicate GST)
  const gstAmount = Number(
    lineNetTotals
      .reduce((sum, line) => sum + (line.net * discountRatio * line.gstPercent) / 100, 0)
      .toFixed(2)
  );

  const cgst = Number((gstAmount / 2).toFixed(2));
  const sgst = Number((gstAmount - cgst).toFixed(2));
  const rawTotal = Number((taxableAmount + gstAmount).toFixed(2));
  const finalPayable = Math.round(rawTotal);
  const roundOff = Number((finalPayable - rawTotal).toFixed(2));

  return {
    baseItemsTotal: Number(baseItemsTotal.toFixed(2)),
    variantsAndAddOnsTotal: Number(variantsAndAddOnsTotal.toFixed(2)),
    itemDiscountsTotal: Number(itemDiscountsTotal.toFixed(2)),
    subtotalAfterItemDiscounts,
    orderDiscountAmount,
    taxableAmount,
    gstAmount,
    cgst,
    sgst,
    rawTotal,
    roundOff,
    finalPayable,
  };
}

export function calculateCashChange(finalPayable: number, cashReceived: number): {
  changeToReturn: number;
  isSufficient: boolean;
} {
  const received = Math.max(0, cashReceived);
  return {
    changeToReturn: Number(Math.max(0, received - finalPayable).toFixed(2)),
    isSufficient: received >= finalPayable,
  };
}

export function validateSplitPayment(
  finalPayable: number,
  legs: PosPaymentLeg[]
): {
  totalPaid: number;
  remaining: number;
  isOverpaid: boolean;
  valid: boolean;
} {
  const totalPaid = Number(
    legs.reduce((sum, l) => sum + Math.max(0, l.amount), 0).toFixed(2)
  );
  const isOverpaid = totalPaid > finalPayable;
  const remaining = Number(Math.max(0, finalPayable - totalPaid).toFixed(2));
  const hasPositiveLeg = legs.some((l) => l.amount > 0);
  return {
    totalPaid,
    remaining,
    isOverpaid,
    valid: hasPositiveLeg && !isOverpaid && totalPaid <= finalPayable,
  };
}
