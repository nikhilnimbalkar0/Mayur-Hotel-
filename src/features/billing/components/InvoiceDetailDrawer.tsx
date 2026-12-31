import { Printer } from 'lucide-react';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { getLineItemSubtotal } from '@/features/pos/calculations';
import { useHotelSettingsStore } from '@/stores/useHotelSettingsStore';
import type { Invoice, Order, PaymentTransaction } from '@/types';
import { formatDateTime, formatINR } from '@/utils/format';

interface InvoiceDetailDrawerProps {
  invoice: Invoice | null;
  order: Order | null;
  transactions: PaymentTransaction[];
  onClose: () => void;
  onRecordPayment: (inv: Invoice) => void;
}

export function InvoiceDetailDrawer({
  invoice,
  order,
  transactions,
  onClose,
  onRecordPayment,
}: InvoiceDetailDrawerProps) {
  const settings = useHotelSettingsStore();

  return (
    <Dialog open={!!invoice} onOpenChange={(o) => !o && onClose()}>
      <DialogContent side="right" className="max-w-xl space-y-4">
        {invoice && (
          <>
            <DialogHeader>
              <DialogTitle>Tax Invoice {invoice.invoiceNumber}</DialogTitle>
              <DialogDescription>
                Order {invoice.orderNumber} • {formatDateTime(invoice.date)}
              </DialogDescription>
            </DialogHeader>

            <div className="kot-print-area space-y-4 rounded-xl border border-[#E7E5E4] bg-[#FAF8F5] p-4 text-xs">
              <div className="text-center border-b border-dashed border-[#D6D3D1] pb-3">
                <p className="font-display text-base font-semibold text-[#1C1917]">
                  {settings.hotelName}
                </p>
                <p className="text-[11px] text-[#57534E]">{settings.address}</p>
                <p className="text-[11px] text-[#57534E]">
                  {settings.phone} • GSTIN: {settings.gstin}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-1 text-[11px] text-[#57534E]">
                <span>Invoice: <strong className="text-[#1C1917]">{invoice.invoiceNumber}</strong></span>
                <span className="text-right">Order: <strong className="text-[#1C1917]">{invoice.orderNumber}</strong></span>
                <span>Customer: <strong className="text-[#1C1917]">{invoice.customerName}</strong></span>
                <span className="text-right capitalize">
                  Type: <strong className="text-[#1C1917]">{(invoice.orderType ?? 'dine-in').replace('-', ' ')}</strong>
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <StatusBadge status={invoice.status} />
                {invoice.refundStatus && invoice.refundStatus !== 'not-required' && (
                  <StatusBadge status={invoice.refundStatus} />
                )}
              </div>

              {order && order.items.length > 0 && (
                <div className="divide-y divide-[#E7E5E4] border-y border-dashed border-[#D6D3D1] py-2">
                  {order.items.map((item, idx) => (
                    <div key={`${item.foodItemId}-${idx}`} className="flex justify-between py-1.5">
                      <div>
                        <p className="font-medium text-[#1C1917]">
                          {item.quantity}x {item.name}
                          {item.selectedVariant ? ` (${item.selectedVariant.name})` : ''}
                        </p>
                        {item.selectedAddOns && item.selectedAddOns.length > 0 && (
                          <p className="text-[10px] text-[#78716C]">
                            + {item.selectedAddOns.map((a) => a.name).join(', ')}
                          </p>
                        )}
                      </div>
                      <span className="font-medium tabular-nums">
                        {formatINR(getLineItemSubtotal(item), true)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between text-[#57534E]">
                  <span>Taxable Subtotal</span>
                  <span className="tabular-nums">{formatINR(invoice.subtotal, true)}</span>
                </div>
                {(invoice.discountAmount ?? 0) > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Order Discount</span>
                    <span className="tabular-nums">-{formatINR(invoice.discountAmount ?? 0, true)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#57534E]">
                  <span>CGST (2.5%)</span>
                  <span className="tabular-nums">{formatINR(invoice.cgst, true)}</span>
                </div>
                <div className="flex justify-between text-[#57534E]">
                  <span>SGST (2.5%)</span>
                  <span className="tabular-nums">{formatINR(invoice.sgst, true)}</span>
                </div>
                {(invoice.roundOff ?? 0) !== 0 && (
                  <div className="flex justify-between text-[#57534E]">
                    <span>Round Off</span>
                    <span className="tabular-nums">{formatINR(invoice.roundOff ?? 0, true)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-[#D6D3D1] pt-1.5 text-sm font-bold text-[#1C1917]">
                  <span>Grand Total</span>
                  <span className="tabular-nums">{formatINR(invoice.totalAmount, true)}</span>
                </div>
                <div className="flex justify-between text-emerald-800 font-medium">
                  <span>Amount Paid (Verified)</span>
                  <span className="tabular-nums">{formatINR(invoice.amountPaid ?? 0, true)}</span>
                </div>
                <div className="flex justify-between text-[#9A3412] font-semibold">
                  <span>Balance Due</span>
                  <span className="tabular-nums">{formatINR(invoice.balanceDue ?? 0, true)}</span>
                </div>
              </div>

              {order?.cancellationReason && (
                <div className="rounded border border-red-200 bg-red-50 p-2 text-red-900">
                  Cancelled: {order.cancellationReason}
                </div>
              )}

              <div className="space-y-1.5 border-t border-dashed border-[#D6D3D1] pt-2">
                <p className="font-semibold text-[#1C1917]">Payment History ({transactions.length})</p>
                {transactions.length === 0 ? (
                  <p className="text-[#78716C]">No payment transactions recorded yet.</p>
                ) : (
                  transactions.map((t) => (
                    <div key={t.id} className="flex items-center justify-between text-[11px]">
                      <div>
                        <span className="font-mono font-medium">{t.transactionRef}</span> • {t.method}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold tabular-nums">{formatINR(t.amount, true)}</span>
                        <Badge
                          variant={
                            t.upiVerificationStatus === 'pending-manual-check'
                              ? 'warning'
                              : t.status === 'paid'
                                ? 'success'
                                : 'default'
                          }
                          className="text-[9px]"
                        >
                          {t.upiVerificationStatus === 'pending-manual-check' ? 'Pending UPI' : t.status}
                        </Badge>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              {!invoice.isCancelled && (invoice.balanceDue ?? 0) > 0 && (
                <Button
                  size="sm"
                  onClick={() => {
                    onClose();
                    onRecordPayment(invoice);
                  }}
                >
                  Record Payment
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" />
                Print Invoice
              </Button>
              <Button size="sm" variant="outline" onClick={onClose}>
                Close
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
