import { useCallback, useMemo, useState } from 'react';
import {
  Calendar,
  TrendingUp,
  Clock,
  CheckCircle2,
  IndianRupee,
  Tag,
  Plus,
  Eye,
  Edit2,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable, type ColumnDef } from '@/components/data-display/DataTable';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { getLocalDateKey, resolveDateRange } from '@/features/dashboard/calculations';
import type { DateFilterPreset } from '@/features/dashboard/types';
import { ExpenseDetailDrawer } from '@/features/expenses/components/ExpenseDetailDrawer';
import { ExpenseFormDialog } from '@/features/expenses/components/ExpenseFormDialog';
import { calculateExpenseSummary, filterExpenses } from '@/features/expenses/utils';
import { useAsyncData } from '@/hooks/useAsyncData';
import { expenseService } from '@/services';
import type { Expense, ExpenseStatus } from '@/types';
import { formatINR } from '@/utils/format';

export function ExpensesPage() {
  const fetchAll = useCallback(async () => {
    const [expenses, categories] = await Promise.all([
      expenseService.getExpenses(),
      expenseService.getExpenseCategories(),
    ]);
    return { expenses, categories };
  }, []);

  const { data, loading, reload } = useAsyncData(fetchAll, {
    expenses: [],
    categories: [],
  });

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ExpenseStatus>('all');
  const [datePreset, setDatePreset] = useState<'all' | DateFilterPreset>('all');
  const [customStart, setCustomStart] = useState(getLocalDateKey());
  const [customEnd, setCustomEnd] = useState(getLocalDateKey());

  const [formOpen, setFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const todayKey = getLocalDateKey();
  const currentMonthPrefix = todayKey.slice(0, 7);

  const summary = useMemo(
    () => calculateExpenseSummary(data.expenses, todayKey, currentMonthPrefix),
    [data.expenses, todayKey, currentMonthPrefix]
  );

  const dateRange = useMemo(
    () =>
      datePreset === 'all'
        ? undefined
        : resolveDateRange(datePreset, customStart, customEnd),
    [datePreset, customStart, customEnd]
  );

  const filtered = useMemo(
    () =>
      filterExpenses(data.expenses, {
        search,
        category: categoryFilter,
        status: statusFilter,
        dateRange,
      }),
    [data.expenses, search, categoryFilter, statusFilter, dateRange]
  );

  const selectedExpense = useMemo(
    () => (selectedId ? data.expenses.find((e) => e.id === selectedId) ?? null : null),
    [data.expenses, selectedId]
  );

  const columns: ColumnDef<Expense>[] = [
    {
      key: 'id',
      header: 'ID',
      cell: (r) => <span className="font-mono text-[11px] text-[#78716C]">{r.id}</span>,
    },
    {
      key: 'date',
      header: 'Date',
      cell: (r) => <span className="text-xs tabular-nums text-[#78716C]">{r.date}</span>,
    },
    {
      key: 'cat',
      header: 'Category',
      cell: (r) => <span className="text-xs font-medium text-[#57534E]">{r.category}</span>,
    },
    {
      key: 'title',
      header: 'Description',
      cell: (r) => (
        <div>
          <p className="font-medium text-[#1C1917]">{r.title}</p>
          {r.vendor && <p className="text-[11px] text-[#78716C]">{r.vendor}</p>}
        </div>
      ),
    },
    {
      key: 'amt',
      header: 'Amount',
      cell: (r) => <span className="font-semibold tabular-nums">{formatINR(r.amount)}</span>,
    },
    {
      key: 'mode',
      header: 'Method',
      cell: (r) => <span className="text-xs">{r.paymentMode}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      cell: (r) => <StatusBadge status={r.status ?? 'paid'} />,
    },
    {
      key: 'by',
      header: 'Recorded By',
      cell: (r) => <span className="text-xs text-[#57534E]">{r.recordedBy}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (r) => (
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setSelectedId(r.id)}
            title="View details"
          >
            <Eye className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setEditingExpense(r);
              setFormOpen(true);
            }}
            title="Edit expense"
          >
            <Edit2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  const kpis = [
    { label: "Today's Expenses", value: formatINR(summary.todayExpenses), icon: Calendar },
    { label: 'This Month Paid', value: formatINR(summary.thisMonthExpenses), icon: TrendingUp },
    { label: 'Total Paid', value: formatINR(summary.totalPaidExpenses), icon: IndianRupee },
    { label: 'Pending / Draft', value: formatINR(summary.pendingExpenses), icon: Clock },
    { label: 'Approved Unpaid', value: formatINR(summary.approvedExpenses), icon: CheckCircle2 },
    { label: 'Paid Entries', value: summary.paidExpensesCount, icon: CheckCircle2 },
    { label: 'Top Category', value: summary.largestCategory, icon: Tag },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expenses"
        description="Operating expenses, approval workflow, and paid cash-outflow tracking in INR (Demo Data)."
        breadcrumbs={[{ label: 'Manager', to: '/manager/dashboard' }, { label: 'Expenses' }]}
        actions={
          <Button
            onClick={() => {
              setEditingExpense(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Record Expense
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Card key={k.label} className="p-3">
              <div className="flex items-center justify-between text-[#78716C]">
                <span className="text-[11px] font-medium">{k.label}</span>
                <Icon className="h-3.5 w-3.5" />
              </div>
              <p className="mt-1.5 truncate text-base font-bold tabular-nums text-[#1C1917]">
                {k.value}
              </p>
            </Card>
          );
        })}
      </div>

      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ID, description, vendor, category, or ref #..."
            className="w-full sm:max-w-xs"
          />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
          >
            <option value="all">All Categories</option>
            {data.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ExpenseStatus)}
            className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
          >
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="paid">Paid</option>
            <option value="rejected">Rejected</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select
            value={datePreset}
            onChange={(e) => setDatePreset(e.target.value as 'all' | DateFilterPreset)}
            className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
          >
            <option value="all">All Dates</option>
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="month">This Month</option>
            <option value="custom">Custom Range</option>
          </select>
          {datePreset === 'custom' && (
            <div className="flex items-center gap-2">
              <Input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="h-9 w-36 text-xs"
              />
              <span className="text-xs text-[#78716C]">to</span>
              <Input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="h-9 w-36 text-xs"
              />
            </div>
          )}
        </div>
      </Card>

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(r) => r.id}
        loading={loading}
      />

      <ExpenseFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingExpense={editingExpense}
        categories={data.categories}
        onSaved={reload}
      />

      <ExpenseDetailDrawer
        expense={selectedExpense}
        onClose={() => setSelectedId(null)}
        onEdit={() => {
          if (!selectedExpense) return;
          setEditingExpense(selectedExpense);
          setFormOpen(true);
        }}
        onChanged={reload}
      />
    </div>
  );
}
