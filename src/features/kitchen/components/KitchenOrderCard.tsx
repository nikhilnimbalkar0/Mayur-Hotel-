import { AlertTriangle, Clock, FileText, Printer, Users } from 'lucide-react';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  areAllItemsReady,
  classifyOrderDelay,
  formatElapsedAge,
  getCompletionActionLabel,
  getEffectiveItemStatus,
  getElapsedMinutes,
  getItemReadyProgress,
  isHighlightedInstruction,
} from '@/features/kitchen/utils';
import type { KitchenItemStatus, KitchenSettings, Order, OrderStatus } from '@/types';
import { cn } from '@/utils/cn';
import { formatDateTime } from '@/utils/format';

interface KitchenOrderCardProps {
  order: Order;
  settings: KitchenSettings;
  nowMs: number;
  onAdvanceStatus: (order: Order, nextStatus: OrderStatus) => void;
  onUpdateItemStatus: (orderId: string, itemIndex: number, status: KitchenItemStatus) => void;
  onViewKot: (order: Order) => void;
  onPrintKot: (order: Order) => void;
}

export function KitchenOrderCard({
  order,
  settings,
  nowMs,
  onAdvanceStatus,
  onUpdateItemStatus,
  onViewKot,
  onPrintKot,
}: KitchenOrderCardProps) {
  const kotNumber = order.kotNumber ?? `KOT-${order.orderNumber.replace(/^MH-/, '')}`;
  const elapsed = getElapsedMinutes(order.createdAt, nowMs);
  const delaySeverity = classifyOrderDelay(order, settings, nowMs);
  const { readyCount, totalCount } = getItemReadyProgress(order);
  const allReady = areAllItemsReady(order);
  const canTrackItems = order.status === 'pending' || order.status === 'confirmed' || order.status === 'preparing';

  const orderTypeLabel =
    order.channel === 'dine-in'
      ? 'Dine-in'
      : order.channel === 'takeaway'
        ? 'Takeaway'
        : order.channel === 'parcel'
          ? 'Parcel'
          : 'Online Pickup';

  const highlightOrderNote = isHighlightedInstruction(order.notes);

  return (
    <Card
      className={cn(
        'flex flex-col justify-between p-4 space-y-3',
        delaySeverity === 'critical' && 'border-red-300 bg-red-50/20',
        delaySeverity === 'delayed' && 'border-amber-300 bg-amber-50/20'
      )}
    >
      <div className="space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-base font-bold text-[#1C1917]">{order.orderNumber}</span>
              <span className="rounded bg-[#F3F0EA] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#9A3412]">
                {kotNumber}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#78716C]">{formatDateTime(order.createdAt)}</p>
          </div>

          <div className="flex flex-col items-end gap-1">
            <StatusBadge status={order.status} />
            {delaySeverity === 'critical' && (
              <Badge variant="danger" className="text-[10px]">
                <AlertTriangle className="h-3 w-3" /> Critical ({formatElapsedAge(elapsed)})
              </Badge>
            )}
            {delaySeverity === 'delayed' && (
              <Badge variant="warning" className="text-[10px]">
                <Clock className="h-3 w-3" /> Delayed ({formatElapsedAge(elapsed)})
              </Badge>
            )}
            {delaySeverity === 'normal' && order.status !== 'completed' && (
              <span className="inline-flex items-center gap-1 text-[11px] text-[#78716C]">
                <Clock className="h-3 w-3" /> {formatElapsedAge(elapsed)}
              </span>
            )}
          </div>
        </div>

        {/* Channel, Table, Customer & Guest Count */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
          <Badge variant="default" className="text-[11px]">
            {orderTypeLabel}
            {order.channel === 'dine-in' && order.tableNumber ? ` • ${order.tableNumber}` : ''}
          </Badge>
          {order.customerName && <span className="font-medium text-[#1C1917]">{order.customerName}</span>}
          {order.guestCount && (
            <span className="inline-flex items-center gap-1 text-[11px] text-[#78716C]">
              <Users className="h-3 w-3" /> {order.guestCount}
            </span>
          )}
        </div>

        {/* Item Progress */}
        <div className="flex items-center justify-between text-[11px] text-[#57534E]">
          <span>
            {totalCount} item{totalCount === 1 ? '' : 's'}
          </span>
          <span className="font-semibold text-[#1C1917] tabular-nums">
            {readyCount} of {totalCount} items ready
          </span>
        </div>

        {/* Items List */}
        <div className="divide-y divide-[#F3F0EA] border-y border-[#F3F0EA] py-1">
          {order.items.map((item, idx) => {
            const itemStatus = getEffectiveItemStatus(item.kitchenStatus, order.status);
            const highlightItemNote = isHighlightedInstruction(item.notes);

            return (
              <div key={`${item.foodItemId}-${idx}`} className="py-2 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#1C1917] break-words">
                      {item.quantity}x {item.name}
                      {item.selectedVariant ? ` (${item.selectedVariant.name})` : ''}
                    </p>
                    {item.selectedAddOns && item.selectedAddOns.length > 0 && (
                      <p className="text-[11px] text-[#78716C] break-words">
                        + {item.selectedAddOns.map((a) => a.name).join(', ')}
                      </p>
                    )}
                    {item.notes && (
                      <p
                        className={cn(
                          'mt-1 rounded px-1.5 py-0.5 text-[11px] break-words',
                          highlightItemNote
                            ? 'bg-red-50 font-semibold text-red-800 border border-red-200'
                            : 'bg-amber-50 text-amber-900'
                        )}
                      >
                        {item.notes}
                      </p>
                    )}
                  </div>

                  <Badge
                    variant={
                      itemStatus === 'ready'
                        ? 'success'
                        : itemStatus === 'preparing'
                          ? 'brand'
                          : 'default'
                    }
                    className="shrink-0 text-[10px] capitalize"
                  >
                    {itemStatus}
                  </Badge>
                </div>

                {canTrackItems && (
                  <div className="flex gap-1">
                    {(['pending', 'preparing', 'ready'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onUpdateItemStatus(order.id, idx, st)}
                        className={cn(
                          'rounded px-2 py-0.5 text-[10px] font-medium capitalize cursor-pointer transition-colors',
                          itemStatus === st
                            ? 'bg-[#1C1917] text-white'
                            : 'border border-[#E7E5E4] bg-white text-[#57534E] hover:bg-[#F3F0EA]'
                        )}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Order-level notes */}
        {order.notes && (
          <div
            className={cn(
              'rounded-lg px-2.5 py-1.5 text-xs break-words',
              highlightOrderNote
                ? 'border border-red-200 bg-red-50 font-semibold text-red-800'
                : 'border border-amber-200 bg-amber-50 text-amber-950'
            )}
          >
            Kitchen Note: {order.notes}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex gap-1.5">
          <Button size="sm" variant="outline" onClick={() => onViewKot(order)}>
            <FileText className="h-3.5 w-3.5" />
            KOT
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onPrintKot(order)}
            aria-label={`Print KOT for ${order.orderNumber}`}
          >
            <Printer className="h-3.5 w-3.5" />
          </Button>
        </div>

        {(order.status === 'pending' || order.status === 'confirmed') && (
          <Button size="sm" onClick={() => onAdvanceStatus(order, 'preparing')}>
            Start Preparing
          </Button>
        )}

        {order.status === 'preparing' && (
          <Button
            size="sm"
            disabled={!allReady}
            title={allReady ? 'Mark order Ready' : 'Mark all items Ready first'}
            onClick={() => onAdvanceStatus(order, 'ready')}
          >
            Mark Ready
          </Button>
        )}

        {order.status === 'ready' && (
          <Button size="sm" onClick={() => onAdvanceStatus(order, 'completed')}>
            Mark {getCompletionActionLabel(order.channel)}
          </Button>
        )}

        {order.status === 'completed' && (
          <Badge variant="success">{order.completionLabel ?? getCompletionActionLabel(order.channel)}</Badge>
        )}
      </div>
    </Card>
  );
}
