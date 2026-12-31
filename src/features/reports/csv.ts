import type { Expense, InventoryItem, PayrollRecord } from '@/types';
import type { DailySalesRow } from './utils';

export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvContent(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...dataLines].join('\n');
}

export function buildSalesReportCsv(dailyRows: DailySalesRow[]): string {
  return buildCsvContent(
    [
      'Date',
      'Order Count',
      'Gross Order Value (INR)',
      'Completed Sales (INR)',
      'Collected Payments (INR)',
      'Outstanding Balance (INR)',
    ],
    dailyRows.map((r) => [
      r.date,
      r.orderCount,
      r.grossOrderValue.toFixed(2),
      r.completedSales.toFixed(2),
      r.collectedPayments.toFixed(2),
      r.outstandingBalance.toFixed(2),
    ])
  );
}

export function buildInventoryCsv(items: InventoryItem[]): string {
  return buildCsvContent(
    [
      'ID',
      'SKU',
      'Name',
      'Category',
      'Store Stock',
      'Kitchen Stock',
      'Total Stock',
      'Unit',
      'Configured Unit Cost (INR)',
      'Stock Value (INR)',
      'Status',
    ],
    items.map((i) => [
      i.id,
      i.sku,
      i.name,
      i.category,
      i.locationStock?.store ?? i.currentStock,
      i.locationStock?.kitchen ?? 0,
      i.currentStock,
      i.unit,
      i.unitCost.toFixed(2),
      (i.currentStock * i.unitCost).toFixed(2),
      i.isActive === false ? 'Inactive' : 'Active',
    ])
  );
}

export function buildExpensesCsv(expenses: Expense[]): string {
  return buildCsvContent(
    ['ID', 'Date', 'Category', 'Description', 'Vendor', 'Amount (INR)', 'Method', 'Reference', 'Status', 'Recorded By'],
    expenses.map((e) => [
      e.id,
      e.date,
      e.category,
      e.title,
      e.vendor ?? '',
      e.amount.toFixed(2),
      e.paymentMode,
      e.referenceNumber ?? '',
      e.status ?? 'paid',
      e.recordedBy,
    ])
  );
}

export function buildPayrollCsv(records: PayrollRecord[]): string {
  return buildCsvContent(
    [
      'Payroll ID',
      'Employee',
      'Role',
      'Department',
      'Period',
      'Base Salary (INR)',
      'Allowances (INR)',
      'Deductions (INR)',
      'Advance Adj (INR)',
      'Net Payable (INR)',
      'Paid Amount (INR)',
      'Remaining (INR)',
      'Status',
    ],
    records.map((p) => [
      p.payrollNumber,
      p.employeeSnapshot.name,
      p.employeeSnapshot.role,
      p.employeeSnapshot.department,
      p.salaryPeriod,
      p.baseSalary.toFixed(2),
      p.allowances.toFixed(2),
      p.deductions.toFixed(2),
      p.advanceAdjustment.toFixed(2),
      p.netPayable.toFixed(2),
      p.paidAmount.toFixed(2),
      p.remainingAmount.toFixed(2),
      p.status,
    ])
  );
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
