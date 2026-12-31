import { Clock, Pencil } from 'lucide-react';
import { DietaryBadge } from '@/components/common/DietaryBadge';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { FoodItem } from '@/types';
import { formatINR } from '@/utils/format';
import { FoodImagePreview } from './FoodImagePreview';

interface FoodDetailDialogProps {
  item: FoodItem | null;
  onClose: () => void;
  onEdit: (item: FoodItem) => void;
}

export function FoodDetailDialog({ item, onClose, onEdit }: FoodDetailDialogProps) {
  return (
    <Dialog open={!!item} onOpenChange={(open) => !open && onClose()}>
      <DialogContent side="right">
        {item && (
          <>
            <DialogHeader>
              <DialogTitle>{item.name}</DialogTitle>
              <DialogDescription>
                SKU: <span className="font-mono">{item.sku}</span> • {item.categoryName}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-5 text-sm">
              <FoodImagePreview src={item.imageUrl} alt={item.name} className="h-44 w-full" />

              <div className="flex flex-wrap items-center gap-2">
                <DietaryBadge type={item.dietary} showLabel />
                <StatusBadge status={item.isAvailable ? 'available' : 'unavailable'} />
                <StatusBadge status={item.isActive ? 'active' : 'inactive'} />
              </div>

              <p className="text-xs leading-relaxed text-[#57534E]">{item.description}</p>

              <div className="grid grid-cols-3 gap-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-3 text-xs">
                <div>
                  <p className="text-[#78716C]">Selling Price</p>
                  <p className="mt-0.5 font-semibold text-[#1C1917] tabular-nums">
                    {formatINR(item.price)}
                  </p>
                </div>
                <div>
                  <p className="text-[#78716C]">GST</p>
                  <p className="mt-0.5 font-semibold text-[#1C1917] tabular-nums">
                    {item.gstPercent}%
                  </p>
                </div>
                <div>
                  <p className="text-[#78716C]">Prep Time</p>
                  <p className="mt-0.5 inline-flex items-center gap-1 font-semibold text-[#1C1917]">
                    <Clock className="h-3 w-3 text-[#9A3412]" />
                    {item.prepTimeMinutes}m
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                  Variants ({item.variants?.length ?? 0})
                </h4>
                {item.variants && item.variants.length > 0 ? (
                  <div className="divide-y divide-[#E7E5E4] rounded-lg border border-[#E7E5E4]">
                    {item.variants.map((v) => (
                      <div key={v.id} className="flex items-center justify-between px-3 py-2 text-xs">
                        <span className="font-medium">{v.name}</span>
                        <div className="flex items-center gap-2">
                          <span className="tabular-nums text-[#57534E]">
                            +{formatINR(v.additionalPrice)}
                          </span>
                          <Badge variant={v.isActive ? 'success' : 'default'}>
                            {v.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#78716C]">No variants configured.</p>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                  Add-Ons ({item.addOns?.length ?? 0})
                </h4>
                {item.addOns && item.addOns.length > 0 ? (
                  <div className="divide-y divide-[#E7E5E4] rounded-lg border border-[#E7E5E4]">
                    {item.addOns.map((a) => (
                      <div key={a.id} className="flex items-center justify-between px-3 py-2 text-xs">
                        <span className="font-medium">{a.name}</span>
                        <div className="flex items-center gap-2">
                          <span className="tabular-nums text-[#57534E]">
                            +{formatINR(a.additionalPrice)}
                          </span>
                          <Badge variant={a.isActive ? 'success' : 'default'}>
                            {a.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#78716C]">No add-ons configured.</p>
                )}
              </div>

              <div className="flex justify-end gap-2 border-t border-[#E7E5E4] pt-4">
                <Button variant="outline" onClick={onClose}>
                  Close
                </Button>
                <Button
                  onClick={() => {
                    onClose();
                    onEdit(item);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Item
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
