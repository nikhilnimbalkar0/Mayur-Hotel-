import { Printer } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { isHighlightedInstruction } from '@/features/kitchen/utils';
import { useHotelSettingsStore } from '@/stores/useHotelSettingsStore';
import type { KotTicket } from '@/types';
import { cn } from '@/utils/cn';
import { formatDateTime } from '@/utils/format';

interface KotDetailDialogProps {
  kot: KotTicket | null;
  onClose: () => void;
  onReprint: (kot: KotTicket) => void;
}

export function KotDetailDialog({ kot, onClose, onReprint }: KotDetailDialogProps) {
  const settings = useHotelSettingsStore();

  return (
    <Dialog open={!!kot} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        {kot && (
          <>
            <DialogHeader>
              <DialogTitle>Kitchen Order Ticket ({kot.kotNumber})</DialogTitle>
              <DialogDescription>
                Linked Order {kot.orderNumber} • Reprints: {kot.reprintCount}
              </DialogDescription>
            </DialogHeader>

            <div className="kot-print-area space-y-3 rounded-xl border border-[#E7E5E4] bg-[#FAF8F5] p-4 text-xs">
              <div className="text-center border-b border-dashed border-[#D6D3D1] pb-2.5">
                <p className="font-display text-base font-semibold text-[#1C1917]">
                  {settings.hotelName}
                </p>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9A3412]">
                  Kitchen Order Ticket
                </p>
              </div>

              <div className="grid grid-cols-2 gap-1 text-[11px] text-[#57534E]">
                <span>
                  KOT: <strong className="font-mono text-[#1C1917]">{kot.kotNumber}</strong>
                </span>
                <span className="text-right">
                  Order: <strong className="text-[#1C1917]">{kot.orderNumber}</strong>
                </span>
                <span className="capitalize">
                  Type: <strong className="text-[#1C1917]">{kot.channel.replace('-', ' ')}</strong>
                  {kot.channel === 'dine-in' && kot.tableNumber ? ` (${kot.tableNumber})` : ''}
                </span>
                <span className="text-right">{formatDateTime(kot.createdAt)}</span>
                {kot.customerName && (
                  <span>
                    Guest: <strong className="text-[#1C1917]">{kot.customerName}</strong>
                  </span>
                )}
                {kot.guestCount && (
                  <span className="text-right">Guests: {kot.guestCount}</span>
                )}
              </div>

              <div className="divide-y divide-[#E7E5E4] border-y border-dashed border-[#D6D3D1] py-2">
                {kot.items.map((item, idx) => {
                  const highlightItem = isHighlightedInstruction(item.notes);
                  return (
                    <div key={`${item.foodItemId}-${idx}`} className="py-1.5 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-[#1C1917] break-words">
                          {item.quantity}x {item.name}
                          {item.selectedVariant ? ` (${item.selectedVariant.name})` : ''}
                        </span>
                        <Badge variant="default" className="text-[10px] capitalize shrink-0">
                          {item.kitchenStatus ?? 'pending'}
                        </Badge>
                      </div>
                      {item.selectedAddOns && item.selectedAddOns.length > 0 && (
                        <p className="text-[11px] text-[#57534E] break-words">
                          + {item.selectedAddOns.map((a) => a.name).join(', ')}
                        </p>
                      )}
                      {item.notes && (
                        <p
                          className={cn(
                            'rounded px-1.5 py-0.5 text-[11px] break-words',
                            highlightItem
                              ? 'bg-red-50 font-semibold text-red-800 border border-red-200'
                              : 'bg-amber-50 text-amber-900'
                          )}
                        >
                          Instruction: {item.notes}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {kot.notes && (
                <div
                  className={cn(
                    'rounded-lg px-2.5 py-1.5 text-xs break-words',
                    isHighlightedInstruction(kot.notes)
                      ? 'border border-red-200 bg-red-50 font-semibold text-red-800'
                      : 'border border-amber-200 bg-amber-50 text-amber-950'
                  )}
                >
                  Order Note: {kot.notes}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
              <Button onClick={() => onReprint(kot)}>
                <Printer className="h-3.5 w-3.5" />
                {kot.reprintCount > 0 ? 'Reprint KOT' : 'Print KOT'}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
