import { isWithinDateRange, toLocalDateKey } from '@/features/dashboard/calculations';
import type { DashboardDateRange } from '@/features/dashboard/types';
import type { Expense, ExpenseStatus } from '@/types';

export const STANDARD_EXPENSE_CATEGORIES: string[] = [
  'Rent',
  'Electricity',
  'Water',
  'Gas',
  'Raw Materials',
  'Vegetables',
  'Groceries',
  'Staff Salary',
  'Maintenance',
  'Transport',
  'Internet / Telephone',
  'Cleaning',
  'Marketing',
  'Miscellaneous',
  'Utilities',
  'Ingredients',
  'Staff Welfare',
];

export function isPaidExpense(expense: Expense): boolean {
  return !expense.status || expense.status === 'paid';
}

export function isExcludedExpense(expense: Expense): boolean {
  return expense.status === 'rejected' || expense.status === 'cancelled';
}

export interface ExpenseSummaryMetrics {
  todayExpenses: number;
  thisMonthExpenses: number;
  totalPaidExpenses: number;
  pendingExpenses: number;
  approvedExpenses: number;
  paidExpensesCount: number;
  largestCategory: string;
}

export function calculateExpenseSummary(
  expenses: Expense[],
  todayDateKey: string,
  currentMonthPrefix: string
): ExpenseSummaryMetrics {
  const paidExpenses = expenses.filter(isPaidExpense);

  const todayExpenses = Number(
    paidExpenses
      .filter((e) => toLocalDateKey(e.date) === todayDateKey)
      .reduce((s, e) => s + e.amount, 0)
      .toFixed(2)
  );

  const thisMonthExpenses = Number(
    paidExpenses
      .filter((e) => toLocalDateKey(e.date).startsWith(currentMonthPrefix))
      .reduce((s, e) => s + e.amount, 0)
      .toFixed(2)
  );

  const totalPaidExpenses = Number(
    paidExpenses.reduce((s, e) => s + e.amount, 0).toFixed(2)
  );

  const pendingExpenses = Number(
    expenses
      .filter((e) => e.status === 'draft' || e.status === 'pending')
      .reduce((s, e) => s + e.amount, 0)
      .toFixed(2)
  );

  const approvedExpenses = Number(
    expenses
      .filter((e) => e.status === 'approved')
      .reduce((s, e) => s + e.amount, 0)
      .toFixed(2)
  );

  const byCat = new Map<string, number>();
  for (const e of paidExpenses) {
    byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount);
  }
  let largestCategory = 'None';
  let largestAmount = 0;
  for (const [cat, amt] of byCat.entries()) {
    if (amt > largestAmount) {
      largestAmount = amt;
      largestCategory = cat;
    }
  }

  return {
    todayExpenses,
    thisMonthExpenses,
    totalPaidExpenses,
    pendingExpenses,
    approvedExpenses,
    paidExpensesCount: paidExpenses.length,
    largestCategory,
  };
}

export interface ExpenseFilters {
  search: string;
  category: string;
  status: 'all' | ExpenseStatus;
  dateRange?: DashboardDateRange;
}

export function filterExpenses(expenses: Expense[], filters: ExpenseFilters): Expense[] {
  const q = filters.search.trim().toLowerCase();
  return expenses.filter((e) => {
    if (q) {
      const match =
        e.id.toLowerCase().includes(q) ||
        e.title.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        (e.vendor ?? '').toLowerCase().includes(q) ||
        (e.referenceNumber ?? '').toLowerCase().includes(q);
      if (!match) return false;
    }
    if (filters.category !== 'all' && e.category !== filters.category) return false;
    const effStatus: ExpenseStatus = e.status ?? 'paid';
    if (filters.status !== 'all' && effStatus !== filters.status) return false;
    if (filters.dateRange && !isWithinDateRange(e.date, filters.dateRange)) return false;
    return true;
  });
}
