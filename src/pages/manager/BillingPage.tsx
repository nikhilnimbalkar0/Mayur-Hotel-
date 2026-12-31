import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, CreditCard, Eye, RefreshCw } from 'lucide-react';
import { LoadingState } from '@/components/common/LoadingState';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchFilterBar } from '@/components/common/SearchFilterBar';
import { DataTable, type ColumnDef } from '@/components/data-display/DataTable';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BillingSummaryCards } from '@/features/billing/components/BillingSummaryCards';
import { DailyCollectionTab } from '@/features/billing/components/DailyCollectionTab';
import { InvoiceDetailDrawer } from '@/features/billing/components/InvoiceDetailDrawer';
import { RecordPaymentDialog } from '@/features/billing/components/RecordPaymentDialog';
import { RefundManagementTab } from '@/features/billing/components/RefundManagementTab';
import {
  calculateBillingSummary,
  filterAndSortInvoices,
  type InvoiceFilters,
} from '@/features/billing/utils';
import { isWithinDateRange, resolveDateRange } from '@/features/dashboard/calculations';
import type { DateFilterPreset } from '@/features/dashboard/types';
import { useAsyncData } from '@/hooks/useAsyncData';
import { orderService, paymentService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import type { Invoice, OrderChannel } from '@/types';
import { cn } from '@/utils/cn';
import { formatDateTime, formatINR } from '@/utils/format';

const PRESETS: { key: DateFilterPreset; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: 'Last 7 Days' },
  { key: '30d', label: 'Last 30 Days' },
  { key: 'month', label: 'This Month' },
  { key: 'custom', label: 'Custom Range' },
];

const INITIAL_FILTERS: InvoiceFilters = {
  search: '',
  orderType: 'all',
  status: 'all',
  date: '',
  sortBy: 'date-desc',
};

const PAGE_SIZE = 10;

export function BillingPage() {
  const addToast = useUIStore((s) => s.addToast);

  const fetchInvoices = useCallback(() => paymentService.getInvoices(), []);
  const fetchTransactions = useCallback(() => paymentService.getPaymentTransactions(), []);
  const fetchRefunds = useCallback(() => paymentService.getRefunds(), []);
  const fetchOrders = useCallback(() => orderService.getOrders(), []);

  const { data: invoices, loading: invLoading, reload: reloadInv } = useAsyncData(fetchInvoices, []);
  const { data: transactions, reload: reloadTxns } = useAsyncData(fetchTransactions, []);
  const { data: refunds, loading: refLoading, reload: reloadRef } = useAsyncData(fetchRefunds, []);
  const { data: orders, reload: reloadOrd } = useAsyncData(fetchOrders, []);

  const reloadAll = useCallback(() => {
    reloadInv();
    reloadTxns();
    reloadRef();
    reloadOrd();
  }, [reloadInv, reloadTxns, reloadRef, reloadOrd]);

  const [preset, setPreset] = useState<DateFilterPreset>('30d');
  const [customStart, setCustomStart] = useState('2026-12-24');
  const [customEnd, setCustomEnd] = useState('2026-12-31');

  const dateRange = useMemo(
    () => resolveDateRange(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

  const summary = useMemo(
    () => calculateBillingSummary(invoices, transactions, refunds, dateRange),
    [invoices, transactions, refunds, dateRange]
  );

  const [filters, setFilters] = useState<InvoiceFilters>(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [detailInvoice, setDetailInvoice] = useState<Invoice | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<Invoice | null>(null);

  const rangedInvoices = useMemo(
    () => invoices.filter((inv) => isWithinDateRange(inv.date, dateRange)),
    [invoices, dateRange]
  );

  const filteredInvoices = useMemo(
    () => filterAndSortInvoices(rangedInvoices, filters),
    [rangedInvoices, filters]
  );

  const totalPages = Math.max(1, Math.ceil(filteredInvoices.length / PAGE_SIZE));
  useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [page, totalPages]);

  const pagedInvoices = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredInvoices.slice(start, start + PAGE_SIZE);
  }, [filteredInvoices, page]);

  const hasActiveFilters =
    filters.search !== '' ||
    filters.orderType !== 'all' ||
    filters.status !== 'all' ||
    filters.date !== '' ||
    filters.sortBy !== 'date-desc';

  const columns: ColumnDef<Invoice>[] = [
    {
      key: 'inv',
      header: 'Invoice #',
      cell: (r) => <span className="font-semibold text-[#1C1917]">{r.invoiceNumber}</span>,
    },
    {
      key: 'ord',
      header: 'Order #',
      cell: (r) => <span className="text-xs text-[#57534E]">{r.orderNumber}</span>,
    },
    {
      key: 'type',
      header: 'Order Type',
      cell: (r) => (
        <span className="text-xs capitalize text-[#57534E]">
          {(r.orderType ?? 'dine-in').replace('-', ' ')}
        </span>
      ),
    },
    {
      key: 'cust',
      header: 'Customer',
      cell: (r) => <span className="font-medium">{r.customerName}</span>,
    },
    {
      key: 'date',
      header: 'Invoice Date',
      cell: (r) => <span className="text-xs text-[#78716C]">{formatDateTime(r.date)}</span>,
    },
    {
      key: 'sub',
      header: 'Subtotal',
      cell: (r) => <span className="text-xs tabular-nums">{formatINR(r.subtotal, true)}</span>,
    },
    {
      key: 'disc',
      header: 'Discount',
      cell: (r) => (
        <span className="text-xs tabular-nums text-[#57534E]">
          {formatINR(r.discountAmount ?? 0, true)}
        </span>
      ),
    },
    {
      key: 'gst',
      header: 'GST',
      cell: (r) => <span className="text-xs tabular-nums">{formatINR(r.cgst + r.sgst, true)}</span>,
    },
    {
      key: 'round',
      header: 'Round Off',
      cell: (r) => (
        <span className="text-xs tabular-nums text-[#78716C]">
          {formatINR(r.roundOff ?? 0, true)}
        </span>
      ),
    },
    {
      key: 'total',
      header: 'Grand Total',
      cell: (r) => <span className="font-semibold tabular-nums">{formatINR(r.totalAmount, true)}</span>,
    },
    {
      key: 'paid',
      header: 'Amount Paid',
      cell: (r) => (
        <span className="text-xs font-medium text-emerald-800 tabular-nums">
          {formatINR(r.amountPaid ?? 0, true)}
        </span>
      ),
    },
    {
      key: 'due',
      header: 'Balance Due',
      cell: (r) => (
        <span className="text-xs font-semibold text-[#9A3412] tabular-nums">
          {formatINR(r.balanceDue ?? 0, true)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Payment Status',
      cell: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (r) => (
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="outline" onClick={() => setDetailInvoice(r)}>
            <Eye className="h-3.5 w-3.5" />
          </Button>
          {!r.isCancelled && (r.balanceDue ?? 0) > 0 && (
            <Button size="sm" onClick={() => setPaymentTarget(r)}>
              <CreditCard className="h-3.5 w-3.5" />
              Pay
            </Button>
          )}
        </div>
      ),
    },
  ];

  const detailOrder = detailInvoice
    ? orders.find((o) => o.orderNumber === detailInvoice.orderNumber) ?? null
    : null;
  const detailTxns = detailInvoice
    ? transactions.filter((t) => t.invoiceNumber === detailInvoice.invoiceNumber)
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Billing & GST Invoices"
        description="Manage invoices, record additional payments, review daily collections, and track refunds (Demo)."
        breadcrumbs={[{ label: 'Manager', to: '/manager/dashboard' }, { label: 'Billing' }]}
        actions={
          <Button
            variant="outline"
            onClick={() => {
              reloadAll();
              addToast({ title: 'Billing records refreshed' });
            }}
          >
            <RefreshCw className={cn('h-4 w-4', invLoading && 'animate-spin')} />
            Refresh
          </Button>
        }
      />

      {/* Date Filter Bar */}
      <Card className="p-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#57534E]">
              <Calendar className="h-3.5 w-3.5 text-[#9A3412]" />
              Period:
            </span>
            {PRESETS.map((p) => {
              const isActive = preset === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setPreset(p.key)}
                  className={cn(
                    'inline-flex h-8 items-center justify-center rounded-md px-3 text-xs font-medium transition-colors cursor-pointer',
                    isActive
                      ? 'bg-[#9A3412] text-white hover:bg-[#7C2D12]'
                      : 'border border-[#D6D3D1] bg-white text-[#1C1917] hover:bg-[#F3F0EA]'
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {preset === 'custom' ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Input
                type="date"
                aria-label="Start date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="w-36 h-8 text-xs"
              />
              <span className="text-[#78716C]">to</span>
              <Input
                type="date"
                aria-label="End date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="w-36 h-8 text-xs"
              />
            </div>
          ) : (
            <span className="text-xs text-[#78716C]">
              Showing <strong>{dateRange.startDate}</strong> to <strong>{dateRange.endDate}</strong>
            </span>
          )}
        </div>
      </Card>

      <BillingSummaryCards summary={summary} />

      <Tabs defaultValue="invoices">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="invoices">Invoices ({filteredInvoices.length})</TabsTrigger>
          <TabsTrigger value="daily">Daily Collection</TabsTrigger>
          <TabsTrigger value="refunds">Refunds ({refunds.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="invoices" className="space-y-4">
          <SearchFilterBar
            search={filters.search}
            onSearchChange={(search) => {
              setFilters((f) => ({ ...f, search }));
              setPage(1);
            }}
            placeholder="Search by invoice #, order #, or customer..."
            filters={
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter by order type"
                  value={filters.orderType}
                  onChange={(e) => {
                    setFilters((f) => ({
                      ...f,
                      orderType: e.target.value as 'all' | OrderChannel,
                    }));
                    setPage(1);
                  }}
                  className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
                >
                  <option value="all">All Order Types</option>
                  <option value="dine-in">Dine-in</option>
                  <option value="takeaway">Takeaway</option>
                  <option value="parcel">Parcel</option>
                  <option value="online-pickup">Online Pickup</option>
                </select>

                <select
                  aria-label="Filter by invoice status"
                  value={filters.status}
                  onChange={(e) => {
                    setFilters((f) => ({
                      ...f,
                      status: e.target.value as InvoiceFilters['status'],
                    }));
                    setPage(1);
                  }}
                  className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
                >
                  <option value="all">All Statuses</option>
                  <option value="paid">Paid</option>
                  <option value="partially-paid">Partially Paid</option>
                  <option value="unpaid">Unpaid</option>
                  <option value="void">Void / Cancelled</option>
                </select>

                <Input
                  type="date"
                  aria-label="Filter by invoice date"
                  value={filters.date}
                  onChange={(e) => {
                    setFilters((f) => ({ ...f, date: e.target.value }));
                    setPage(1);
                  }}
                  className="h-9 w-36 text-xs"
                />

                <select
                  aria-label="Sort invoices"
                  value={filters.sortBy}
                  onChange={(e) =>
                    setFilters((f) => ({
                      ...f,
                      sortBy: e.target.value as InvoiceFilters['sortBy'],
                    }))
                  }
                  className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
                >
                  <option value="date-desc">Sort: Newest</option>
                  <option value="date-asc">Sort: Oldest</option>
                  <option value="amount-desc">Sort: Grand Total</option>
                  <option value="balance-desc">Sort: Balance Due</option>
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

          {invLoading ? (
            <LoadingState rows={5} />
          ) : (
            <DataTable
              data={pagedInvoices}
              columns={columns}
              keyExtractor={(r) => r.id}
              loading={invLoading}
              emptyTitle="No invoices in this period"
              emptyDescription="Adjust your date filter or search query."
              onRowClick={(r) => setDetailInvoice(r)}
            />
          )}

          {filteredInvoices.length > PAGE_SIZE && (
            <div className="flex items-center justify-between text-xs text-[#57534E]">
              <span>
                Showing {(page - 1) * PAGE_SIZE + 1}–
                {Math.min(page * PAGE_SIZE, filteredInvoices.length)} of {filteredInvoices.length}{' '}
                invoices
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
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
        </TabsContent>

        <TabsContent value="daily">
          <DailyCollectionTab />
        </TabsContent>

        <TabsContent value="refunds">
          <RefundManagementTab
            refunds={refunds}
            invoices={invoices}
            loading={refLoading}
            onReload={reloadAll}
          />
        </TabsContent>
      </Tabs>

      <InvoiceDetailDrawer
        invoice={detailInvoice}
        order={detailOrder}
        transactions={detailTxns}
        onClose={() => setDetailInvoice(null)}
        onRecordPayment={(inv) => setPaymentTarget(inv)}
      />

      <RecordPaymentDialog
        invoice={paymentTarget}
        onClose={() => setPaymentTarget(null)}
        onSuccess={reloadAll}
      />
    </div>
  );
}
