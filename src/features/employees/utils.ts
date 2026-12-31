import type { Employee, PayrollRecord } from '@/types';

export interface EmployeeSummaryMetrics {
  totalEmployees: number;
  activeEmployees: number;
  inactiveEmployees: number;
  kitchenStaff: number;
  serviceStaff: number;
  otherStaff: number;
  currentMonthPayrollTotal: number;
}

export function calculatePayrollNetPayable(
  baseSalary: number,
  allowances: number,
  deductions: number,
  advanceAdjustment: number
): number {
  return Number((baseSalary + allowances - deductions - advanceAdjustment).toFixed(2));
}

export function calculatePayrollPaidTotal(payrollRecords: PayrollRecord[]): number {
  return Number(
    payrollRecords
      .filter((p) => p.status !== 'cancelled')
      .reduce((sum, p) => sum + p.paidAmount, 0)
      .toFixed(2)
  );
}

export function calculateEmployeeSummary(
  employees: Employee[],
  payrollRecords: PayrollRecord[],
  currentPeriod: string
): EmployeeSummaryMetrics {
  const activeEmployees = employees.filter((e) => e.isActive !== false);
  const inactiveEmployees = employees.filter((e) => e.isActive === false);
  const kitchenStaff = activeEmployees.filter((e) => e.department === 'Kitchen').length;
  const serviceStaff = activeEmployees.filter((e) => e.department === 'Service').length;
  const otherStaff = activeEmployees.length - kitchenStaff - serviceStaff;

  const periodPayroll = payrollRecords.filter(
    (p) => p.salaryPeriod === currentPeriod && p.status !== 'cancelled'
  );
  const currentMonthPayrollTotal =
    periodPayroll.length > 0
      ? Number(periodPayroll.reduce((s, p) => s + p.netPayable, 0).toFixed(2))
      : Number(activeEmployees.reduce((s, e) => s + e.monthlySalary, 0).toFixed(2));

  return {
    totalEmployees: employees.length,
    activeEmployees: activeEmployees.length,
    inactiveEmployees: inactiveEmployees.length,
    kitchenStaff,
    serviceStaff,
    otherStaff,
    currentMonthPayrollTotal,
  };
}
