import { useState } from 'react';
import { Clock, Play, Trash2 } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { calculatePosBill } from '@/features/pos/calculations';
import type { HeldOrder } from '@/types';
import { formatINR, formatTime } from '@/utils/format';

interface HeldOrdersDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  heldOrders: HeldOrder[];
  onResume: (id: string) => void;
  onDelete: (id: string) => void;
}

export function HeldOrdersDrawer({
  open,
  onOpenChange,
  heldOrders,
  onResume,
  onDelete,
}: HeldOrdersDrawerProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent side="right">
          <DialogHeader>
            <DialogTitle>Held Orders ({heldOrders.length})</DialogTitle>
            <DialogDescription>
              Resume a parked ticket into the POS cart or remove it.
            </DialogDescription>
          </DialogHeader>

          {heldOrders.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No held orders"
              description="Use the Hold button in POS to park an active ticket."
            />
          ) : (
            <div className="space-y-3">
              {heldOrders.map((h) => {
                const bill = calculatePosBill(h.items, h.discountType, h.discountValue);
                return (
                  <Card key={h.id} className="p-3.5 space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#1C1917]">
                          {h.customerName || 'Walk-in Guest'}{' '}
                          <span className="capitalize text-[#78716C]">
                            ({h.channel}
                            {h.tableNumber ? ` • ${h.tableNumber}` : ''})
                          </span>
                        </p>
                        <p className="text-[11px] text-[#78716C]">
                          Held at {formatTime(h.heldAt)} • {h.items.length} item(s)
                        </p>
                      </div>
                      <span className="font-semibold text-[#1C1917] tabular-nums">
                        {formatINR(bill.finalPayable, true)}
                      </span>
                    </div>

                    <div className="flex justify-end gap-2 pt-1 border-t border-[#F3F0EA]">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setConfirmDeleteId(h.id)}
                        className="text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => {
                          onResume(h.id);
                          onOpenChange(false);
                        }}
                      >
                        <Play className="h-3.5 w-3.5" />
                        Resume
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirmDeleteId} onOpenChange={(o) => !o && setConfirmDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Held Order</DialogTitle>
            <DialogDescription>
              Are you sure you want to discard this held ticket?
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setConfirmDeleteId(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (confirmDeleteId) onDelete(confirmDeleteId);
                setConfirmDeleteId(null);
              }}
            >
              Delete Held Order
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
