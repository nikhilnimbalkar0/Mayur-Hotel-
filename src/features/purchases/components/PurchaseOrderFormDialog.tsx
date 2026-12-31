import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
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
import type { InventoryItem, PurchaseOrderLine, Supplier } from '@/types';
import { formatINR } from '@/utils/format';

interface PurchaseOrderFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  suppliers: Supplier[];
  inventoryItems: InventoryItem[];
  prefillItem?: InventoryItem | null;
  onSuccess: () => void;
}

export function PurchaseOrderFormDialog({
  open,
  onOpenChange,
  suppliers,
  inventoryItems,
  prefillItem,
  onSuccess,
}: PurchaseOrderFormDialogProps) {
  const addToast = useUIStore((s) => s.addToast);
  const activeItems = inventoryItems.filter((i) => i.isActive !== false);
  const activeSuppliers = suppliers.filter((s) => s.isActive !== false);

  const [supplierId, setSupplierId] = useState('');
  const [expectedDate, setExpectedDate] = useState('');
  const [discount, setDiscount] = useState('0');
  const [gstAmount, setGstAmount] = useState('0');
  const [otherCharges, setOtherCharges] = useState('0');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<Omit<PurchaseOrderLine, 'receivedQty' | 'rejectedQty'>[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setDiscount('0');
    setGstAmount('0');
    setOtherCharges('0');
    setNotes('');
    setExpectedDate('');

    if (prefillItem) {
      setSupplierId(prefillItem.supplierId || (activeSuppliers[0]?.id ?? ''));
      setLines([
        {
          itemId: prefillItem.id,
          itemName: prefillItem.name,
          sku: prefillItem.sku,
          orderedQty: prefillItem.reorderQuantity ?? Math.max(10, prefillItem.reorderLevel * 2),
          purchaseUnit: prefillItem.purchaseUnit ?? prefillItem.unit,
          baseUnit: prefillItem.unit,
          conversionFactor: prefillItem.conversionFactor ?? 1,
          unitCost: prefillItem.unitCost,
        },
      ]);
    } else {
      setSupplierId(activeSuppliers[0]?.id ?? '');
      const first = activeItems[0];
      setLines(
        first
          ? [
              {
                itemId: first.id,
                itemName: first.name,
                sku: first.sku,
                orderedQty: 10,
                purchaseUnit: first.purchaseUnit ?? first.unit,
                baseUnit: first.unit,
                conversionFactor: first.conversionFactor ?? 1,
                unitCost: first.unitCost,
              },
            ]
          : []
      );
    }
  }, [open, prefillItem]);

  const addLine = () => {
    const first = activeItems[0];
    if (!first) return;
    setLines((prev) => [
      ...prev,
      {
        itemId: first.id,
        itemName: first.name,
        sku: first.sku,
        orderedQty: 10,
        purchaseUnit: first.purchaseUnit ?? first.unit,
        baseUnit: first.unit,
        conversionFactor: first.conversionFactor ?? 1,
        unitCost: first.unitCost,
      },
    ]);
  };

  const subtotal = lines.reduce((s, l) => s + l.orderedQty * l.unitCost, 0);
  const total = Math.max(
    0,
    subtotal - (Number(discount) || 0) + (Number(gstAmount) || 0) + (Number(otherCharges) || 0)
  );

  const handleSubmit = async (asDraft: boolean) => {
    setError(null);
    try {
      const po = await inventoryService.createPurchaseOrder({
        supplierId,
        expectedDeliveryDate: expectedDate || undefined,
        items: lines,
        discount: Number(discount) || 0,
        gstAmount: Number(gstAmount) || 0,
        otherCharges: Number(otherCharges) || 0,
        notes,
        asDraft,
      });
      addToast({
        title: `${po.poNumber} ${asDraft ? 'saved as Draft' : 'ordered'}`,
        description: 'Stock will update only when goods are received via GRN.',
        variant: 'success',
      });
      onSuccess();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create purchase order.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create Purchase Order</DialogTitle>
          <DialogDescription>
            Draft and Ordered POs do not increase stock until received via GRN.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-xs">
          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
              {error}
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Supplier</label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-3 text-xs"
              >
                {activeSuppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Expected Delivery</label>
              <Input
                type="date"
                value={expectedDate}
                onChange={(e) => setExpectedDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#1C1917]">Order Items</span>
              <Button type="button" size="sm" variant="outline" onClick={addLine}>
                <Plus className="h-3.5 w-3.5" />
                Add Line
              </Button>
            </div>

            {lines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <select
                  value={line.itemId}
                  onChange={(e) => {
                    const inv = activeItems.find((i) => i.id === e.target.value);
                    if (!inv) return;
                    setLines((prev) =>
                      prev.map((row, i) =>
                        i === idx
                          ? {
                              ...row,
                              itemId: inv.id,
                              itemName: inv.name,
                              sku: inv.sku,
                              purchaseUnit: inv.purchaseUnit ?? inv.unit,
                              baseUnit: inv.unit,
                              conversionFactor: inv.conversionFactor ?? 1,
                              unitCost: inv.unitCost,
                            }
                          : row
                      )
                    );
                  }}
                  className="col-span-5 h-8 rounded-lg border border-[#D6D3D1] bg-white px-2"
                >
                  {activeItems.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.name} ({inv.purchaseUnit ?? inv.unit})
                    </option>
                  ))}
                </select>
                <Input
                  type="number"
                  min={1}
                  value={line.orderedQty}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, orderedQty: Number(e.target.value) || 0 } : row
                      )
                    )
                  }
                  className="col-span-3 h-8 text-xs bg-white"
                  placeholder="Qty"
                />
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={line.unitCost}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, unitCost: Number(e.target.value) || 0 } : row
                      )
                    )
                  }
                  className="col-span-3 h-8 text-xs bg-white"
                  placeholder="Cost ₹"
                />
                <button
                  type="button"
                  onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 text-[#78716C] hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Discount (₹)</label>
              <Input type="number" min={0} value={discount} onChange={(e) => setDiscount(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">GST (₹)</label>
              <Input type="number" min={0} value={gstAmount} onChange={(e) => setGstAmount(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Other Charges (₹)</label>
              <Input type="number" min={0} value={otherCharges} onChange={(e) => setOtherCharges(e.target.value)} />
            </div>
          </div>

          <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)..." />

          <div className="flex items-center justify-between border-t border-[#E7E5E4] pt-3">
            <span className="text-sm font-bold text-[#1C1917]">
              Total: {formatINR(total, true)}
            </span>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="button" variant="outline" onClick={() => handleSubmit(true)}>
                Save Draft
              </Button>
              <Button type="button" onClick={() => handleSubmit(false)}>
                Confirm Order
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
