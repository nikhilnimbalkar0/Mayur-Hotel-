import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { inventoryService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import type { GoodsReceivedNote, PurchaseOrder } from '@/types';

interface ReceiveGrnDialogProps {
  po: PurchaseOrder | null;
  onClose: () => void;
  onReceived: (grn: GoodsReceivedNote) => void;
}

export function ReceiveGrnDialog({ po, onClose, onReceived }: ReceiveGrnDialogProps) {
  const addToast = useUIStore((s) => s.addToast);
  const [lineInputs, setLineInputs] = useState<
    Record<string, { accepted: string; rejected: string }>
  >({});
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [idemKey, setIdemKey] = useState(() => `grn-${Date.now()}`);

  useEffect(() => {
    if (!po) return;
    setError(null);
    setNotes('');
    setIdemKey(`grn-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`);
    const init: Record<string, { accepted: string; rejected: string }> = {};
    for (const l of po.items ?? []) {
      const outstanding = Math.max(0, l.orderedQty - l.receivedQty - l.rejectedQty);
      init[l.itemId] = { accepted: String(outstanding), rejected: '0' };
    }
    setLineInputs(init);
  }, [po]);

  if (!po) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const grn = await inventoryService.receivePurchaseOrder({
        poId: po.id,
        lines: (po.items ?? []).map((l) => ({
          itemId: l.itemId,
          currentReceivedQty: Number(lineInputs[l.itemId]?.accepted ?? 0) || 0,
          rejectedQty: Number(lineInputs[l.itemId]?.rejected ?? 0) || 0,
        })),
        notes,
        idempotencyKey: idemKey,
      });
      addToast({
        title: `GRN ${grn.grnNumber} Recorded`,
        description: `Accepted quantities added to Store stock for ${po.poNumber}.`,
        variant: 'success',
      });
      onReceived(grn);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to receive goods.');
    }
  };

  return (
    <Dialog open={!!po} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Receive Goods (GRN) — {po.poNumber}</DialogTitle>
          <DialogDescription>
            {po.supplierName} • Only Accepted quantity increases available stock.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
              {error}
            </p>
          )}

          <div className="space-y-2">
            {(po.items ?? []).map((l) => {
              const outstanding = Math.max(0, l.orderedQty - l.receivedQty - l.rejectedQty);
              return (
                <div
                  key={l.itemId}
                  className="grid grid-cols-12 gap-2 items-center rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-2.5"
                >
                  <div className="col-span-6">
                    <p className="font-semibold text-[#1C1917]">{l.itemName}</p>
                    <p className="text-[11px] text-[#78716C]">
                      Ordered: {l.orderedQty} • Prev: {l.receivedQty + l.rejectedQty} • Outstanding:{' '}
                      <strong>{outstanding} {l.purchaseUnit}</strong>
                    </p>
                  </div>
                  <div className="col-span-3">
                    <label className="mb-0.5 block text-[10px] text-[#57534E]">Accepted</label>
                    <Input
                      type="number"
                      min={0}
                      max={outstanding}
                      value={lineInputs[l.itemId]?.accepted ?? '0'}
                      onChange={(e) =>
                        setLineInputs((prev) => ({
                          ...prev,
                          [l.itemId]: { ...prev[l.itemId], accepted: e.target.value },
                        }))
                      }
                      className="h-8 bg-white text-xs"
                    />
                  </div>
                  <div className="col-span-3">
                    <label className="mb-0.5 block text-[10px] text-[#57534E]">Rejected</label>
                    <Input
                      type="number"
                      min={0}
                      max={outstanding}
                      value={lineInputs[l.itemId]?.rejected ?? '0'}
                      onChange={(e) =>
                        setLineInputs((prev) => ({
                          ...prev,
                          [l.itemId]: { ...prev[l.itemId], rejected: e.target.value },
                        }))
                      }
                      className="h-8 bg-white text-xs"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <Input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="GRN inspection notes (optional)..."
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Generate GRN &amp; Update Stock</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
