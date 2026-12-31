import { useEffect, useMemo, useState } from 'react';
import { Eye, Printer } from 'lucide-react';
import { SearchFilterBar } from '@/components/common/SearchFilterBar';
import { DataTable, type ColumnDef } from '@/components/data-display/DataTable';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toLocalDateKey } from '@/features/dashboard/calculations';
import type { Order, OrderChannel, PaymentStatus } from '@/types';
import { formatDateTime, formatINR } from '@/utils/format';

interface PosOrderHistoryTabProps {
  orders: Order[];
  loading: boolean;
  onReprintReceipt: (orderId: string) => void;
}

const PAGE_SIZE = 8;

export function PosOrderHistoryTab({
  orders,
  loading,
  onReprintReceipt,
}: PosOrderHistoryTabProps) {
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [channelFilter, setChannelFilter] = useState<'all' | Exclude<OrderChannel, 'online-pickup'>>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentStatus>('all');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (q) {
        const match =
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          (o.invoiceNumber ?? '').toLowerCase().includes(q);
        if (!match) return false;
      }
      if (dateFilter && toLocalDateKey(o.createdAt) !== dateFilter) return false;
      if (channelFilter !== 'all' && o.channel !== channelFilter) return false;
      if (paymentFilter !== 'all' && o.paymentStatus !== paymentFilter) return false;
      return true;
    });
  }, [orders, search, dateFilter, channelFilter, paymentFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [page, totalPages]);

  const paged = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const columns: ColumnDef<Order>[] = [
    {
      key: 'orderNumber',
      header: 'Order #',
      sortValue: (r) => r.orderNumber,
      cell: (r) => (
        <div>
          <p className="font-semibold text-[#1C1917]">{r.orderNumber}</p>
          {r.invoiceNumber && <p className="text-[11px] text-[#78716C]">{r.invoiceNumber}</p>}
        </div>
      ),
    },
    {
      key: 'time',
      header: 'Date & Time',
      sortValue: (r) => r.createdAt,
      cell: (r) => <span className="text-xs text-[#57534E]">{formatDateTime(r.createdAt)}</span>,
    },
    {
      key: 'customer',
      header: 'Customer',
      cell: (r) => <span className="font-medium">{r.customerName}</span>,
    },
    {
      key: 'type',
      header: 'Order Type',
      cell: (r) => (
        <span className="text-xs capitalize text-[#57534E]">
          {r.channel}
          {r.tableNumber ? ` (${r.tableNumber})` : ''}
        </span>
      ),
    },
    {
      key: 'total',
      header: 'Total',
      sortValue: (r) => r.totalAmount,
      cell: (r) => <span className="font-semibold tabular-nums">{formatINR(r.totalAmount, true)}</span>,
    },
    {
      key: 'payment',
      header: 'Payment',
      cell: (r) => <StatusBadge status={r.paymentStatus} />,
    },
    {
      key: 'status',
      header: 'Order Status',
      cell: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (r) => (
        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="outline" onClick={() => onReprintReceipt(r.id)}>
            <Eye className="h-3.5 w-3.5" />
            Details
          </Button>
          <Button size="sm" variant="outline" onClick={() => onReprintReceipt(r.id)}>
            <Printer className="h-3.5 w-3.5" />
            Reprint
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <SearchFilterBar
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        placeholder="Search by order #, invoice #, or customer..."
        filters={
          <div className="flex flex-wrap gap-2">
            <Input
              type="date"
              aria-label="Filter by date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 w-36 text-xs"
            />
            <select
              aria-label="Filter by order type"
              value={channelFilter}
              onChange={(e) => {
                setChannelFilter(e.target.value as typeof channelFilter);
                setPage(1);
              }}
              className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
            >
              <option value="all">All POS Types</option>
              <option value="dine-in">Dine-in</option>
              <option value="takeaway">Takeaway</option>
              <option value="parcel">Parcel</option>
            </select>
            <select
              aria-label="Filter by payment status"
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value as typeof paymentFilter);
                setPage(1);
              }}
              className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
            >
              <option value="all">All Payment Statuses</option>
              <option value="paid">Paid</option>
              <option value="partially-paid">Partially Paid</option>
              <option value="pending-verification">Pending Verification</option>
              <option value="pending">Unpaid</option>
            </select>
          </div>
        }
      />

      <DataTable
        data={paged}
        columns={columns}
        keyExtractor={(r) => r.id}
        loading={loading}
        emptyTitle="No POS orders found"
        emptyDescription="Create an order from the POS Terminal or adjust your filters."
      />

      {filtered.length > PAGE_SIZE && (
        <div className="flex items-center justify-between text-xs text-[#57534E]">
          <span>
            Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of{' '}
            {filtered.length} orders
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
