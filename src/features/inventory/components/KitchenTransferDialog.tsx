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
import type { InventoryItem } from '@/types';

interface KitchenTransferDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: InventoryItem[];
  onSuccess: () => void;
}

export function KitchenTransferDialog({
  open,
  onOpenChange,
  items,
  onSuccess,
}: KitchenTransferDialogProps) {
  const addToast = useUIStore((s) => s.addToast);
  const [direction, setDirection] = useState<'inward' | 'outward'>('inward');
  const [itemId, setItemId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [idemKey, setIdemKey] = useState(() => `trf-${Date.now()}`);

  useEffect(() => {
    if (!open) return;
    setDirection('inward');
    setItemId(items[0]?.id ?? '');
    setQuantity('1');
    setNotes('');
    setError(null);
    setIdemKey(`trf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`);
  }, [open, items]);

  const selectedItem = items.find((i) => i.id === itemId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    setError(null);
    try {
      const payload = {
        itemId: selectedItem.id,
        quantity: Number(quantity) || 0,
        unit: selectedItem.unit,
        notes,
        idempotencyKey: idemKey,
      };
      const trf =
        direction === 'inward'
          ? await inventoryService.recordKitchenInward(payload)
          : await inventoryService.recordKitchenOutward(payload);
      addToast({
        title: `${trf.transferNumber} recorded`,
        description: `${trf.quantity} ${trf.unit} ${selectedItem.name} (${trf.fromLocation} → ${trf.toLocation})`,
        variant: 'success',
      });
      onSuccess();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transfer failed.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Kitchen Inward / Outward Transfer</DialogTitle>
          <DialogDescription>
            Balanced transfer between Main Store and Kitchen (total hotel stock remains unchanged).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
              {error}
            </p>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDirection('inward')}
              className={`rounded-lg border py-2 font-medium cursor-pointer ${
                direction === 'inward'
                  ? 'border-[#9A3412] bg-[#9A3412] text-white'
                  : 'border-[#E7E5E4] text-[#57534E]'
              }`}
            >
              Kitchen Inward (Store → Kitchen)
            </button>
            <button
              type="button"
              onClick={() => setDirection('outward')}
              className={`rounded-lg border py-2 font-medium cursor-pointer ${
                direction === 'outward'
                  ? 'border-[#9A3412] bg-[#9A3412] text-white'
                  : 'border-[#E7E5E4] text-[#57534E]'
              }`}
            >
              Kitchen Outward (Kitchen → Store)
            </button>
          </div>

          <div>
            <label className="mb-1 block font-medium text-[#57534E]">Inventory Item</label>
            <select
              value={itemId}
              onChange={(e) => setItemId(e.target.value)}
              className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
            >
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} (Store: {i.locationStock?.store ?? i.currentStock} / Kitchen:{' '}
                  {i.locationStock?.kitchen ?? 0} {i.unit})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block font-medium text-[#57534E]">
              Quantity ({selectedItem?.unit ?? 'unit'})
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
            <label className="mb-1 block font-medium text-[#57534E]">Notes (Optional)</label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Evening prep batch..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Record Transfer</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
