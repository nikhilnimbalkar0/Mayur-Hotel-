import { useEffect, useState } from 'react';
import { Phone, QrCode, Send, ShieldAlert } from 'lucide-react';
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
import { Input } from '@/components/ui/input';
import { canReleaseOnlineOrderToKitchen, hasValidUpiConfig } from '@/features/online-orders/utils';
import { orderService } from '@/services';
import { useHotelSettingsStore } from '@/stores/useHotelSettingsStore';
import { useUIStore } from '@/stores/useUIStore';
import type { CustomerConfirmationStatus, Order } from '@/types';
import { formatDateTime, formatINR } from '@/utils/format';

interface OnlineOrderDetailDrawerProps {
  order: Order | null;
  onClose: () => void;
  onOrderUpdated: () => void;
  onRequestCollect: (order: Order) => void;
}

export function OnlineOrderDetailDrawer({
  order,
  onClose,
  onOrderUpdated,
  onRequestCollect,
}: OnlineOrderDetailDrawerProps) {
  const addToast = useUIStore((s) => s.addToast);
  const settings = useHotelSettingsStore();

  const [confNote, setConfNote] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [cancelReason, setCancelReason] = useState('');

  // Payment submission fields
  const [subUtr, setSubUtr] = useState('');
  const [subAmount, setSubAmount] = useState('');
  const [subScreenshot, setSubScreenshot] = useState('');
  const [subNotes, setSubNotes] = useState('');

  // Manual verification fields
  const [verAmount, setVerAmount] = useState('');
  const [verBankRef, setVerBankRef] = useState('');
  const [verNote, setVerNote] = useState('');

  useEffect(() => {
    if (!order) return;
    setConfNote('');
    setRejectReason('');
    setCancelReason('');
    setSubUtr('');
    setSubAmount(String(order.totalAmount));
    setSubScreenshot('');
    setSubNotes('');
    setVerAmount(String(order.totalAmount));
    setVerBankRef(order.submittedUtr ?? '');
    setVerNote('');
  }, [order]);

  if (!order) return null;

  const upiConfigured = hasValidUpiConfig(settings.staticUpiVpa, settings.staticUpiPayeeName);
  const releaseGate = canReleaseOnlineOrderToKitchen(order);
  const cgst = Number((order.gstAmount / 2).toFixed(2));
  const sgst = Number((order.gstAmount - cgst).toFixed(2));

  const runAction = async (fn: () => Promise<unknown>, successTitle: string) => {
    try {
      await fn();
      addToast({ title: successTitle, variant: 'success' });
      onOrderUpdated();
      onClose();
    } catch (err) {
      addToast({
        title: 'Action blocked',
        description: err instanceof Error ? err.message : 'Operation failed.',
        variant: 'error',
      });
    }
  };

  const handleConfirmation = (status: CustomerConfirmationStatus) =>
    runAction(
      () => orderService.recordCustomerConfirmation(order.id, status, confNote),
      `Confirmation recorded: ${status.replace('-', ' ')}`
    );

  return (
    <Dialog open={!!order} onOpenChange={(open) => !open && onClose()}>
      <DialogContent side="right" className="max-w-xl space-y-5">
        <DialogHeader>
          <DialogTitle>
            Online Pickup Order {order.orderNumber}
          </DialogTitle>
          <DialogDescription>
            {order.customerName} • {formatDateTime(order.createdAt)}
            {order.requestedPickupTime ? ` • Pickup: ${order.requestedPickupTime}` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 text-xs">
          {/* Customer & Pickup Summary */}
          <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-sm text-[#1C1917]">{order.customerName}</p>
                <p className="text-[#57534E]">{order.customerPhone}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="info">Pickup Only</Badge>
                <StatusBadge status={order.status} />
                {order.refundStatus === 'refund-required' && (
                  <Badge variant="danger">Refund Required</Badge>
                )}
              </div>
            </div>
            {order.customerPhone && order.customerPhone !== '—' && (
              <a
                href={`tel:${order.customerPhone}`}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D3D1] bg-white px-2.5 py-1 text-xs font-medium text-[#9A3412] hover:bg-[#F3F0EA]"
              >
                <Phone className="h-3.5 w-3.5" />
                Start Call ({order.customerPhone})
              </a>
            )}
          </div>

          {/* Items & Financial Snapshot */}
          <div className="space-y-2">
            <h4 className="font-semibold uppercase tracking-wider text-[#78716C]">
              Order Items &amp; Immutable Totals
            </h4>
            <div className="divide-y divide-[#E7E5E4] rounded-lg border border-[#E7E5E4]">
              {order.items.map((item, i) => (
                <div key={`${item.foodItemId}-${i}`} className="flex justify-between px-3 py-2">
                  <div>
                    <p className="font-medium text-[#1C1917]">
                      {item.quantity}x {item.name}
                      {item.selectedVariant ? ` (${item.selectedVariant.name})` : ''}
                    </p>
                    {item.notes && <p className="text-[11px] text-amber-800">Note: {item.notes}</p>}
                  </div>
                  <span className="font-medium tabular-nums">
                    {formatINR(item.unitPrice * item.quantity, true)}
                  </span>
                </div>
              ))}
            </div>
            <div className="rounded-lg border border-[#E7E5E4] p-3 space-y-1">
              <div className="flex justify-between text-[#57534E]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatINR(order.subtotal, true)}</span>
              </div>
              <div className="flex justify-between text-[#57534E]">
                <span>CGST + SGST</span>
                <span className="tabular-nums">{formatINR(cgst + sgst, true)}</span>
              </div>
              <div className="flex justify-between font-bold text-sm pt-1 border-t border-[#E7E5E4]">
                <span>Final Payable</span>
                <span className="tabular-nums">{formatINR(order.totalAmount, true)}</span>
              </div>
            </div>
          </div>

          {/* 1. Customer Phone Confirmation */}
          {order.status !== 'cancelled' && order.status !== 'completed' && (
            <div className="rounded-lg border border-[#E7E5E4] p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-[#1C1917]">1. Customer Phone Confirmation</h4>
                <Badge variant="default" className="capitalize">
                  {(order.customerConfirmationStatus ?? 'new-request').replace('-', ' ')}
                </Badge>
              </div>
              <Input
                value={confNote}
                onChange={(e) => setConfNote(e.target.value)}
                placeholder="Confirmation / call note (optional)..."
                className="h-8 text-xs"
              />
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" variant="outline" onClick={() => handleConfirmation('calling-customer')}>
                  Calling Customer
                </Button>
                <Button size="sm" onClick={() => handleConfirmation('customer-confirmed')}>
                  Mark Customer Confirmed
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleConfirmation('customer-unreachable')}>
                  Unreachable
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleConfirmation('customer-cancelled')}>
                  Customer Cancelled
                </Button>
              </div>
            </div>
          )}

          {/* 2. Manager Approval & Static UPI QR */}
          {order.status !== 'cancelled' && order.status !== 'completed' && (
            <div className="rounded-lg border border-[#E7E5E4] p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-[#1C1917]">2. Manager Approval &amp; Static UPI QR</h4>
                <Badge variant={order.managerApprovalStatus === 'approved' ? 'success' : 'default'}>
                  {order.managerApprovalStatus ?? 'pending'}
                </Badge>
              </div>

              {!upiConfigured ? (
                <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-red-800">
                  Static UPI VPA / Payee Name is not configured in Settings. Configure it before sharing payment instructions.
                </div>
              ) : (
                <div className="flex items-center gap-3 rounded-lg bg-[#FAF8F5] p-2.5 border border-[#E7E5E4]">
                  <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded border border-[#D6D3D1] bg-white">
                    <QrCode className="h-8 w-8 text-[#9A3412]" />
                    <span className="text-[8px] font-semibold">STATIC QR</span>
                  </div>
                  <div className="space-y-0.5">
                    <p className="font-semibold text-[#1C1917]">{settings.hotelName}</p>
                    <p className="text-[#57534E]">Payee: {settings.staticUpiPayeeName}</p>
                    <p className="font-mono text-[#1C1917]">{settings.staticUpiVpa}</p>
                    <p className="text-[11px] text-[#78716C]">
                      Pay exact {formatINR(order.totalAmount, true)} for {order.orderNumber}
                    </p>
                  </div>
                </div>
              )}

              {order.managerApprovalStatus !== 'approved' && (
                <div className="space-y-2">
                  <Button
                    size="sm"
                    onClick={() =>
                      runAction(
                        () => orderService.approveOnlineOrder(order.id, confNote),
                        `Order ${order.orderNumber} approved`
                      )
                    }
                  >
                    Approve Order
                  </Button>
                  <div className="flex gap-2">
                    <Input
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Mandatory rejection reason..."
                      className="h-8 text-xs"
                    />
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() =>
                        runAction(
                          () => orderService.rejectOnlineOrder(order.id, rejectReason),
                          `Order ${order.orderNumber} rejected`
                        )
                      }
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. Customer Payment Submission & Manual Verification */}
          {order.status !== 'cancelled' && order.paymentStatus !== 'paid' && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-3 space-y-3">
              <h4 className="font-semibold text-[#1C1917]">
                3. Payment Submission &amp; Manual Verification
              </h4>
              <div className="flex items-start gap-2 rounded bg-amber-50 p-2 text-[11px] text-amber-950 border border-amber-200">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#9A3412]" />
                <span>
                  UTR and screenshots are <strong>not</strong> proof of payment. Inspect your bank/UPI app manually before verifying.
                </span>
              </div>

              {/* Record submission */}
              <div className="space-y-2 border-b border-amber-200/70 pb-3">
                <p className="font-medium text-[#57534E]">Record Customer-Submitted UPI Details</p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    value={subUtr}
                    onChange={(e) => setSubUtr(e.target.value)}
                    placeholder="Submitted UTR *"
                    className="h-8 text-xs bg-white"
                  />
                  <Input
                    type="number"
                    value={subAmount}
                    onChange={(e) => setSubAmount(e.target.value)}
                    placeholder="Submitted amount"
                    className="h-8 text-xs bg-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    value={subScreenshot}
                    onChange={(e) => setSubScreenshot(e.target.value)}
                    placeholder="Screenshot filename (opt.)"
                    className="h-8 text-xs bg-white"
                  />
                  <Input
                    value={subNotes}
                    onChange={(e) => setSubNotes(e.target.value)}
                    placeholder="Notes (opt.)"
                    className="h-8 text-xs bg-white"
                  />
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    runAction(
                      () =>
                        orderService.recordCustomerPaymentSubmission(order.id, {
                          utrReference: subUtr,
                          submittedAmount: Number(subAmount) || 0,
                          screenshotFilename: subScreenshot,
                          notes: subNotes,
                        }),
                      'Payment submission recorded (Pending Verification)'
                    )
                  }
                >
                  Record Submission (Pending Verification)
                </Button>
              </div>

              {/* Manager verification */}
              <div className="space-y-2">
                <p className="font-medium text-[#1C1917]">Manager Manual Bank Verification</p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    value={verBankRef}
                    onChange={(e) => setVerBankRef(e.target.value)}
                    placeholder="Actual bank txn ref *"
                    className="h-8 text-xs bg-white"
                  />
                  <Input
                    type="number"
                    value={verAmount}
                    onChange={(e) => setVerAmount(e.target.value)}
                    placeholder="Verified amount *"
                    className="h-8 text-xs bg-white"
                  />
                </div>
                <Input
                  value={verNote}
                  onChange={(e) => setVerNote(e.target.value)}
                  placeholder="Verification / discrepancy note..."
                  className="h-8 text-xs bg-white"
                />
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() =>
                      runAction(
                        () =>
                          orderService.verifyOnlinePayment(order.id, {
                            result: 'verified',
                            verifiedAmount: Number(verAmount) || 0,
                            actualBankRef: verBankRef,
                            note: verNote,
                          }),
                        'Payment manually verified'
                      )
                    }
                  >
                    Verify Payment
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() =>
                      runAction(
                        () =>
                          orderService.verifyOnlinePayment(order.id, {
                            result: 'rejected',
                            verifiedAmount: Number(verAmount) || 0,
                            actualBankRef: verBankRef || 'REJECTED',
                            note: verNote,
                          }),
                        'Payment marked rejected'
                      )
                    }
                  >
                    Reject Payment
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* 4. Kitchen Release Gate & Collection */}
          {order.status !== 'cancelled' && (
            <div className="rounded-lg border border-[#E7E5E4] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-[#1C1917]">4. Kitchen Release &amp; Collection</h4>
                {order.kotNumber && (
                  <span className="font-mono font-semibold text-[#9A3412]">{order.kotNumber}</span>
                )}
              </div>

              {!order.isReleasedToKitchen ? (
                <>
                  {!releaseGate.allowed && (
                    <p className="text-[11px] text-[#78716C]">{releaseGate.reason}</p>
                  )}
                  <Button
                    size="sm"
                    disabled={!releaseGate.allowed}
                    onClick={() =>
                      runAction(
                        () => orderService.releaseOnlineOrderToKitchen(order.id),
                        `Released ${order.orderNumber} to Kitchen`
                      )
                    }
                  >
                    <Send className="h-3.5 w-3.5" />
                    Release to Kitchen (Generate KOT)
                  </Button>
                </>
              ) : order.status === 'ready' ? (
                <Button
                  size="sm"
                  onClick={() => {
                    onClose();
                    onRequestCollect(order);
                  }}
                >
                  Mark Collected
                </Button>
              ) : (
                <p className="text-[11px] text-emerald-800 font-medium">
                  Released to Kitchen • Status: {order.status}
                  {order.completionLabel ? ` (${order.completionLabel})` : ''}
                </p>
              )}
            </div>
          )}

          {/* Cancellation */}
          {order.status !== 'cancelled' && order.status !== 'completed' && (
            <div className="rounded-lg border border-red-200 bg-red-50/40 p-3 space-y-2">
              <h4 className="font-semibold text-red-900">Cancel Order</h4>
              <div className="flex gap-2">
                <Input
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Mandatory cancellation reason..."
                  className="h-8 text-xs bg-white"
                />
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() =>
                    runAction(
                      () => orderService.cancelOnlineOrder(order.id, cancelReason),
                      `Order ${order.orderNumber} cancelled`
                    )
                  }
                >
                  Cancel Order
                </Button>
              </div>
            </div>
          )}

          {/* Audit / Action History */}
          {order.actionHistory && order.actionHistory.length > 0 && (
            <div className="space-y-1.5">
              <h4 className="font-semibold uppercase tracking-wider text-[#78716C]">
                Manager Action History
              </h4>
              <div className="space-y-1.5 rounded-lg border border-[#E7E5E4] p-2.5">
                {order.actionHistory.map((h) => (
                  <div key={h.id} className="text-[11px]">
                    <span className="font-semibold text-[#1C1917]">{h.action}</span>{' '}
                    <span className="text-[#78716C]">• {formatDateTime(h.timestamp)}</span>
                    {h.note && <p className="text-[#57534E]">{h.note}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
