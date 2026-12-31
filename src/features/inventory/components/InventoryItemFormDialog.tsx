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
import type { InventoryItem, Supplier } from '@/types';

interface InventoryItemFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingItem: InventoryItem | null;
  categories: string[];
  suppliers: Supplier[];
  onSuccess: () => void;
}

export function InventoryItemFormDialog({
  open,
  onOpenChange,
  editingItem,
  categories,
  suppliers,
  onSuccess,
}: InventoryItemFormDialogProps) {
  const addToast = useUIStore((s) => s.addToast);

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [unit, setUnit] = useState('kg');
  const [purchaseUnit, setPurchaseUnit] = useState('bag');
  const [conversionFactor, setConversionFactor] = useState('25');
  const [openingStock, setOpeningStock] = useState('0');
  const [reorderLevel, setReorderLevel] = useState('10');
  const [reorderQuantity, setReorderQuantity] = useState('25');
  const [unitCost, setUnitCost] = useState('100');
  const [supplierId, setSupplierId] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingItem) {
      setName(editingItem.name);
      setSku(editingItem.sku);
      setDescription(editingItem.description ?? '');
      setCategory(editingItem.category);
      setUnit(editingItem.unit);
      setPurchaseUnit(editingItem.purchaseUnit ?? editingItem.unit);
      setConversionFactor(String(editingItem.conversionFactor ?? 1));
      setOpeningStock(String(editingItem.currentStock));
      setReorderLevel(String(editingItem.reorderLevel));
      setReorderQuantity(String(editingItem.reorderQuantity ?? 20));
      setUnitCost(String(editingItem.unitCost));
      setSupplierId(editingItem.supplierId);
      setIsActive(editingItem.isActive ?? true);
    } else {
      setName('');
      setSku('');
      setDescription('');
      setCategory(categories[0] ?? 'Grains & Staples');
      setUnit('kg');
      setPurchaseUnit('kg');
      setConversionFactor('1');
      setOpeningStock('0');
      setReorderLevel('10');
      setReorderQuantity('25');
      setUnitCost('100');
      setSupplierId(suppliers[0]?.id ?? '');
      setIsActive(true);
    }
  }, [open, editingItem, categories, suppliers]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (editingItem) {
        await inventoryService.updateInventoryItem(editingItem.id, {
          name,
          sku,
          description,
          category,
          unit,
          purchaseUnit,
          conversionFactor: Number(conversionFactor) || 1,
          reorderLevel: Number(reorderLevel) || 0,
          reorderQuantity: Number(reorderQuantity) || 0,
          unitCost: Number(unitCost) || 0,
          supplierId,
          isActive,
        });
        addToast({ title: `Updated "${name.trim()}"`, variant: 'success' });
      } else {
        await inventoryService.createInventoryItem({
          name,
          sku,
          description,
          category,
          unit,
          purchaseUnit,
          conversionFactor: Number(conversionFactor) || 1,
          openingStock: Number(openingStock) || 0,
          reorderLevel: Number(reorderLevel) || 0,
          reorderQuantity: Number(reorderQuantity) || 0,
          unitCost: Number(unitCost) || 0,
          supplierId,
          isActive,
        });
        addToast({ title: `Created "${name.trim()}"`, variant: 'success' });
      }
      onSuccess();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save inventory item.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{editingItem ? 'Edit Inventory Item' : 'Add Inventory Item'}</DialogTitle>
          <DialogDescription>
            {editingItem
              ? 'Update item metadata. Current stock can only change via GRN or Stock Adjustments.'
              : 'Configure base unit, purchase unit conversion, and opening stock.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
              {error}
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Item Name *</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">SKU *</label>
              <Input value={sku} onChange={(e) => setSku(e.target.value)} required placeholder="e.g. GRN-005" />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-3 text-xs"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Preferred Supplier</label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-3 text-xs"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Base Unit</label>
              <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="kg / liters / pcs" />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Purchase Unit</label>
              <Input value={purchaseUnit} onChange={(e) => setPurchaseUnit(e.target.value)} placeholder="bag / carton / box" />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Conversion Factor</label>
              <Input
                type="number"
                step="0.01"
                min={0.01}
                value={conversionFactor}
                onChange={(e) => setConversionFactor(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            {!editingItem && (
              <div>
                <label className="mb-1 block font-medium text-[#57534E]">Opening Stock</label>
                <Input
                  type="number"
                  step="0.01"
                  min={0}
                  value={openingStock}
                  onChange={(e) => setOpeningStock(e.target.value)}
                />
              </div>
            )}
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Min Stock</label>
              <Input
                type="number"
                step="0.01"
                min={0}
                value={reorderLevel}
                onChange={(e) => setReorderLevel(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Reorder Qty</label>
              <Input
                type="number"
                step="0.01"
                min={0}
                value={reorderQuantity}
                onChange={(e) => setReorderQuantity(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Avg Cost (₹)</label>
              <Input
                type="number"
                step="0.01"
                min={0}
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium text-[#57534E]">Description</label>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[#9A3412]"
            />
            <span>Active Item</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingItem ? 'Update Item' : 'Create Item'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
