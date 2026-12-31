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
import { validateFoodForm } from '@/features/food/utils';
import type { DietaryType, FoodAddOn, FoodCategory, FoodItem, FoodVariant } from '@/types';
import { FoodImagePreview } from './FoodImagePreview';

interface FoodFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingItem: FoodItem | null;
  categories: FoodCategory[];
  existingItems: FoodItem[];
  onSubmit: (payload: Omit<FoodItem, 'id'>, editingId?: string) => Promise<void>;
}

const VARIANT_PRESETS = ['Small', 'Medium', 'Large', 'Half', 'Full'];
const ADDON_PRESETS = ['Extra Cheese', 'Extra Butter', 'Extra Toppings'];

export function FoodFormDialog({
  open,
  onOpenChange,
  editingItem,
  categories,
  existingItems,
  onSubmit,
}: FoodFormDialogProps) {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [price, setPrice] = useState('280');
  const [gstPercent, setGstPercent] = useState('5');
  const [dietary, setDietary] = useState<DietaryType>('veg');
  const [prepTimeMinutes, setPrepTimeMinutes] = useState('15');
  const [isAvailable, setIsAvailable] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [variants, setVariants] = useState<FoodVariant[]>([]);
  const [addOns, setAddOns] = useState<FoodAddOn[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (editingItem) {
      setName(editingItem.name);
      setSku(editingItem.sku);
      setCategoryId(editingItem.categoryId);
      setDescription(editingItem.description);
      setImageUrl(editingItem.imageUrl ?? '');
      setPrice(String(editingItem.price));
      setGstPercent(String(editingItem.gstPercent));
      setDietary(editingItem.dietary);
      setPrepTimeMinutes(String(editingItem.prepTimeMinutes));
      setIsAvailable(editingItem.isAvailable);
      setIsActive(editingItem.isActive);
      setVariants(editingItem.variants ? [...editingItem.variants] : []);
      setAddOns(editingItem.addOns ? [...editingItem.addOns] : []);
    } else {
      setName('');
      setSku(`MH-NEW-${String(existingItems.length + 1).padStart(3, '0')}`);
      setCategoryId(categories[0]?.id ?? '');
      setDescription('');
      setImageUrl('');
      setPrice('280');
      setGstPercent('5');
      setDietary('veg');
      setPrepTimeMinutes('15');
      setIsAvailable(true);
      setIsActive(true);
      setVariants([]);
      setAddOns([]);
    }
  }, [open, editingItem, categories, existingItems.length]);

  const addVariantRow = (presetName = '') => {
    setVariants((prev) => [
      ...prev,
      {
        id: `var-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: presetName || 'Medium',
        additionalPrice: 0,
        isActive: true,
      },
    ]);
  };

  const addAddOnRow = (presetName = '') => {
    setAddOns((prev) => [
      ...prev,
      {
        id: `add-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: presetName || 'Extra Cheese',
        additionalPrice: 40,
        isActive: true,
      },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numPrice = Number(price);
    const numGst = Number(gstPercent);
    const numPrep = Number(prepTimeMinutes);

    const validation = validateFoodForm(
      {
        name,
        sku,
        categoryId,
        price: numPrice,
        gstPercent: numGst,
        prepTimeMinutes: numPrep,
      },
      existingItems,
      editingItem?.id
    );

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    const cat = categories.find((c) => c.id === categoryId);
    setSubmitting(true);
    try {
      await onSubmit(
        {
          sku: sku.trim().toUpperCase(),
          name: name.trim(),
          categoryId,
          categoryName: cat?.name ?? editingItem?.categoryName ?? 'Main Course',
          description: description.trim() || 'Freshly prepared at Mayur Hotel & Kitchen.',
          price: numPrice,
          dietary,
          spiceLevel: editingItem?.spiceLevel ?? 'medium',
          prepTimeMinutes: numPrep,
          isAvailable,
          isActive,
          isPopular: editingItem?.isPopular,
          popularityScore: editingItem?.popularityScore ?? 50,
          gstPercent: numGst,
          imageUrl: imageUrl.trim() || undefined,
          tags: editingItem?.tags ?? ['Demo'],
          variants: variants.filter((v) => v.name.trim()),
          addOns: addOns.filter((a) => a.name.trim()),
        },
        editingItem?.id
      );
      onOpenChange(false);
    } catch (err) {
      setErrors({
        form: err instanceof Error ? err.message : 'Failed to save food item.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editingItem ? 'Edit Food Item' : 'Add Food Item'}</DialogTitle>
          <DialogDescription>
            Configure menu details, pricing, image URL, and optional variants/add-ons (Demo).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errors.form && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {errors.form}
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">
                Food Name *
              </label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Paneer Tikka Masala"
              />
              {errors.name && <p className="mt-1 text-[11px] text-red-700">{errors.name}</p>}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">
                SKU / Item Code *
              </label>
              <Input
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="e.g. MH-MC-010"
              />
              {errors.sku && <p className="mt-1 text-[11px] text-red-700">{errors.sku}</p>}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">
                Category *
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-3 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {errors.categoryId && (
                <p className="mt-1 text-[11px] text-red-700">{errors.categoryId}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">
                Dietary Type
              </label>
              <select
                value={dietary}
                onChange={(e) => setDietary(e.target.value as DietaryType)}
                className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-3 text-sm"
              >
                <option value="veg">Vegetarian</option>
                <option value="non-veg">Non-Vegetarian</option>
                <option value="vegan">Vegan</option>
                <option value="egg">Egg</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">
                Prep Time (mins) *
              </label>
              <Input
                type="number"
                min={1}
                value={prepTimeMinutes}
                onChange={(e) => setPrepTimeMinutes(e.target.value)}
              />
              {errors.prepTimeMinutes && (
                <p className="mt-1 text-[11px] text-red-700">{errors.prepTimeMinutes}</p>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">
                Selling Price (INR) *
              </label>
              <Input
                type="number"
                min={1}
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
              {errors.price && <p className="mt-1 text-[11px] text-red-700">{errors.price}</p>}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">
                GST (%) *
              </label>
              <Input
                type="number"
                min={0}
                max={28}
                step="0.5"
                value={gstPercent}
                onChange={(e) => setGstPercent(e.target.value)}
              />
              {errors.gstPercent && (
                <p className="mt-1 text-[11px] text-red-700">{errors.gstPercent}</p>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#57534E]">
              Description
            </label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short dish description..."
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3 items-start">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-[#57534E]">
                Food Image URL (Optional)
              </label>
              <Input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://example.com/dish.jpg"
              />
              <div className="mt-3 flex flex-wrap gap-4 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAvailable}
                    onChange={(e) => setIsAvailable(e.target.checked)}
                    className="h-4 w-4 accent-[#9A3412]"
                  />
                  <span>Available for ordering</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 accent-[#9A3412]"
                  />
                  <span>Active in catalog</span>
                </label>
              </div>
            </div>
            <FoodImagePreview src={imageUrl} alt={name || 'Preview'} className="h-24 w-full" />
          </div>

          {/* Optional Variants */}
          <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#1C1917]">
                Variants (Optional)
              </span>
              <div className="flex flex-wrap gap-1">
                {VARIANT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => addVariantRow(preset)}
                    className="rounded border border-[#D6D3D1] bg-white px-2 py-0.5 text-[11px] text-[#57534E] hover:bg-[#F3F0EA] cursor-pointer"
                  >
                    + {preset}
                  </button>
                ))}
              </div>
            </div>
            {variants.map((v, idx) => (
              <div key={v.id} className="grid grid-cols-12 gap-2 items-center">
                <Input
                  className="col-span-5 h-8 text-xs"
                  value={v.name}
                  placeholder="Variant name"
                  onChange={(e) =>
                    setVariants((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                    )
                  }
                />
                <Input
                  type="number"
                  className="col-span-3 h-8 text-xs"
                  value={v.additionalPrice}
                  placeholder="+₹"
                  onChange={(e) =>
                    setVariants((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, additionalPrice: Number(e.target.value) || 0 } : row
                      )
                    )
                  }
                />
                <label className="col-span-3 inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={v.isActive}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, isActive: e.target.checked } : row
                        )
                      )
                    }
                    className="accent-[#9A3412]"
                  />
                  Active
                </label>
                <button
                  type="button"
                  aria-label="Remove variant"
                  onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 text-[#78716C] hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Optional Add-ons */}
          <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#1C1917]">
                Add-Ons (Optional)
              </span>
              <div className="flex flex-wrap gap-1">
                {ADDON_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => addAddOnRow(preset)}
                    className="rounded border border-[#D6D3D1] bg-white px-2 py-0.5 text-[11px] text-[#57534E] hover:bg-[#F3F0EA] cursor-pointer"
                  >
                    + {preset}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => addAddOnRow('Custom Add-on')}
                  className="inline-flex items-center gap-0.5 rounded border border-[#D6D3D1] bg-white px-2 py-0.5 text-[11px] text-[#9A3412] hover:bg-[#F3F0EA] cursor-pointer"
                >
                  <Plus className="h-3 w-3" /> Custom
                </button>
              </div>
            </div>
            {addOns.map((a, idx) => (
              <div key={a.id} className="grid grid-cols-12 gap-2 items-center">
                <Input
                  className="col-span-5 h-8 text-xs"
                  value={a.name}
                  placeholder="Add-on name"
                  onChange={(e) =>
                    setAddOns((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                    )
                  }
                />
                <Input
                  type="number"
                  className="col-span-3 h-8 text-xs"
                  value={a.additionalPrice}
                  placeholder="+₹"
                  onChange={(e) =>
                    setAddOns((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, additionalPrice: Number(e.target.value) || 0 } : row
                      )
                    )
                  }
                />
                <label className="col-span-3 inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={a.isActive}
                    onChange={(e) =>
                      setAddOns((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, isActive: e.target.checked } : row
                        )
                      )
                    }
                    className="accent-[#9A3412]"
                  />
                  Active
                </label>
                <button
                  type="button"
                  aria-label="Remove add-on"
                  onClick={() => setAddOns((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 text-[#78716C] hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving...' : editingItem ? 'Update Dish' : 'Create Dish'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
