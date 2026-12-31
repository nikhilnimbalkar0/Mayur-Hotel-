import { useCallback, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchFilterBar } from '@/components/common/SearchFilterBar';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { OnlineOrderCard } from '@/features/online-orders/components/OnlineOrderCard';
import { OnlineOrderDetailDrawer } from '@/features/online-orders/components/OnlineOrderDetailDrawer';
import { OnlineOrderSummaryCards } from '@/features/online-orders/components/OnlineOrderSummaryCards';
import {
  calculateOnlineOrderSummary,
  filterOnlineOrders,
  type OnlineOrderTab,
} from '@/features/online-orders/utils';
import { useAsyncData } from '@/hooks/useAsyncData';
import { orderService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import type { Order } from '@/types';
import { cn } from '@/utils/cn';

export function OnlineOrdersPage() {
  const addToast = useUIStore((s) => s.addToast);
  const fetchOrders = useCallback(() => orderService.getOnlineOrders(), []);
  const { data: orders, loading, reload } = useAsyncData(fetchOrders, []);

  const [tab, setTab] = useState<OnlineOrderTab>('all');
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [collectTarget, setCollectTarget] = useState<Order | null>(null);

  const summary = useMemo(() => calculateOnlineOrderSummary(orders), [orders]);
  const filtered = useMemo(
    () => filterOnlineOrders(orders, tab, search),
    [orders, tab, search]
  );

  const handleRelease = async (order: Order) => {
    try {
      const { kot } = await orderService.releaseOnlineOrderToKitchen(order.id);
      addToast({
        title: `Released ${order.orderNumber} to Kitchen`,
        description: `Generated ${kot.kotNumber}.`,
        variant: 'success',
      });
      reload();
    } catch (err) {
      addToast({
        title: 'Kitchen release blocked',
        description: err instanceof Error ? err.message : 'Requirements not met.',
        variant: 'warning',
      });
    }
  };

  const handleConfirmCollect = async () => {
    if (!collectTarget) return;
    try {
      const updated = await orderService.recordOnlineOrderCollection(collectTarget.id);
      addToast({
        title: `${updated.orderNumber} marked Collected`,
        variant: 'success',
      });
      setCollectTarget(null);
      reload();
    } catch (err) {
      addToast({
        title: 'Collection blocked',
        description: err instanceof Error ? err.message : 'Order not ready.',
        variant: 'error',
      });
      setCollectTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Online Orders (Pickup Only)"
        description="Confirm customer mobile app orders, manually verify static UPI payments, and release verified orders to Kitchen."
        breadcrumbs={[{ label: 'Manager', to: '/manager/dashboard' }, { label: 'Online Orders' }]}
        actions={
          <Button
            variant="outline"
            onClick={() => {
              reload();
              addToast({ title: 'Online orders refreshed' });
            }}
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            Refresh
          </Button>
        }
      />

      <OnlineOrderSummaryCards summary={summary} />

      <div className="space-y-4">
        <Tabs value={tab} onValueChange={(v) => setTab(v as OnlineOrderTab)}>
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="new-requests">New Requests ({summary.newRequests})</TabsTrigger>
            <TabsTrigger value="confirmation">Confirmation ({summary.awaitingConfirmation})</TabsTrigger>
            <TabsTrigger value="payment">Payment ({summary.pendingVerification + summary.awaitingPayment})</TabsTrigger>
            <TabsTrigger value="kitchen-collection">Kitchen / Collection</TabsTrigger>
            <TabsTrigger value="completed">Completed</TabsTrigger>
            <TabsTrigger value="rejected-cancelled">Rejected / Cancelled ({summary.rejectedCancelled})</TabsTrigger>
            <TabsTrigger value="all">All Orders ({orders.length})</TabsTrigger>
          </TabsList>
        </Tabs>

        <SearchFilterBar
          search={search}
          onSearchChange={setSearch}
          placeholder="Search by order #, customer name, phone, or UTR..."
        />
      </div>

      {loading ? (
        <LoadingState rows={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No online pickup orders in this view"
          description="Try switching tabs or clearing your search query."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((order) => (
            <OnlineOrderCard
              key={order.id}
              order={order}
              onInspect={setSelectedOrder}
              onRelease={handleRelease}
              onCollect={setCollectTarget}
            />
          ))}
        </div>
      )}

      <OnlineOrderDetailDrawer
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        onOrderUpdated={reload}
        onRequestCollect={setCollectTarget}
      />

      {/* Collection Confirmation Dialog */}
      <Dialog open={!!collectTarget} onOpenChange={(o) => !o && setCollectTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Pickup Collection</DialogTitle>
            <DialogDescription>
              Confirm that <strong>{collectTarget?.customerName}</strong> has collected order{' '}
              <strong>{collectTarget?.orderNumber}</strong> at the counter.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCollectTarget(null)}>
              Cancel
            </Button>
            <Button onClick={handleConfirmCollect}>Confirm Collected</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
