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
import type { InventoryItem, StockAdjustmentReason } from '@/types';

const REASONS: StockAdjustmentReason[] = [
  'Physical stock correction',
  'Wastage',
  'Spoilage',
  'Damage',
  'Expired stock',
  'Opening stock correction',
  'Other',
];

interface StockAdjustmentDialogProps {
  item: InventoryItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function StockAdjustmentDialog({
  item,
  onClose,
  onSuccess,
}: StockAdjustmentDialogProps) {
  const addToast = useUIStore((s) => s.addToast);
  const [location, setLocation] = useState<'store' | 'kitchen'>('store');
  const [direction, setDirection] = useState<'in' | 'out'>('out');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState<StockAdjustmentReason>('Physical stock correction');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [idemKey, setIdemKey] = useState(() => `adj-${Date.now()}`);

  useEffect(() => {
    if (!item) return;
    setLocation('store');
    setDirection('out');
    setQuantity('1');
    setReason('Physical stock correction');
    setNotes('');
    setError(null);
    setIdemKey(`adj-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`);
  }, [item]);

  if (!item) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await inventoryService.createStockAdjustment({
        itemId: item.id,
        location,
        direction,
        quantity: Number(quantity) || 0,
        reason,
        notes,
        managerName: 'Rajeshwar Rao',
        idempotencyKey: idemKey,
      });
      addToast({ title: `Stock adjusted for ${item.name}`, variant: 'success' });
      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Stock adjustment failed.');
    }
  };

  return (
    <Dialog open={!!item} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Stock Adjustment — {item.name}</DialogTitle>
          <DialogDescription>
            Store: {item.locationStock?.store ?? item.currentStock} {item.unit} • Kitchen:{' '}
            {item.locationStock?.kitchen ?? 0} {item.unit}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
              {error}
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Location</label>
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value as 'store' | 'kitchen')}
                className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
              >
                <option value="store">Main Store</option>
                <option value="kitchen">Kitchen</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Direction</label>
              <select
                value={direction}
                onChange={(e) => setDirection(e.target.value as 'in' | 'out')}
                className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
              >
                <option value="in">Stock In (+)</option>
                <option value="out">Stock Out (-)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">
                Quantity ({item.unit})
              </label>
              <Input
                type="number"
                step="0.01"
                min={0.01}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Reason</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value as StockAdjustmentReason)}
                className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
              >
                {REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium text-[#57534E]">
              Notes {reason === 'Other' ? '*' : '(Optional)'}
            </label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Audit note..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Record Adjustment</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
