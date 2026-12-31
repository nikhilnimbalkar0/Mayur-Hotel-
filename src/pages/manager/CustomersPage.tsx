import { useCallback, useMemo, useState } from 'react';
import {
  Users,
  UserCheck,
  UserPlus,
  Repeat,
  IndianRupee,
  AlertCircle,
  Plus,
  Eye,
  Edit2,
  Power,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable, type ColumnDef } from '@/components/data-display/DataTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { CustomerDetailDrawer } from '@/features/customers/components/CustomerDetailDrawer';
import { CustomerFormDialog } from '@/features/customers/components/CustomerFormDialog';
import {
  buildCustomerFinancialView,
  calculateCustomerSummary,
  type CustomerFinancialView,
} from '@/features/customers/utils';
import { getLocalDateKey } from '@/features/dashboard/calculations';
import { useAsyncData } from '@/hooks/useAsyncData';
import { customerService, orderService, paymentService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import type { Customer, CustomerType } from '@/types';
import { formatDate, formatINR } from '@/utils/format';

const PAGE_SIZE = 10;

export function CustomersPage() {
  const addToast = useUIStore((s) => s.addToast);
  const fetchAll = useCallback(async () => {
    const [customers, orders, invoices, transactions, refunds] = await Promise.all([
      customerService.getCustomers(),
      orderService.getOrders(),
      paymentService.getInvoices(),
      paymentService.getTransactions(),
      paymentService.getRefunds(),
    ]);
    return { customers, orders, invoices, transactions, refunds };
  }, []);

  const { data, loading, reload } = useAsyncData(fetchAll, {
    customers: [],
    orders: [],
    invoices: [],
    transactions: [],
    refunds: [],
  });

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | CustomerType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [onlyOutstanding, setOnlyOutstanding] = useState(false);
  const [sortBy, setSortBy] = useState<'name' | 'orders' | 'purchase' | 'last-order'>('name');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const views = useMemo(
    () =>
      data.customers.map((c) =>
        buildCustomerFinancialView(
          c,
          data.orders,
          data.invoices,
          data.transactions,
          data.refunds
        )
      ),
    [data]
  );

  const currentMonthPrefix = getLocalDateKey().slice(0, 7);
  const summary = useMemo(
    () => calculateCustomerSummary(views, currentMonthPrefix),
    [views, currentMonthPrefix]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = views.filter((v) => {
      if (q) {
        const match =
          v.customer.name.toLowerCase().includes(q) ||
          v.customer.phone.toLowerCase().includes(q) ||
          v.customer.email.toLowerCase().includes(q) ||
          v.customer.id.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (typeFilter !== 'all' && v.customerType !== typeFilter) return false;
      if (statusFilter === 'active' && !v.isActive) return false;
      if (statusFilter === 'inactive' && v.isActive) return false;
      if (onlyOutstanding && v.outstandingBalance <= 0) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'orders') return b.validOrderCount - a.validOrderCount;
      if (sortBy === 'purchase') return b.totalPurchaseAmount - a.totalPurchaseAmount;
      if (sortBy === 'last-order') return b.lastOrderDate.localeCompare(a.lastOrderDate);
      return a.customer.name.localeCompare(b.customer.name);
    });
  }, [views, search, typeFilter, statusFilter, onlyOutstanding, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const selectedView = useMemo(
    () => (selectedId ? views.find((v) => v.customer.id === selectedId) ?? null : null),
    [views, selectedId]
  );

  const handleToggleActive = async (v: CustomerFinancialView) => {
    await customerService.setCustomerActive(v.customer.id, !v.isActive);
    addToast({
      title: `${v.customer.name} ${v.isActive ? 'deactivated' : 'activated'}`,
      variant: 'success',
    });
    reload();
  };

  const columns: ColumnDef<CustomerFinancialView>[] = [
    {
      key: 'id',
      header: 'Customer ID',
      cell: (r) => <span className="font-mono text-[11px] text-[#78716C]">{r.customer.id}</span>,
    },
    {
      key: 'name',
      header: 'Customer Name',
      cell: (r) => (
        <div>
          <p className="font-medium text-[#1C1917]">{r.customer.name}</p>
          <p className="text-[11px] text-[#78716C]">{r.customer.email || '—'}</p>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Mobile',
      cell: (r) => <span className="text-xs tabular-nums">{r.customer.phone}</span>,
    },
    {
      key: 'type',
      header: 'Type',
      cell: (r) => (
        <Badge variant="default" className="capitalize">
          {r.customerType === 'corporate' ? 'Business' : r.customerType}
        </Badge>
      ),
    },
    {
      key: 'orders',
      header: 'Orders',
      cell: (r) => <span className="tabular-nums">{r.validOrderCount}</span>,
    },
    {
      key: 'spent',
      header: 'Purchase Amt',
      cell: (r) => (
        <span className="font-semibold tabular-nums">{formatINR(r.totalPurchaseAmount)}</span>
      ),
    },
    {
      key: 'outstanding',
      header: 'Outstanding',
      cell: (r) => (
        <span
          className={`font-semibold tabular-nums ${
            r.outstandingBalance > 0 ? 'text-amber-700' : 'text-emerald-700'
          }`}
        >
          {formatINR(r.outstandingBalance)}
        </span>
      ),
    },
    {
      key: 'lastOrder',
      header: 'Last Order',
      cell: (r) => (
        <span className="text-xs text-[#78716C]">{formatDate(r.lastOrderDate)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (r) => (
        <Badge variant={r.isActive ? 'success' : 'default'}>
          {r.isActive ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (r) => (
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setSelectedId(r.customer.id)}
            title="View details"
          >
            <Eye className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setEditingCustomer(r.customer);
              setFormOpen(true);
            }}
            title="Edit customer"
          >
            <Edit2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleToggleActive(r)}
            title={r.isActive ? 'Deactivate' : 'Activate'}
          >
            <Power className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  const kpis = [
    { label: 'Total Customers', value: summary.totalCustomers, icon: Users },
    { label: 'Active Customers', value: summary.activeCustomers, icon: UserCheck },
    { label: 'New This Month', value: summary.newThisMonth, icon: UserPlus },
    { label: 'Repeat Customers', value: summary.repeatCustomers, icon: Repeat },
    {
      label: 'Total Outstanding',
      value: formatINR(summary.totalOutstandingBalance),
      icon: IndianRupee,
    },
    {
      label: 'With Outstanding',
      value: summary.customersWithOutstanding,
      icon: AlertCircle,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Admin guest directory, financial ledger summary, and outstanding balances (Demo Data)."
        breadcrumbs={[{ label: 'Manager', to: '/manager/dashboard' }, { label: 'Customers' }]}
        actions={
          <Button
            onClick={() => {
              setEditingCustomer(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Customer
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Card key={k.label} className="p-3.5">
              <div className="flex items-center justify-between text-[#78716C]">
                <span className="text-[11px] font-medium">{k.label}</span>
                <Icon className="h-4 w-4" />
              </div>
              <p className="mt-1.5 text-lg font-bold tabular-nums text-[#1C1917]">{k.value}</p>
            </Card>
          );
        })}
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name, mobile, email, or customer ID..."
            className="w-full sm:max-w-xs"
          />
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as 'all' | CustomerType);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
          >
            <option value="all">All Types</option>
            <option value="regular">Regular</option>
            <option value="walk-in">Walk-in</option>
            <option value="corporate">Business / Corporate</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | 'active' | 'inactive');
              setPage(1);
            }}
            className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
          >
            <option value="name">Sort: Name</option>
            <option value="orders">Sort: Total Orders</option>
            <option value="purchase">Sort: Purchase Amount</option>
            <option value="last-order">Sort: Last Order</option>
          </select>
          <label className="flex items-center gap-1.5 text-xs font-medium text-[#57534E] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyOutstanding}
              onChange={(e) => {
                setOnlyOutstanding(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-[#D6D3D1]"
            />
            Outstanding Only
          </label>
        </div>
      </Card>

      <DataTable
        data={paginated}
        columns={columns}
        keyExtractor={(r) => r.customer.id}
        loading={loading}
      />

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-[#78716C]">
          <span>
            Showing {(safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} customers
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      <CustomerFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingCustomer={editingCustomer}
        onSaved={reload}
      />

      <CustomerDetailDrawer
        view={selectedView}
        onClose={() => setSelectedId(null)}
        onEdit={() => {
          if (!selectedView) return;
          setEditingCustomer(selectedView.customer);
          setFormOpen(true);
        }}
        onChanged={reload}
      />
    </div>
  );
}
