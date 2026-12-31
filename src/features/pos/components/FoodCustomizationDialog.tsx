import { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { DietaryBadge } from '@/components/common/DietaryBadge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { FoodItem, OrderItem, OrderItemSelection } from '@/types';
import { cn } from '@/utils/cn';
import { formatINR } from '@/utils/format';

interface FoodCustomizationDialogProps {
  food: FoodItem | null;
  onClose: () => void;
  onConfirm: (item: OrderItem) => void;
}

export function FoodCustomizationDialog({
  food,
  onClose,
  onConfirm,
}: FoodCustomizationDialogProps) {
  const [selectedVariant, setSelectedVariant] = useState<OrderItemSelection | undefined>(undefined);
  const [selectedAddOns, setSelectedAddOns] = useState<OrderItemSelection[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!food) return;
    const activeVariants = (food.variants ?? []).filter((v) => v.isActive);
    setSelectedVariant(
      activeVariants.length > 0
        ? {
            id: activeVariants[0].id,
            name: activeVariants[0].name,
            additionalPrice: activeVariants[0].additionalPrice,
          }
        : undefined
    );
    setSelectedAddOns([]);
    setQuantity(1);
    setNotes('');
  }, [food]);

  if (!food) return null;

  const activeVariants = (food.variants ?? []).filter((v) => v.isActive);
  const activeAddOns = (food.addOns ?? []).filter((a) => a.isActive);

  const unitTotal =
    food.price +
    (selectedVariant?.additionalPrice ?? 0) +
    selectedAddOns.reduce((s, a) => s + a.additionalPrice, 0);

  const toggleAddOn = (addon: OrderItemSelection) => {
    setSelectedAddOns((prev) =>
      prev.some((a) => a.id === addon.id)
        ? prev.filter((a) => a.id !== addon.id)
        : [...prev, addon]
    );
  };

  return (
    <Dialog open={!!food} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <DietaryBadge type={food.dietary} />
            {food.name}
          </DialogTitle>
          <DialogDescription>
            Base Price: {formatINR(food.price)} • GST {food.gstPercent}%
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {activeVariants.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                Select Variant
              </p>
              <div className="grid grid-cols-2 gap-2">
                {activeVariants.map((v) => {
                  const active = selectedVariant?.id === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() =>
                        setSelectedVariant({
                          id: v.id,
                          name: v.name,
                          additionalPrice: v.additionalPrice,
                        })
                      }
                      className={cn(
                        'flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer',
                        active
                          ? 'border-[#9A3412] bg-amber-50 text-[#9A3412]'
                          : 'border-[#E7E5E4] bg-white text-[#1C1917] hover:bg-[#FAF8F5]'
                      )}
                    >
                      <span>{v.name}</span>
                      <span className="tabular-nums">+{formatINR(v.additionalPrice)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeAddOns.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                Add-Ons (Optional)
              </p>
              <div className="space-y-1.5">
                {activeAddOns.map((a) => {
                  const checked = selectedAddOns.some((s) => s.id === a.id);
                  return (
                    <label
                      key={a.id}
                      className="flex items-center justify-between rounded-lg border border-[#E7E5E4] px-3 py-2 text-xs cursor-pointer hover:bg-[#FAF8F5]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            toggleAddOn({
                              id: a.id,
                              name: a.name,
                              additionalPrice: a.additionalPrice,
                            })
                          }
                          className="h-4 w-4 accent-[#9A3412]"
                        />
                        <span className="font-medium text-[#1C1917]">{a.name}</span>
                      </span>
                      <span className="tabular-nums text-[#57534E]">
                        +{formatINR(a.additionalPrice)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-[#57534E]">
              Kitchen Instructions (Optional)
            </label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Less spicy, extra crisp..."
            />
          </div>

          <div className="flex items-center justify-between border-t border-[#E7E5E4] pt-3">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="icon"
                variant="outline"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
              >
                <Minus className="h-3.5 w-3.5" />
              </Button>
              <span className="w-7 text-center text-sm font-semibold tabular-nums">{quantity}</span>
              <Button
                type="button"
                size="icon"
                variant="outline"
                onClick={() => setQuantity((q) => q + 1)}
                aria-label="Increase quantity"
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>

            <Button
              type="button"
              onClick={() => {
                onConfirm({
                  foodItemId: food.id,
                  name: food.name,
                  quantity,
                  unitPrice: food.price,
                  dietary: food.dietary,
                  gstPercent: food.gstPercent,
                  selectedVariant,
                  selectedAddOns,
                  notes: notes.trim() || undefined,
                });
                onClose();
              }}
            >
              Add {formatINR(unitTotal * quantity)}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
