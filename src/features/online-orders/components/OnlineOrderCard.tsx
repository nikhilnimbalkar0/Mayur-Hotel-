import { Clock, Eye, Phone, Send } from 'lucide-react';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { formatElapsedAge, getElapsedMinutes } from '@/features/kitchen/utils';
import { canReleaseOnlineOrderToKitchen } from '@/features/online-orders/utils';
import type { Order } from '@/types';
import { formatDateTime, formatINR } from '@/utils/format';

interface OnlineOrderCardProps {
  order: Order;
  onInspect: (order: Order) => void;
  onRelease: (order: Order) => void;
  onCollect: (order: Order) => void;
}

export function OnlineOrderCard({
  order,
  onInspect,
  onRelease,
  onCollect,
}: OnlineOrderCardProps) {
  const age = formatElapsedAge(getElapsedMinutes(order.createdAt));
  const releaseGate = canReleaseOnlineOrderToKitchen(order);

  return (
    <Card className="flex flex-col justify-between p-4 space-y-3">
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-[#1C1917]">{order.orderNumber}</span>
              <Badge variant="info" className="text-[10px]">
                Pickup Only
              </Badge>
            </div>
            <p className="mt-0.5 text-[11px] text-[#78716C]">{formatDateTime(order.createdAt)}</p>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-[#78716C]">
            <Clock className="h-3 w-3" /> {age}
          </span>
        </div>

        <div className="text-xs space-y-1">
          <p className="font-semibold text-[#1C1917]">{order.customerName}</p>
          <a
            href={`tel:${order.customerPhone}`}
            className="inline-flex items-center gap-1 text-[#9A3412] hover:underline"
          >
            <Phone className="h-3 w-3" />
            {order.customerPhone}
          </a>
          {order.requestedPickupTime && (
            <p className="text-[11px] text-[#57534E]">
              Requested Pickup: <strong>{order.requestedPickupTime}</strong>
            </p>
          )}
        </div>

        <div className="flex items-center justify-between border-y border-[#F3F0EA] py-2 text-xs">
          <span className="text-[#57534E]">{order.items.length} item(s)</span>
          <span className="font-semibold text-[#1C1917] tabular-nums">
            {formatINR(order.totalAmount, true)}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Badge variant="default" className="text-[10px] capitalize">
            Conf: {(order.customerConfirmationStatus ?? 'new-request').replace('-', ' ')}
          </Badge>
          {order.upiVerificationStatus && order.upiVerificationStatus !== 'not-applicable' ? (
            <StatusBadge status={order.upiVerificationStatus} />
          ) : (
            <StatusBadge status={order.paymentStatus} />
          )}
          <StatusBadge status={order.status} />
          {order.refundStatus === 'refund-required' && (
            <Badge variant="danger" className="text-[10px]">
              Refund Required
            </Badge>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <Button size="sm" variant="outline" onClick={() => onInspect(order)}>
          <Eye className="h-3.5 w-3.5" />
          Manage
        </Button>

        {releaseGate.allowed && (
          <Button size="sm" onClick={() => onRelease(order)}>
            <Send className="h-3.5 w-3.5" />
            Release to Kitchen
          </Button>
        )}

        {order.isReleasedToKitchen && order.status === 'ready' && (
          <Button size="sm" onClick={() => onCollect(order)}>
            Mark Collected
          </Button>
        )}
      </div>
    </Card>
  );
}
