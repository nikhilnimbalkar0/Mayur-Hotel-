import { useCallback } from 'react';
import { EmptyState } from '@/components/common/EmptyState';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAsyncData } from '@/hooks/useAsyncData';
import { inventoryService } from '@/services';
import type { InventoryItem } from '@/types';
import { formatDateTime } from '@/utils/format';

interface ItemHistoryDrawerProps {
  item: InventoryItem | null;
  onClose: () => void;
}

export function ItemHistoryDrawer({ item, onClose }: ItemHistoryDrawerProps) {
  const fetchHistory = useCallback(
    () => (item ? inventoryService.getItemStockHistory(item.id) : Promise.resolve([])),
    [item]
  );
  const { data: movements } = useAsyncData(fetchHistory, []);

  return (
    <Dialog open={!!item} onOpenChange={(o) => !o && onClose()}>
      <DialogContent side="right" className="max-w-lg space-y-4">
        {item && (
          <>
            <DialogHeader>
              <DialogTitle>{item.name} — Stock Ledger</DialogTitle>
              <DialogDescription>
                SKU: {item.sku} • Store: {item.locationStock?.store ?? item.currentStock} {item.unit} • Kitchen:{' '}
                {item.locationStock?.kitchen ?? 0} {item.unit}
              </DialogDescription>
            </DialogHeader>

            {movements.length === 0 ? (
              <EmptyState
                title="No movements recorded"
                description="Stock movements for this item will appear here."
              />
            ) : (
              <div className="space-y-2.5 text-xs">
                {movements.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#1C1917]">{m.movementType}</span>
                      <Badge variant={m.direction === 'in' ? 'success' : 'warning'}>
                        {m.direction === 'in' ? '+' : '-'}
                        {m.quantityBase} {item.unit}
                      </Badge>
                    </div>
                    <div className="flex justify-between text-[11px] text-[#57534E]">
                      <span>
                        Loc: <strong className="capitalize">{m.location}</strong> • Ref:{' '}
                        <span className="font-mono">{m.referenceDoc}</span>
                      </span>
                      <span className="tabular-nums">
                        {m.previousStock} → {m.newStock}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#78716C]">
                      {formatDateTime(m.timestamp)}
                      {m.notes ? ` • ${m.notes}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
