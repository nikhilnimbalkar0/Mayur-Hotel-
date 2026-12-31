import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, SlidersHorizontal } from 'lucide-react';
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
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { KitchenOrderCard } from '@/features/kitchen/components/KitchenOrderCard';
import { KitchenSettingsDialog } from '@/features/kitchen/components/KitchenSettingsDialog';
import { KitchenSummaryCards } from '@/features/kitchen/components/KitchenSummaryCards';
import { KotDetailDialog } from '@/features/kitchen/components/KotDetailDialog';
import {
  calculateKitchenSummary,
  DEFAULT_KITCHEN_SETTINGS,
  filterAndSortKitchenOrders,
  getCompletionActionLabel,
  type KitchenFilters,
  type KitchenTab,
} from '@/features/kitchen/utils';
import { useAsyncData } from '@/hooks/useAsyncData';
import { orderService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import type {
  KitchenItemStatus,
  KitchenSettings,
  KotTicket,
  Order,
  OrderChannel,
  OrderStatus,
} from '@/types';
import { cn } from '@/utils/cn';

const INITIAL_FILTERS: KitchenFilters = {
  search: '',
  tab: 'all',
  channel: 'all',
  date: '',
  sortOrder: 'oldest',
};

export function KitchenPage() {
  const addToast = useUIStore((s) => s.addToast);

  const fetchOrders = useCallback(() => orderService.getKitchenOrders(), []);
  const fetchSettings = useCallback(() => orderService.getKitchenSettings(), []);

  const { data: orders, loading, reload } = useAsyncData(fetchOrders, []);
  const { data: settings, reload: reloadSettings } = useAsyncData<KitchenSettings>(
    fetchSettings,
    DEFAULT_KITCHEN_SETTINGS
  );

  const [filters, setFilters] = useState<KitchenFilters>(INITIAL_FILTERS);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeKot, setActiveKot] = useState<KotTicket | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [completeConfirmOrder, setCompleteConfirmOrder] = useState<Order | null>(null);

  // Lightweight 60-second tick for elapsed preparation age
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  const summary = useMemo(
    () => calculateKitchenSummary(orders, settings, nowMs),
    [orders, settings, nowMs]
  );

  const filteredOrders = useMemo(
    () => filterAndSortKitchenOrders(orders, filters),
    [orders, filters]
  );

  const hasActiveFilters =
    filters.search !== '' ||
    filters.tab !== 'all' ||
    filters.channel !== 'all' ||
    filters.date !== '' ||
    filters.sortOrder !== 'oldest';

  const handleAdvanceStatus = async (order: Order, nextStatus: OrderStatus) => {
    if (nextStatus === 'completed') {
      setCompleteConfirmOrder(order);
      return;
    }
    try {
      const updated = await orderService.updateKitchenOrderStatus(order.id, nextStatus);
      addToast({
        title: `${updated.kotNumber ?? updated.orderNumber} → ${nextStatus}`,
        variant: 'success',
      });
      reload();
    } catch (err) {
      addToast({
        title: 'Status update blocked',
        description: err instanceof Error ? err.message : 'Invalid status transition.',
        variant: 'warning',
      });
    }
  };

  const handleConfirmComplete = async () => {
    if (!completeConfirmOrder) return;
    try {
      const updated = await orderService.updateKitchenOrderStatus(
        completeConfirmOrder.id,
        'completed'
      );
      addToast({
        title: `${updated.orderNumber} marked ${updated.completionLabel ?? 'Completed'}`,
        variant: 'success',
      });
      setCompleteConfirmOrder(null);
      reload();
    } catch (err) {
      addToast({
        title: 'Cannot complete order',
        description: err instanceof Error ? err.message : 'Status update failed.',
        variant: 'error',
      });
      setCompleteConfirmOrder(null);
    }
  };

  const handleUpdateItemStatus = async (
    orderId: string,
    itemIndex: number,
    status: KitchenItemStatus
  ) => {
    try {
      await orderService.updateKitchenItemStatus(orderId, itemIndex, status);
      reload();
    } catch (err) {
      addToast({
        title: 'Item update failed',
        description: err instanceof Error ? err.message : 'Unable to update item.',
        variant: 'error',
      });
    }
  };

  const handleViewKot = async (order: Order) => {
    const kot = await orderService.getKotByOrderId(order.id);
    if (kot) setActiveKot(kot);
  };

  const handlePrintKotDirect = async (order: Order) => {
    const kot = await orderService.generateKot(order.id, true);
    setActiveKot(kot);
  };

  const handleReprintFromDialog = async (kot: KotTicket) => {
    const updated = await orderService.generateKot(kot.orderId, true);
    setActiveKot(updated);
    window.print();
  };

  const handleSaveSettings = async (patch: Partial<KitchenSettings>) => {
    await orderService.updateKitchenSettings(patch);
    reloadSettings();
    addToast({ title: 'Kitchen demo thresholds updated', variant: 'success' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kitchen Display System (KDS)"
        description="Track KOT tickets, item-level preparation, and delay priorities (Demo)."
        breadcrumbs={[{ label: 'Manager', to: '/manager/dashboard' }, { label: 'Kitchen' }]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setSettingsOpen(true)}>
              <SlidersHorizontal className="h-4 w-4" />
              Thresholds
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setNowMs(Date.now());
                reload();
                addToast({ title: 'Kitchen tickets refreshed' });
              }}
            >
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
              Refresh
            </Button>
          </div>
        }
      />

      <KitchenSummaryCards summary={summary} />

      <div className="space-y-4">
        <Tabs
          value={filters.tab}
          onValueChange={(v) => setFilters((f) => ({ ...f, tab: v as KitchenTab }))}
        >
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="all">All ({orders.length})</TabsTrigger>
            <TabsTrigger value="new">New ({summary.newOrders})</TabsTrigger>
            <TabsTrigger value="preparing">Preparing ({summary.preparing})</TabsTrigger>
            <TabsTrigger value="ready">Ready ({summary.ready})</TabsTrigger>
            <TabsTrigger value="completed">Completed ({summary.completed})</TabsTrigger>
          </TabsList>
        </Tabs>

        <SearchFilterBar
          search={filters.search}
          onSearchChange={(search) => setFilters((f) => ({ ...f, search }))}
          placeholder="Search by order # or KOT #..."
          filters={
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by order type"
                value={filters.channel}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, channel: e.target.value as 'all' | OrderChannel }))
                }
                className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
              >
                <option value="all">All Order Types</option>
                <option value="dine-in">Dine-in</option>
                <option value="takeaway">Takeaway</option>
                <option value="parcel">Parcel</option>
                <option value="online-pickup">Online Pickup</option>
              </select>

              <Input
                type="date"
                aria-label="Filter by date"
                value={filters.date}
                onChange={(e) => setFilters((f) => ({ ...f, date: e.target.value }))}
                className="h-9 w-36 text-xs"
              />

              <select
                aria-label="Sort kitchen orders"
                value={filters.sortOrder}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, sortOrder: e.target.value as 'oldest' | 'newest' }))
                }
                className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
              >
                <option value="oldest">Oldest First</option>
                <option value="newest">Newest First</option>
              </select>

              {hasActiveFilters && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setFilters(INITIAL_FILTERS)}
                >
                  Clear Filters
                </Button>
              )}
            </div>
          }
        />
      </div>

      {loading ? (
        <LoadingState rows={4} />
      ) : filteredOrders.length === 0 ? (
        <EmptyState
          title="No kitchen tickets found"
          description="No orders match the current tab or filter criteria."
          actionLabel={hasActiveFilters ? 'Clear All Filters' : undefined}
          onAction={hasActiveFilters ? () => setFilters(INITIAL_FILTERS) : undefined}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredOrders.map((order) => (
            <KitchenOrderCard
              key={order.id}
              order={order}
              settings={settings}
              nowMs={nowMs}
              onAdvanceStatus={handleAdvanceStatus}
              onUpdateItemStatus={handleUpdateItemStatus}
              onViewKot={handleViewKot}
              onPrintKot={handlePrintKotDirect}
            />
          ))}
        </div>
      )}

      <KotDetailDialog
        kot={activeKot}
        onClose={() => setActiveKot(null)}
        onReprint={handleReprintFromDialog}
      />

      <KitchenSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={settings}
        onSave={handleSaveSettings}
      />

      {/* Completion Confirmation Dialog */}
      <Dialog
        open={!!completeConfirmOrder}
        onOpenChange={(open) => !open && setCompleteConfirmOrder(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Mark Order{' '}
              {completeConfirmOrder
                ? getCompletionActionLabel(completeConfirmOrder.channel)
                : 'Completed'}
            </DialogTitle>
            <DialogDescription>
              Confirm that order{' '}
              <strong>{completeConfirmOrder?.orderNumber}</strong> has been{' '}
              {completeConfirmOrder?.channel === 'dine-in' ? 'served to the table' : 'collected by the customer'}. Payment status will remain unchanged.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCompleteConfirmOrder(null)}>
              Cancel
            </Button>
            <Button onClick={handleConfirmComplete}>
              Confirm{' '}
              {completeConfirmOrder
                ? getCompletionActionLabel(completeConfirmOrder.channel)
                : 'Complete'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
