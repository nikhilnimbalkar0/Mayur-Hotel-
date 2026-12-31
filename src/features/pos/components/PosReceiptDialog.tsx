import { Download, Printer } from 'lucide-react';
import { StatusBadge } from '@/components/data-display/StatusBadge';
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
import type { PosReceipt } from '@/types';
import { formatDateTime, formatINR } from '@/utils/format';

interface PosReceiptDialogProps {
  receipt: PosReceipt | null;
  onClose: () => void;
}

export function PosReceiptDialog({ receipt, onClose }: PosReceiptDialogProps) {
  const settings = useHotelSettingsStore();

  const handleDownload = () => {
    if (!receipt) return;
    const lines = [
      settings.hotelName,
      settings.address,
      `Phone: ${settings.phone} | GSTIN: ${settings.gstin}`,
      '----------------------------------------',
      `Invoice: ${receipt.invoiceNumber}`,
      `Order:   ${receipt.orderNumber} (${receipt.channel.toUpperCase()}${receipt.tableNumber ? ` - ${receipt.tableNumber}` : ''})`,
      `Date:    ${formatDateTime(receipt.createdAt)}`,
      `Guest:   ${receipt.customerName} (${receipt.customerPhone})`,
      '----------------------------------------',
      ...receipt.items.map(
        (i) =>
          `${i.quantity}x ${i.name}${i.selectedVariant ? ` [${i.selectedVariant.name}]` : ''} — ${formatINR(getLineItemSubtotal(i), true)}`
      ),
      '----------------------------------------',
      `Subtotal:  ${formatINR(receipt.subtotal, true)}`,
      `Discount: -${formatINR(receipt.discountAmount, true)}`,
      `CGST:      ${formatINR(receipt.cgst, true)}`,
      `SGST:      ${formatINR(receipt.sgst, true)}`,
      `Round Off: ${formatINR(receipt.roundOff, true)}`,
      `TOTAL:     ${formatINR(receipt.totalAmount, true)}`,
      `Payment:   ${receipt.paymentMethod} (${receipt.paymentStatus})`,
      '----------------------------------------',
      'Thank you for dining with Mayur Hotel & Kitchen (Demo Receipt)',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${receipt.invoiceNumber}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={!!receipt} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        {receipt && (
          <>
            <DialogHeader>
              <DialogTitle>Tax Invoice &amp; Receipt (Demo)</DialogTitle>
              <DialogDescription>
                {receipt.invoiceNumber} • Order {receipt.orderNumber}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 rounded-xl border border-[#E7E5E4] bg-[#FAF8F5] p-4 text-xs">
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
                <span>Invoice: <strong className="text-[#1C1917]">{receipt.invoiceNumber}</strong></span>
                <span className="text-right">Order: <strong className="text-[#1C1917]">{receipt.orderNumber}</strong></span>
                <span>Type: <strong className="capitalize text-[#1C1917]">{receipt.channel}{receipt.tableNumber ? ` (${receipt.tableNumber})` : ''}</strong></span>
                <span className="text-right">{formatDateTime(receipt.createdAt)}</span>
                <span>Guest: <strong className="text-[#1C1917]">{receipt.customerName}</strong></span>
                <span className="text-right">{receipt.customerPhone}</span>
              </div>

              <div className="divide-y divide-[#E7E5E4] border-y border-dashed border-[#D6D3D1] py-2">
                {receipt.items.map((item, idx) => (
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

              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between text-[#57534E]">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatINR(receipt.subtotal, true)}</span>
                </div>
                {receipt.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span className="tabular-nums">-{formatINR(receipt.discountAmount, true)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#57534E]">
                  <span>CGST</span>
                  <span className="tabular-nums">{formatINR(receipt.cgst, true)}</span>
                </div>
                <div className="flex justify-between text-[#57534E]">
                  <span>SGST</span>
                  <span className="tabular-nums">{formatINR(receipt.sgst, true)}</span>
                </div>
                {receipt.roundOff !== 0 && (
                  <div className="flex justify-between text-[#57534E]">
                    <span>Round Off</span>
                    <span className="tabular-nums">{formatINR(receipt.roundOff, true)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-[#D6D3D1] pt-1.5 text-sm font-bold text-[#1C1917]">
                  <span>Grand Total</span>
                  <span className="tabular-nums">{formatINR(receipt.totalAmount, true)}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-dashed border-[#D6D3D1]">
                <span className="text-[11px] text-[#57534E]">
                  Payment: <strong>{receipt.paymentMethod}</strong>
                </span>
                <StatusBadge status={receipt.paymentStatus} />
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={handleDownload}>
                <Download className="h-3.5 w-3.5" />
                Export
              </Button>
              <Button size="sm" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" />
                Print Receipt
              </Button>
              <Button variant="outline" size="sm" onClick={onClose}>
                Close
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
