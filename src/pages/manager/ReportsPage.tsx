import { useCallback, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Download,
  IndianRupee,
  TrendingUp,
  Wallet,
  AlertCircle,
  Receipt,
  Users,
  Activity,
  Clock,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable, type ColumnDef } from '@/components/data-display/DataTable';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getLocalDateKey } from '@/features/dashboard/calculations';
import {
  buildExpensesCsv,
  buildInventoryCsv,
  buildPayrollCsv,
  buildSalesReportCsv,
  downloadCsvFile,
} from '@/features/reports/csv';
import {
  buildExpensePayrollReports,
  buildGstReport,
  buildPurchaseInventoryReports,
  buildSalesReports,
  calculateReportSummary,
  resolveReportDateRange,
  type DailySalesRow,
  type ReportDatePreset,
} from '@/features/reports/utils';
import { useAsyncData } from '@/hooks/useAsyncData';
import {
  expenseService,
  foodService,
  inventoryService,
  orderService,
  paymentService,
  payrollService,
} from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import type { Invoice, PayrollRecord, PurchaseOrder } from '@/types';
import { formatINR } from '@/utils/format';

const PRESETS: { id: ReportDatePreset; label: string }[] = [
  { id: 'all', label: 'All Dates' },
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: 'month', label: 'This Month' },
  { id: 'last-month', label: 'Last Month' },
  { id: 'this-year', label: 'This Year' },
  { id: 'custom', label: 'Custom Range' },
];

export function ReportsPage() {
  const addToast = useUIStore((s) => s.addToast);
  const fetchAll = useCallback(async () => {
    const [
      orders,
      invoices,
      transactions,
      refunds,
      foodItems,
      inventory,
      movements,
      purchaseOrders,
      grns,
      returns,
      suppliers,
      transfers,
      adjustments,
      expenses,
      payrollRecords,
    ] = await Promise.all([
      orderService.getOrders(),
      paymentService.getInvoices(),
      paymentService.getTransactions(),
      paymentService.getRefunds(),
      foodService.getFoodItems(),
      inventoryService.getInventory(),
      inventoryService.getStockMovements(),
      inventoryService.getPurchaseOrders(),
      inventoryService.getGoodsReceivedNotes(),
      inventoryService.getPurchaseReturns(),
      inventoryService.getSuppliers(),
      inventoryService.getKitchenStockTransfers(),
      inventoryService.getStockAdjustments(),
      expenseService.getExpenses(),
      payrollService.getPayrollRecords(),
    ]);
    return {
      orders,
      invoices,
      transactions,
      refunds,
      foodItems,
      inventory,
      movements,
      purchaseOrders,
      grns,
      returns,
      suppliers,
      transfers,
      adjustments,
      expenses,
      payrollRecords,
    };
  }, []);

  const { data, loading } = useAsyncData(fetchAll, {
    orders: [],
    invoices: [],
    transactions: [],
    refunds: [],
    foodItems: [],
    inventory: [],
    movements: [],
    purchaseOrders: [],
    grns: [],
    returns: [],
    suppliers: [],
    transfers: [],
    adjustments: [],
    expenses: [],
    payrollRecords: [],
  });

  const [preset, setPreset] = useState<ReportDatePreset>('all');
  const [customStart, setCustomStart] = useState(getLocalDateKey());
  const [customEnd, setCustomEnd] = useState(getLocalDateKey());
  const [tab, setTab] = useState('sales');

  const range = useMemo(
    () => resolveReportDateRange(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

  const summary = useMemo(
    () =>
      calculateReportSummary(
        data.orders,
        data.transactions,
        data.expenses,
        data.payrollRecords,
        range
      ),
    [data, range]
  );

  const salesReport = useMemo(
    () =>
      buildSalesReports(
        data.orders,
        data.transactions,
        data.refunds,
        data.foodItems,
        range
      ),
    [data, range]
  );

  const purchaseInvReport = useMemo(
    () =>
      buildPurchaseInventoryReports(
        data.inventory,
        data.movements,
        data.purchaseOrders,
        data.grns,
        data.returns,
        data.suppliers,
        data.transfers,
        data.adjustments,
        range
      ),
    [data, range]
  );

  const expPayrollReport = useMemo(
    () => buildExpensePayrollReports(data.expenses, data.payrollRecords, range),
    [data, range]
  );

  const gstReport = useMemo(
    () => buildGstReport(data.invoices, range),
    [data.invoices, range]
  );

  const kpiCards = [
    { label: 'Gross Order Value', value: formatINR(summary.grossOrderValue), icon: TrendingUp },
    { label: 'Completed Sales', value: formatINR(summary.completedSales), icon: Receipt },
    {
      label: 'Collected Payments',
      value: formatINR(summary.collectedCustomerPayments),
      icon: Wallet,
    },
    {
      label: 'Customer Outstanding',
      value: formatINR(summary.outstandingCustomerBalance),
      icon: AlertCircle,
    },
    {
      label: 'Operating Expenses Paid',
      value: formatINR(summary.operatingExpensesPaid),
      icon: IndianRupee,
    },
    { label: 'Payroll Paid', value: formatINR(summary.payrollPaid), icon: Users },
    {
      label: 'Net Operating Overview',
      value: formatINR(summary.netOperatingOverview),
      icon: Activity,
    },
    { label: 'Pending Expenses', value: formatINR(summary.pendingExpenses), icon: Clock },
  ];

  const dailyCols: ColumnDef<DailySalesRow>[] = [
    { key: 'date', header: 'Date', cell: (r) => <span className="text-xs font-medium">{r.date}</span> },
    { key: 'cnt', header: 'Orders', cell: (r) => <span className="tabular-nums">{r.orderCount}</span> },
    {
      key: 'gross',
      header: 'Gross Value',
      cell: (r) => <span className="tabular-nums">{formatINR(r.grossOrderValue)}</span>,
    },
    {
      key: 'comp',
      header: 'Completed Sales',
      cell: (r) => <span className="font-semibold tabular-nums">{formatINR(r.completedSales)}</span>,
    },
    {
      key: 'coll',
      header: 'Collected',
      cell: (r) => <span className="tabular-nums text-emerald-700">{formatINR(r.collectedPayments)}</span>,
    },
    {
      key: 'out',
      header: 'Outstanding',
      cell: (r) => <span className="tabular-nums text-amber-700">{formatINR(r.outstandingBalance)}</span>,
    },
  ];

  const poCols: ColumnDef<PurchaseOrder>[] = [
    { key: 'po', header: 'PO #', cell: (r) => <span className="font-mono text-xs">{r.poNumber}</span> },
    { key: 'sup', header: 'Supplier', cell: (r) => <span className="text-xs">{r.supplierName}</span> },
    { key: 'date', header: 'Date', cell: (r) => <span className="text-xs text-[#78716C]">{r.date}</span> },
    { key: 'amt', header: 'Total', cell: (r) => <span className="font-semibold tabular-nums">{formatINR(r.totalAmount)}</span> },
    { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> },
  ];

  const payrollCols: ColumnDef<PayrollRecord>[] = [
    { key: 'id', header: 'Payroll ID', cell: (r) => <span className="font-mono text-xs">{r.payrollNumber}</span> },
    { key: 'emp', header: 'Employee', cell: (r) => <span className="text-xs font-medium">{r.employeeSnapshot.name}</span> },
    { key: 'per', header: 'Period', cell: (r) => <span className="text-xs">{r.salaryPeriod}</span> },
    { key: 'net', header: 'Net Payable', cell: (r) => <span className="tabular-nums">{formatINR(r.netPayable)}</span> },
    { key: 'paid', header: 'Paid', cell: (r) => <span className="tabular-nums text-emerald-700">{formatINR(r.paidAmount)}</span> },
    { key: 'rem', header: 'Pending', cell: (r) => <span className="tabular-nums text-amber-700">{formatINR(r.remainingAmount)}</span> },
    { key: 'st', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> },
  ];

  const gstCols: ColumnDef<Invoice>[] = [
    { key: 'inv', header: 'Invoice #', cell: (r) => <span className="font-mono text-xs">{r.invoiceNumber}</span> },
    { key: 'ord', header: 'Order #', cell: (r) => <span className="text-xs">{r.orderNumber}</span> },
    { key: 'date', header: 'Date', cell: (r) => <span className="text-xs text-[#78716C]">{r.date.slice(0, 10)}</span> },
    { key: 'sub', header: 'Taxable', cell: (r) => <span className="tabular-nums">{formatINR(r.subtotal)}</span> },
    { key: 'cgst', header: 'CGST', cell: (r) => <span className="tabular-nums">{formatINR(r.cgst)}</span> },
    { key: 'sgst', header: 'SGST', cell: (r) => <span className="tabular-nums">{formatINR(r.sgst)}</span> },
    { key: 'tot', header: 'Grand Total', cell: (r) => <span className="font-semibold tabular-nums">{formatINR(r.totalAmount)}</span> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Management Summaries"
        description="Unified operational reporting from single-source-of-truth mock services (Demo Data)."
        breadcrumbs={[{ label: 'Manager', to: '/manager/dashboard' }, { label: 'Reports' }]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                downloadCsvFile(
                  'mayur-sales-report.csv',
                  buildSalesReportCsv(salesReport.dailySales)
                );
                addToast({ title: 'Exported Sales CSV', variant: 'success' });
              }}
            >
              <Download className="h-3.5 w-3.5" />
              Sales CSV
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                downloadCsvFile(
                  'mayur-inventory.csv',
                  buildInventoryCsv(data.inventory)
                );
                addToast({ title: 'Exported Inventory CSV', variant: 'success' });
              }}
            >
              <Download className="h-3.5 w-3.5" />
              Inventory CSV
            </Button>
          </div>
        }
      />

      {/* Date Filters */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                preset === p.id
                  ? 'bg-[#9A3412] text-white'
                  : 'border border-[#E7E5E4] bg-white text-[#57534E] hover:bg-[#FAF8F5]'
              }`}
            >
              {p.label}
            </button>
          ))}
          {preset === 'custom' && (
            <div className="flex items-center gap-2 ml-2">
              <Input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="h-8 w-36 text-xs"
              />
              <span className="text-xs text-[#78716C]">to</span>
              <Input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="h-8 w-36 text-xs"
              />
            </div>
          )}
        </div>
      </Card>

      {/* 8 Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {kpiCards.map((k) => {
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

      <p className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3 py-2 text-xs text-[#57534E]">
        <strong>Net Operating Overview</strong> = Collected Customer Payments − Operating Expenses
        Paid − Payroll Paid. Excluded: cancelled orders, pending manual UPI, unpaid/pending/rejected
        expenses, and pending UPI payroll. This is an operational summary, not audited accounting
        profit.
      </p>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex flex-wrap">
          <TabsTrigger value="sales">Sales &amp; Payments</TabsTrigger>
          <TabsTrigger value="inventory">Purchase &amp; Inventory</TabsTrigger>
          <TabsTrigger value="expenses">Expense &amp; Payroll</TabsTrigger>
          <TabsTrigger value="gst">GST Summary</TabsTrigger>
          <TabsTrigger value="charts">Charts &amp; Trends</TabsTrigger>
        </TabsList>

        {/* Sales Tab */}
        <TabsContent value="sales" className="mt-4 space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="p-4 text-xs space-y-1.5">
              <p className="font-semibold text-[#1C1917]">Online vs Offline Comparison</p>
              <div className="flex justify-between">
                <span>Online Pickup ({salesReport.channelComparison.onlineCount} orders)</span>
                <span className="font-semibold tabular-nums">
                  {formatINR(salesReport.channelComparison.onlineSalesValue)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Offline POS ({salesReport.channelComparison.offlineCount} orders)</span>
                <span className="font-semibold tabular-nums">
                  {formatINR(salesReport.channelComparison.offlineSalesValue)}
                </span>
              </div>
            </Card>

            <Card className="p-4 text-xs space-y-1.5">
              <p className="font-semibold text-[#1C1917]">Payment Method Breakdown</p>
              <div className="flex justify-between">
                <span>Cash Collected</span>
                <span className="font-semibold">{formatINR(salesReport.paymentReport.cashCollected)}</span>
              </div>
              <div className="flex justify-between">
                <span>Verified UPI</span>
                <span className="font-semibold text-emerald-700">
                  {formatINR(salesReport.paymentReport.verifiedUpiCollected)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Pending UPI (Excluded)</span>
                <span className="font-semibold text-amber-700">
                  {formatINR(salesReport.paymentReport.pendingUpiAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Card Collected</span>
                <span className="font-semibold">{formatINR(salesReport.paymentReport.cardCollected)}</span>
              </div>
            </Card>

            <Card className="p-4 text-xs space-y-1.5">
              <p className="font-semibold text-[#1C1917]">Refunds &amp; Split Orders</p>
              <div className="flex justify-between">
                <span>Split Payment Orders</span>
                <span className="font-semibold">{salesReport.paymentReport.splitOrderCount}</span>
              </div>
              <div className="flex justify-between">
                <span>Refunds Completed</span>
                <span className="font-semibold">
                  {formatINR(salesReport.paymentReport.refundCompletedAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Refunds Required</span>
                <span className="font-semibold text-amber-700">
                  {formatINR(salesReport.paymentReport.refundRequiredAmount)}
                </span>
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Daily Sales Report</CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable
                data={salesReport.dailySales}
                columns={dailyCols}
                keyExtractor={(r) => r.date}
                loading={loading}
              />
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card className="p-4">
              <p className="mb-2 text-sm font-semibold text-[#1C1917]">Top Food Items</p>
              <div className="space-y-1.5 text-xs">
                {salesReport.topFoods.slice(0, 6).map((f) => (
                  <div key={f.foodItemId} className="flex justify-between border-b border-[#F5F5F4] py-1">
                    <span>
                      {f.name} ({f.quantitySold} sold)
                    </span>
                    <span className="font-semibold tabular-nums">{formatINR(f.salesValue)}</span>
                  </div>
                ))}
              </div>
            </Card>
            <Card className="p-4">
              <p className="mb-2 text-sm font-semibold text-[#1C1917]">Monthly Sales Summary</p>
              <div className="space-y-1.5 text-xs">
                {salesReport.monthlySales.map((m) => (
                  <div key={m.month} className="flex justify-between border-b border-[#F5F5F4] py-1">
                    <span>
                      {m.month} ({m.orderCount} orders)
                    </span>
                    <span className="font-semibold tabular-nums">
                      Completed: {formatINR(m.completedSales)} • Coll: {formatINR(m.collectedPayments)}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </TabsContent>

        {/* Purchase & Inventory Tab */}
        <TabsContent value="inventory" className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card className="p-3.5">
              <p className="text-[11px] text-[#78716C]">Received GRN Value</p>
              <p className="mt-1 text-base font-bold">
                {formatINR(purchaseInvReport.totalReceivedPurchaseValue)}
              </p>
              <p className="text-[10px] text-[#78716C]">
                Ordered POs: {formatINR(purchaseInvReport.totalOrderedValue)}
              </p>
            </Card>
            <Card className="p-3.5">
              <p className="text-[11px] text-[#78716C]">Purchase Returns</p>
              <p className="mt-1 text-base font-bold">{formatINR(purchaseInvReport.totalReturned)}</p>
            </Card>
            <Card className="p-3.5">
              <p className="text-[11px] text-[#78716C]">Stock Valuation (Configured Unit Cost)</p>
              <p className="mt-1 text-base font-bold">
                {formatINR(purchaseInvReport.totalStockValuation)}
              </p>
            </Card>
            <Card className="p-3.5">
              <p className="text-[11px] text-[#78716C]">Low / Out of Stock</p>
              <p className="mt-1 text-base font-bold">
                {purchaseInvReport.lowStockItems.length} / {purchaseInvReport.outOfStockItems.length}
              </p>
            </Card>
          </div>

          <p className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3 py-2 text-xs text-[#57534E]">
            Stock valuation uses each item&apos;s configured <code>unitCost</code> snapshot (not
            FIFO or moving weighted-average costing).
          </p>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Purchase Order History</CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable
                data={purchaseInvReport.purchaseOrders}
                columns={poCols}
                keyExtractor={(r) => r.id}
              />
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-3 text-xs">
            <Card className="p-4 space-y-1.5">
              <p className="font-semibold text-[#1C1917]">Supplier Purchase Report</p>
              {purchaseInvReport.supplierSummary.map((s) => (
                <div key={s.supplierId} className="flex justify-between">
                  <span>
                    {s.supplierName} ({s.orderCount} POs)
                  </span>
                  <span className="font-semibold">{formatINR(s.totalPurchased)}</span>
                </div>
              ))}
            </Card>
            <Card className="p-4 space-y-1.5">
              <p className="font-semibold text-[#1C1917]">
                GRN &amp; Kitchen Transfers ({purchaseInvReport.grns.length} GRNs /{' '}
                {purchaseInvReport.transfers.length} Transfers)
              </p>
              <p className="text-[#78716C]">
                Adjustments: {purchaseInvReport.adjustments.length} • Wastage/Spoilage entries:{' '}
                {purchaseInvReport.wastageMovements.length}
              </p>
            </Card>
            <Card className="p-4 space-y-1.5">
              <p className="font-semibold text-[#1C1917]">Low / Out-of-Stock Items</p>
              {purchaseInvReport.lowStockItems.concat(purchaseInvReport.outOfStockItems).map((i) => (
                <div key={i.id} className="flex justify-between">
                  <span>{i.name}</span>
                  <Badge variant="warning">
                    {i.currentStock} {i.unit}
                  </Badge>
                </div>
              ))}
            </Card>
          </div>
        </TabsContent>

        {/* Expense & Payroll Tab */}
        <TabsContent value="expenses" className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                downloadCsvFile('mayur-expenses.csv', buildExpensesCsv(data.expenses));
                addToast({ title: 'Exported Expenses CSV', variant: 'success' });
              }}
            >
              <Download className="h-3.5 w-3.5" />
              Export Expenses CSV
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                downloadCsvFile('mayur-payroll.csv', buildPayrollCsv(data.payrollRecords));
                addToast({ title: 'Exported Payroll CSV', variant: 'success' });
              }}
            >
              <Download className="h-3.5 w-3.5" />
              Export Payroll CSV
            </Button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card className="p-4 text-xs space-y-1.5">
              <p className="text-sm font-semibold text-[#1C1917]">Expense Summary</p>
              <div className="flex justify-between">
                <span>Paid Expenses</span>
                <span className="font-semibold">{formatINR(expPayrollReport.paidExpenseTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Pending / Approved Unpaid</span>
                <span className="font-semibold text-amber-700">
                  {formatINR(expPayrollReport.pendingExpenseTotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Rejected / Cancelled (Excluded)</span>
                <span className="font-semibold text-[#78716C]">
                  {formatINR(expPayrollReport.excludedExpenseTotal)}
                </span>
              </div>
              <div className="pt-2 border-t border-[#E7E5E4]">
                <p className="font-semibold mb-1">Category-wise Paid Expenses</p>
                {expPayrollReport.categoryExpenses.map((c) => (
                  <div key={c.category} className="flex justify-between">
                    <span>{c.category}</span>
                    <span className="font-semibold">{formatINR(c.amount)}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-4 text-xs space-y-1.5">
              <p className="text-sm font-semibold text-[#1C1917]">Payroll Summary</p>
              <div className="flex justify-between">
                <span>Total Payroll Generated</span>
                <span className="font-semibold">
                  {formatINR(expPayrollReport.totalPayrollGenerated)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Payroll Paid (Verified)</span>
                <span className="font-semibold text-emerald-700">
                  {formatINR(expPayrollReport.totalPayrollPaid)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Payroll Pending</span>
                <span className="font-semibold text-amber-700">
                  {formatINR(expPayrollReport.totalPayrollPending)}
                </span>
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Employee-wise Payroll Report</CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable
                data={expPayrollReport.payrollRecords}
                columns={payrollCols}
                keyExtractor={(r) => r.id}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* GST Summary Tab */}
        <TabsContent value="gst" className="mt-4 space-y-4">
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
            <strong>Management Summary Only:</strong> GST figures below are aggregated directly
            from historical immutable invoice snapshots and are <strong>not</strong> statutory GST
            filing or compliance certificates.
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Card className="p-3.5">
              <p className="text-[11px] text-[#78716C]">Valid Invoices</p>
              <p className="mt-1 text-base font-bold">{gstReport.invoiceCount}</p>
            </Card>
            <Card className="p-3.5">
              <p className="text-[11px] text-[#78716C]">Taxable Sales</p>
              <p className="mt-1 text-base font-bold">{formatINR(gstReport.taxableSales)}</p>
            </Card>
            <Card className="p-3.5">
              <p className="text-[11px] text-[#78716C]">CGST</p>
              <p className="mt-1 text-base font-bold">{formatINR(gstReport.cgstTotal)}</p>
            </Card>
            <Card className="p-3.5">
              <p className="text-[11px] text-[#78716C]">SGST</p>
              <p className="mt-1 text-base font-bold">{formatINR(gstReport.sgstTotal)}</p>
            </Card>
            <Card className="p-3.5">
              <p className="text-[11px] text-[#78716C]">Total GST (IGST: ₹0)</p>
              <p className="mt-1 text-base font-bold">{formatINR(gstReport.totalGst)}</p>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Invoice-wise GST Details</CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable
                data={gstReport.invoices}
                columns={gstCols}
                keyExtractor={(r) => r.id}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Charts Tab */}
        <TabsContent value="charts" className="mt-4">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Daily Completed Sales vs Collected (INR)</CardTitle>
                <CardDescription>Filtered by selected date range</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={[...salesReport.dailySales].reverse()}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" vertical={false} />
                      <XAxis dataKey="date" stroke="#78716C" fontSize={11} />
                      <YAxis stroke="#78716C" fontSize={11} />
                      <Tooltip formatter={(val) => formatINR(Number(val))} />
                      <Legend />
                      <Bar dataKey="completedSales" name="Completed Sales" fill="#9A3412" />
                      <Bar dataKey="collectedPayments" name="Collected" fill="#15803D" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Paid Expenses by Category (INR)</CardTitle>
                <CardDescription>Excludes unpaid, rejected, and cancelled items</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={expPayrollReport.categoryExpenses}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" vertical={false} />
                      <XAxis dataKey="category" stroke="#78716C" fontSize={11} />
                      <YAxis stroke="#78716C" fontSize={11} />
                      <Tooltip formatter={(val) => formatINR(Number(val))} />
                      <Bar dataKey="amount" name="Paid Expense" fill="#1C1917" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
