import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Eye } from 'lucide-react';
import { SearchFilterBar } from '@/components/common/SearchFilterBar';
import { DataTable, type ColumnDef } from '@/components/data-display/DataTable';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { filterRecentOrders } from '@/features/dashboard/calculations';
import { isOnlineChannel, type DemoActivityItem, type RecentOrderFilters } from '@/features/dashboard/types';
import type { Order, OrderStatus, PaymentStatus } from '@/types';
import { formatDateTime, formatINR, formatTime } from '@/utils/format';

interface RecentOrdersAndActivityProps {
  orders: Order[];
  activities: DemoActivityItem[];
  loading: boolean;
}

export function RecentOrdersAndActivity({
  orders,
  activities,
  loading,
}: RecentOrdersAndActivityProps) {
  const [filters, setFilters] = useState<RecentOrderFilters>({
    search: '',
    channelGroup: 'all',
    orderStatus: 'all',
    paymentStatus: 'all',
  });
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const filteredOrders = useMemo(() => filterRecentOrders(orders, filters), [orders, filters]);

  const columns: ColumnDef<Order>[] = [
    {
      key: 'orderNumber',
      header: 'Order #',
      sortValue: (r) => r.orderNumber,
      cell: (r) => <span className="font-semibold text-[#1C1917]">{r.orderNumber}</span>,
    },
    {
      key: 'customer',
      header: 'Customer',
      sortValue: (r) => r.customerName,
      cell: (r) => (
        <div>
          <p className="font-medium text-[#1C1917]">{r.customerName}</p>
          <p className="text-[11px] text-[#78716C]">{r.customerPhone}</p>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Order Type',
      cell: (r) => (
        <Badge variant={isOnlineChannel(r.channel) ? 'info' : 'default'} className="capitalize">
          {isOnlineChannel(r.channel) ? 'Online Pickup' : `Offline (${r.channel})`}
        </Badge>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      sortValue: (r) => r.totalAmount,
      cell: (r) => <span className="font-semibold tabular-nums">{formatINR(r.totalAmount, true)}</span>,
    },
    {
      key: 'orderStatus',
      header: 'Order Status',
      cell: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'paymentStatus',
      header: 'Payment Status',
      cell: (r) =>
        r.upiVerificationStatus === 'pending-manual-check' ||
        r.upiVerificationStatus === 'rejected' ? (
          <StatusBadge status={r.upiVerificationStatus} />
        ) : (
          <StatusBadge status={r.paymentStatus} />
        ),
    },
    {
      key: 'time',
      header: 'Order Time',
      sortValue: (r) => r.createdAt,
      cell: (r) => <span className="text-xs text-[#57534E]">{formatTime(r.createdAt)}</span>,
    },
    {
      key: 'action',
      header: 'Action',
      cell: (r) => (
        <Button
          size="sm"
          variant="outline"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedOrder(r);
          }}
        >
          <Eye className="h-3.5 w-3.5" />
          View
        </Button>
      ),
    },
  ];

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      {/* Recent Orders Table */}
      <div className="space-y-4 xl:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1C1917]">Recent Orders</h2>
            <p className="text-xs text-[#78716C]">
              Search and filter orders across online mobile pickup and offline POS
            </p>
          </div>
          <div className="flex gap-2 text-xs font-medium text-[#9A3412]">
            <Link to="/manager/online-orders" className="hover:underline">
              Online Orders
            </Link>
            <span>•</span>
            <Link to="/manager/pos" className="hover:underline">
              POS
            </Link>
          </div>
        </div>

        <SearchFilterBar
          search={filters.search}
          onSearchChange={(search) => setFilters((f) => ({ ...f, search }))}
          placeholder="Search by order # or customer name..."
          filters={
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Filter by channel"
                value={filters.channelGroup}
                onChange={(e) =>
                  setFilters((f) => ({
                    ...f,
                    channelGroup: e.target.value as RecentOrderFilters['channelGroup'],
                  }))
                }
                className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
              >
                <option value="all">All Channels</option>
                <option value="online">Online Only</option>
                <option value="offline">Offline Only</option>
              </select>

              <select
                aria-label="Filter by order status"
                value={filters.orderStatus}
                onChange={(e) =>
                  setFilters((f) => ({
                    ...f,
                    orderStatus: e.target.value as 'all' | OrderStatus,
                  }))
                }
                className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
              >
                <option value="all">All Order Statuses</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="preparing">Preparing</option>
                <option value="ready">Ready</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>

              <select
                aria-label="Filter by payment status"
                value={filters.paymentStatus}
                onChange={(e) =>
                  setFilters((f) => ({
                    ...f,
                    paymentStatus: e.target.value as 'all' | PaymentStatus,
                  }))
                }
                className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
              >
                <option value="all">All Payment Statuses</option>
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
                <option value="refunded">Refunded</option>
              </select>
            </div>
          }
        />

        <DataTable
          data={filteredOrders}
          columns={columns}
          keyExtractor={(r) => r.id}
          loading={loading}
          emptyTitle="No matching orders"
          emptyDescription="Adjust your search query, date filter, or status dropdowns."
          onRowClick={(r) => setSelectedOrder(r)}
        />
      </div>

      {/* Recent Activity Timeline */}
      <Card className="h-fit">
        <CardHeader className="flex flex-row items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#9A3412]" />
              Recent Activity
            </CardTitle>
            <CardDescription>Demo operational timeline</CardDescription>
          </div>
          <Badge variant="brand" className="text-[10px]">
            Demo Activity
          </Badge>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {activities.map((act) => (
              <div key={act.id} className="relative pl-4 border-l-2 border-[#E7E5E4]">
                <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-[#9A3412]" />
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#1C1917]">{act.title}</p>
                  <span className="text-[10px] text-[#78716C] shrink-0">
                    {formatTime(act.timestamp)}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#57534E]">{act.description}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Order Details Dialog */}
      <Dialog open={!!selectedOrder} onOpenChange={(open) => !open && setSelectedOrder(null)}>
        <DialogContent>
          {selectedOrder && (
            <>
              <DialogHeader>
                <DialogTitle>Order {selectedOrder.orderNumber}</DialogTitle>
                <DialogDescription>
                  {selectedOrder.customerName} • {formatDateTime(selectedOrder.createdAt)}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FAF8F5] p-3 text-xs">
                  <span>
                    Channel:{' '}
                    <strong className="capitalize">{selectedOrder.channel.replace('-', ' ')}</strong>
                    {selectedOrder.tableNumber ? ` (${selectedOrder.tableNumber})` : ''}
                  </span>
                  <div className="flex gap-1.5">
                    <StatusBadge status={selectedOrder.status} />
                    <StatusBadge status={selectedOrder.paymentStatus} />
                  </div>
                </div>

                <div className="divide-y divide-[#E7E5E4] rounded-lg border border-[#E7E5E4]">
                  {selectedOrder.items.map((item) => (
                    <div key={item.foodItemId} className="flex justify-between px-3 py-2 text-xs">
                      <span>
                        {item.quantity}x {item.name}
                      </span>
                      <span className="font-medium tabular-nums">
                        {formatINR(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex justify-between font-semibold">
                  <span>Total (incl. 5% GST)</span>
                  <span className="tabular-nums">{formatINR(selectedOrder.totalAmount, true)}</span>
                </div>

                <div className="flex flex-wrap justify-end gap-2 pt-2">
                  <Button variant="outline" size="sm" asChild>
                    <Link
                      to={
                        isOnlineChannel(selectedOrder.channel)
                          ? '/manager/online-orders'
                          : '/manager/pos'
                      }
                    >
                      Open in {isOnlineChannel(selectedOrder.channel) ? 'Online Orders' : 'POS'}
                    </Link>
                  </Button>
                  <Button size="sm" asChild>
                    <Link to="/manager/kitchen">Open Kitchen</Link>
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
