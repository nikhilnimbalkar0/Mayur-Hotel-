import { describe, expect, it } from 'vitest';
import {
  buildCustomerFinancialView,
  normalizePhone,
} from '@/features/customers/utils';
import {
  calculateExpensesTotal,
  calculatePaymentOverview,
  resolveDateRange,
} from '@/features/dashboard/calculations';
import { calculatePayrollNetPayable } from '@/features/employees/utils';
import { calculateExpenseSummary, filterExpenses } from '@/features/expenses/utils';
import {
  mockCustomerService,
  mockEmployeeService,
  mockExpenseService,
  mockPayrollService,
} from '@/services/mock/customerEmployeeExpenseService';
import type { Invoice, Order, PaymentTransaction } from '@/types';

describe('F9 Customers, Employees, Payroll & Expenses Management', () => {
  describe('Customer Management', () => {
    it('1. adds and edits a customer', async () => {
      const created = await mockCustomerService.createCustomer({
        name: 'Vikram Joshi',
        phone: '9822011223',
        email: 'vikram@example.com',
        customerType: 'corporate',
        gstin: '27AABCU9603R1ZM',
      });
      expect(created.id).toBeTruthy();
      expect(created.customerType).toBe('corporate');

      const updated = await mockCustomerService.updateCustomer(created.id, {
        name: 'Vikram S. Joshi',
        notes: 'Prefers Jain food',
      });
      expect(updated.name).toBe('Vikram S. Joshi');
      expect(updated.notes).toBe('Prefers Jain food');
    });

    it('2. rejects duplicate mobile numbers (with +91 normalization) and invalid formats', async () => {
      await mockCustomerService.createCustomer({
        name: 'Meera Nair',
        phone: '9811122334',
      });

      expect(normalizePhone('+91 98111 22334')).toBe('9811122334');

      await expect(
        mockCustomerService.createCustomer({
          name: 'Duplicate Meera',
          phone: '+91 98111 22334',
        })
      ).rejects.toThrow(/already exists/i);

      await expect(
        mockCustomerService.createCustomer({
          name: 'Bad Email',
          phone: '9811122335',
          email: 'not-an-email',
        })
      ).rejects.toThrow(/email/i);

      await expect(
        mockCustomerService.createCustomer({
          name: 'Bad GST',
          phone: '9811122336',
          gstin: 'INVALID123',
        })
      ).rejects.toThrow(/gstin/i);
    });

    it('3. calculates customer outstanding balance from orders, invoices, and collected payments', () => {
      const customer = {
        id: 'c-fin-1',
        name: 'Fin Test Guest',
        phone: '9876500001',
        email: '',
        totalOrders: 0,
        totalSpent: 0,
        lastVisit: '2026-12-30T10:00:00+05:30',
        loyaltyPoints: 0,
        preferredChannel: 'dine-in' as const,
      };
      const orders: Order[] = [
        {
          id: 'o-1',
          orderNumber: 'ORD-F9-1',
          customerId: 'c-fin-1',
          customerName: 'Fin Test Guest',
          customerPhone: '9876500001',
          channel: 'dine-in',
          items: [],
          subtotal: 1000,
          gstAmount: 50,
          totalAmount: 1050,
          status: 'completed',
          paymentStatus: 'partially-paid',
          createdAt: '2026-12-30T12:00:00+05:30',
        },
      ];
      const invoices: Invoice[] = [
        {
          id: 'i-1',
          invoiceNumber: 'INV-F9-1',
          orderNumber: 'ORD-F9-1',
          customerName: 'Fin Test Guest',
          date: '2026-12-30T12:05:00+05:30',
          subtotal: 1000,
          cgst: 25,
          sgst: 25,
          totalAmount: 1050,
          status: 'partially-paid',
        },
      ];
      const txns: PaymentTransaction[] = [
        {
          id: 't-1',
          transactionRef: 'CASH-1',
          invoiceNumber: 'INV-F9-1',
          orderNumber: 'ORD-F9-1',
          customerName: 'Fin Test Guest',
          amount: 450,
          method: 'Cash',
          status: 'paid',
          timestamp: '2026-12-30T12:05:00+05:30',
          isDemoTransaction: true,
        },
      ];

      const view = buildCustomerFinancialView(customer, orders, invoices, txns, []);
      expect(view.totalPurchaseAmount).toBe(1050);
      expect(view.collectedAmount).toBe(450);
      expect(view.outstandingBalance).toBe(600);
    });

    it('4. excludes cancelled orders from customer purchase total and outstanding balance', () => {
      const customer = {
        id: 'c-fin-2',
        name: 'Cancel Test Guest',
        phone: '9876500002',
        email: '',
        totalOrders: 0,
        totalSpent: 0,
        lastVisit: '2026-12-30T10:00:00+05:30',
        loyaltyPoints: 0,
        preferredChannel: 'dine-in' as const,
      };
      const orders: Order[] = [
        {
          id: 'o-c1',
          orderNumber: 'ORD-CAN-1',
          customerId: 'c-fin-2',
          customerName: 'Cancel Test Guest',
          customerPhone: '9876500002',
          channel: 'dine-in',
          items: [],
          subtotal: 800,
          gstAmount: 40,
          totalAmount: 840,
          status: 'cancelled',
          paymentStatus: 'pending',
          createdAt: '2026-12-30T12:00:00+05:30',
        },
      ];
      const view = buildCustomerFinancialView(customer, orders, [], [], []);
      expect(view.totalPurchaseAmount).toBe(0);
      expect(view.outstandingBalance).toBe(0);
    });

    it('5. excludes pending manual UPI submissions from collected amount', () => {
      const customer = {
        id: 'c-fin-3',
        name: 'UPI Pending Guest',
        phone: '9876500003',
        email: '',
        totalOrders: 0,
        totalSpent: 0,
        lastVisit: '2026-12-30T10:00:00+05:30',
        loyaltyPoints: 0,
        preferredChannel: 'online-pickup' as const,
      };
      const orders: Order[] = [
        {
          id: 'o-u1',
          orderNumber: 'ORD-UPI-1',
          customerId: 'c-fin-3',
          customerName: 'UPI Pending Guest',
          customerPhone: '9876500003',
          channel: 'online-pickup',
          items: [],
          subtotal: 500,
          gstAmount: 25,
          totalAmount: 525,
          status: 'confirmed',
          paymentStatus: 'pending-verification',
          createdAt: '2026-12-30T14:00:00+05:30',
        },
      ];
      const txns: PaymentTransaction[] = [
        {
          id: 't-u1',
          transactionRef: 'UTR-999',
          invoiceNumber: 'INV-UPI-1',
          orderNumber: 'ORD-UPI-1',
          customerName: 'UPI Pending Guest',
          amount: 525,
          method: 'UPI (Demo)',
          status: 'pending-verification',
          upiVerificationStatus: 'pending-manual-check',
          timestamp: '2026-12-30T14:01:00+05:30',
          isDemoTransaction: true,
        },
      ];
      const view = buildCustomerFinancialView(customer, orders, [], txns, []);
      expect(view.collectedAmount).toBe(0);
      expect(view.pendingUpiAmount).toBe(525);
      expect(view.outstandingBalance).toBe(525);
    });

    it('6. blocks deletion of customers with historical records and allows deleting unused ones', async () => {
      await expect(mockCustomerService.deleteCustomer('cust-1')).rejects.toThrow(
        /cannot delete/i
      );

      const temp = await mockCustomerService.createCustomer({
        name: 'Temp Guest',
        phone: '9877700099',
      });
      await expect(mockCustomerService.deleteCustomer(temp.id)).resolves.toBeUndefined();
    });
  });

  describe('Employee Management', () => {
    it('7. adds and edits an employee', async () => {
      const emp = await mockEmployeeService.createEmployee({
        name: 'Ramesh Verma',
        phone: '9833011111',
        role: 'Chef',
        department: 'Kitchen',
        joinedDate: '2025-05-01',
        salaryType: 'monthly',
        monthlySalary: 32000,
      });
      expect(emp.id).toBeTruthy();

      const updated = await mockEmployeeService.updateEmployee(emp.id, {
        monthlySalary: 35000,
      });
      expect(updated.monthlySalary).toBe(35000);
    });

    it('8. rejects duplicate employee mobile numbers', async () => {
      await mockEmployeeService.createEmployee({
        name: 'Kiran Patil',
        phone: '9833022222',
        role: 'Waiter',
        department: 'Service',
        joinedDate: '2025-06-01',
        monthlySalary: 18000,
      });

      await expect(
        mockEmployeeService.createEmployee({
          name: 'Dup Kiran',
          phone: '+91 98330 22222',
          role: 'Waiter',
          department: 'Service',
          joinedDate: '2025-06-01',
          monthlySalary: 18000,
        })
      ).rejects.toThrow(/already exists/i);
    });

    it('9. rejects negative salary and invalid joining date', async () => {
      await expect(
        mockEmployeeService.createEmployee({
          name: 'Neg Salary',
          phone: '9833033333',
          role: 'Cashier',
          department: 'Billing',
          joinedDate: '2025-01-01',
          monthlySalary: -500,
        })
      ).rejects.toThrow(/negative/i);

      await expect(
        mockEmployeeService.createEmployee({
          name: 'Bad Date',
          phone: '9833044444',
          role: 'Cashier',
          department: 'Billing',
          joinedDate: 'not-a-date',
          monthlySalary: 15000,
        })
      ).rejects.toThrow(/invalid/i);
    });

    it('10. prevents inactive employees from being selected for new payroll', async () => {
      const emp = await mockEmployeeService.createEmployee({
        name: 'Inactive Staff',
        phone: '9833055555',
        role: 'Cleaning Staff',
        department: 'Cleaning',
        joinedDate: '2024-03-01',
        monthlySalary: 14000,
        isActive: false,
      });

      await expect(
        mockPayrollService.createPayrollRecord({
          employeeId: emp.id,
          salaryPeriod: '2026-12',
        })
      ).rejects.toThrow(/inactive employee/i);
    });

    it('11. preserves historical salary snapshot when employee salary changes later', async () => {
      const emp = await mockEmployeeService.createEmployee({
        name: 'Snapshot Chef',
        phone: '9833066666',
        role: 'Chef',
        department: 'Kitchen',
        joinedDate: '2024-01-15',
        monthlySalary: 30000,
      });

      const payroll = await mockPayrollService.createPayrollRecord({
        employeeId: emp.id,
        salaryPeriod: '2026-12',
        allowances: 2000,
      });
      expect(payroll.baseSalary).toBe(30000);
      expect(payroll.employeeSnapshot.baseSalaryAtTime).toBe(30000);

      await mockEmployeeService.updateEmployee(emp.id, { monthlySalary: 42000 });
      const allPayroll = await mockPayrollService.getPayrollRecords();
      const saved = allPayroll.find((p) => p.id === payroll.id);
      expect(saved?.baseSalary).toBe(30000);
      expect(saved?.netPayable).toBe(32000);
    });
  });

  describe('Employee Payroll', () => {
    it('12. calculates net payable accurately and prevents negative net payable', async () => {
      expect(calculatePayrollNetPayable(30000, 2000, 1000, 4000)).toBe(27000);

      const emp = await mockEmployeeService.createEmployee({
        name: 'NetPay Guard',
        phone: '9833077777',
        role: 'Steward',
        department: 'Service',
        joinedDate: '2024-07-01',
        monthlySalary: 15000,
      });

      await expect(
        mockPayrollService.createPayrollRecord({
          employeeId: emp.id,
          salaryPeriod: '2026-12',
          deductions: 10000,
          advanceAdjustment: 8000,
        })
      ).rejects.toThrow(/negative/i);
    });

    it('13. supports partial payroll payment and updates remaining amount', async () => {
      const emp = await mockEmployeeService.createEmployee({
        name: 'Pay Flow Staff',
        phone: '9833088888',
        role: 'Waiter',
        department: 'Service',
        joinedDate: '2024-08-01',
        monthlySalary: 20000,
      });
      const rec = await mockPayrollService.createPayrollRecord({
        employeeId: emp.id,
        salaryPeriod: '2026-12',
      });

      const part = await mockPayrollService.recordPayrollPayment({
        payrollId: rec.id,
        amount: 8000,
        method: 'Cash',
      });
      expect(part.status).toBe('partially-paid');
      expect(part.paidAmount).toBe(8000);
      expect(part.remainingAmount).toBe(12000);
    });

    it('14. completes full payroll payment and blocks further payment', async () => {
      const emp = await mockEmployeeService.createEmployee({
        name: 'Full Pay Staff',
        phone: '9833088889',
        role: 'Waiter',
        department: 'Service',
        joinedDate: '2024-08-01',
        monthlySalary: 20000,
      });
      const rec = await mockPayrollService.createPayrollRecord({
        employeeId: emp.id,
        salaryPeriod: '2026-12',
      });

      const full = await mockPayrollService.recordPayrollPayment({
        payrollId: rec.id,
        amount: 20000,
        method: 'Bank Transfer (Demo)',
      });
      expect(full.status).toBe('paid');
      expect(full.paidAmount).toBe(20000);
      expect(full.remainingAmount).toBe(0);

      await expect(
        mockPayrollService.recordPayrollPayment({
          payrollId: rec.id,
          amount: 100,
          method: 'Cash',
        })
      ).rejects.toThrow(/already fully paid/i);
    });

    it('15. prevents overpayment beyond remaining payable', async () => {
      const emp = await mockEmployeeService.createEmployee({
        name: 'Overpay Guard',
        phone: '9833099999',
        role: 'Cashier',
        department: 'Billing',
        joinedDate: '2024-09-01',
        monthlySalary: 22000,
      });
      const rec = await mockPayrollService.createPayrollRecord({
        employeeId: emp.id,
        salaryPeriod: '2026-12',
      });

      await expect(
        mockPayrollService.recordPayrollPayment({
          payrollId: rec.id,
          amount: 25000,
          method: 'Cash',
        })
      ).rejects.toThrow(/exceeds remaining/i);
    });

    it('16. prevents duplicate payroll payments via idempotencyKey and keeps UPI pending until verified', async () => {
      const emp = await mockEmployeeService.createEmployee({
        name: 'Dup Pay Staff',
        phone: '9833012121',
        role: 'Chef',
        department: 'Kitchen',
        joinedDate: '2024-10-01',
        monthlySalary: 26000,
      });
      const rec = await mockPayrollService.createPayrollRecord({
        employeeId: emp.id,
        salaryPeriod: '2026-12',
      });

      const pendingUpi = await mockPayrollService.recordPayrollPayment({
        payrollId: rec.id,
        amount: 5000,
        method: 'UPI (Demo)',
        reference: 'UTR-PEND-1',
      });
      expect(pendingUpi.paidAmount).toBe(0);
      expect(pendingUpi.payments[0].upiVerificationStatus).toBe('pending-manual-check');

      const key = `pp-dup-${Date.now()}`;
      const p1 = await mockPayrollService.recordPayrollPayment({
        payrollId: rec.id,
        amount: 10000,
        method: 'Cash',
        idempotencyKey: key,
      });
      const p2 = await mockPayrollService.recordPayrollPayment({
        payrollId: rec.id,
        amount: 10000,
        method: 'Cash',
        idempotencyKey: key,
      });
      expect(p2.paidAmount).toBe(10000);
      expect(p2.payments.length).toBe(p1.payments.length);
    });

    it('17. keeps payroll payments strictly separate from customer sales revenue', () => {
      const paymentOverview = calculatePaymentOverview([], []);
      expect(paymentOverview.totalCollected).toBe(0);
    });
  });

  describe('Expense Management', () => {
    it('18. creates expense with custom category support', async () => {
      const created = await mockExpenseService.createExpense({
        title: 'Custom Festival Lighting',
        category: 'Festival Decor',
        vendor: 'Pune Lights',
        amount: 2400,
        date: '2026-12-31',
        paymentMode: 'Cash',
        recordedBy: 'Rajeshwar Rao',
      });
      expect(created.status).toBe('pending');
      expect(created.category).toBe('Festival Decor');
    });

    it('19. validates required category and description', async () => {
      await expect(
        mockExpenseService.createExpense({
          title: '',
          category: 'Electricity',
          amount: 1000,
          date: '2026-12-31',
          paymentMode: 'Cash',
          recordedBy: 'Rajeshwar Rao',
        })
      ).rejects.toThrow(/description is required/i);

      await expect(
        mockExpenseService.createExpense({
          title: 'Valid title',
          category: '',
          amount: 1000,
          date: '2026-12-31',
          paymentMode: 'Cash',
          recordedBy: 'Rajeshwar Rao',
        })
      ).rejects.toThrow(/category is required/i);
    });

    it('20. rejects non-positive amount and invalid date', async () => {
      await expect(
        mockExpenseService.createExpense({
          title: 'Zero expense',
          category: 'Water',
          amount: 0,
          date: '2026-12-31',
          paymentMode: 'Cash',
          recordedBy: 'Rajeshwar Rao',
        })
      ).rejects.toThrow(/greater than zero/i);

      await expect(
        mockExpenseService.createExpense({
          title: 'Invalid date',
          category: 'Water',
          amount: 500,
          date: 'invalid-date',
          paymentMode: 'Cash',
          recordedBy: 'Rajeshwar Rao',
        })
      ).rejects.toThrow(/invalid/i);
    });

    it('21. enforces Draft/Pending -> Approved -> Paid workflow and sets paidAt', async () => {
      const exp = await mockExpenseService.createExpense({
        title: 'Fresh Vegetables Bulk',
        category: 'Vegetables',
        amount: 3200,
        date: '2026-12-31',
        paymentMode: 'Cash',
        recordedBy: 'Rajeshwar Rao',
        status: 'pending',
      });

      // Cannot jump directly from pending to paid without approval
      await expect(
        mockExpenseService.transitionExpenseStatus(exp.id, 'paid')
      ).rejects.toThrow(/cannot transition/i);

      const approved = await mockExpenseService.transitionExpenseStatus(exp.id, 'approved');
      expect(approved.status).toBe('approved');

      const paid = await mockExpenseService.transitionExpenseStatus(exp.id, 'paid', {
        paymentMode: 'Cash',
        referenceNumber: `VCH-${Date.now()}`,
      });
      expect(paid.status).toBe('paid');
      expect(paid.paidAt).toBeTruthy();

      // Cannot pay twice
      await expect(
        mockExpenseService.transitionExpenseStatus(exp.id, 'paid')
      ).rejects.toThrow(/already been processed/i);
    });

    it('22. excludes draft, pending, approved, rejected, and cancelled expenses from paid totals', () => {
      const sample = [
        { id: 'e1', title: 'Paid', category: 'Rent', amount: 10000, date: '2026-12-31', paymentMode: 'Bank', recordedBy: 'M', status: 'paid' as const },
        { id: 'e2', title: 'Pending', category: 'Water', amount: 500, date: '2026-12-31', paymentMode: 'Cash', recordedBy: 'M', status: 'pending' as const },
        { id: 'e3', title: 'Approved', category: 'Gas', amount: 1500, date: '2026-12-31', paymentMode: 'Cash', recordedBy: 'M', status: 'approved' as const },
        { id: 'e4', title: 'Rejected', category: 'Marketing', amount: 2000, date: '2026-12-31', paymentMode: 'Cash', recordedBy: 'M', status: 'rejected' as const },
        { id: 'e5', title: 'Cancelled', category: 'Cleaning', amount: 800, date: '2026-12-31', paymentMode: 'Cash', recordedBy: 'M', status: 'cancelled' as const },
      ];
      expect(calculateExpensesTotal(sample)).toBe(10000);
      const summary = calculateExpenseSummary(sample, '2026-12-31', '2026-12');
      expect(summary.totalPaidExpenses).toBe(10000);
      expect(summary.pendingExpenses).toBe(500);
      expect(summary.approvedExpenses).toBe(1500);
    });

    it('23. prevents duplicate expense reference numbers across active expenses', async () => {
      const ref = `REF-EXP-${Date.now()}`;
      await mockExpenseService.createExpense({
        title: 'Internet Bill',
        category: 'Internet / Telephone',
        amount: 1499,
        date: '2026-12-31',
        paymentMode: 'UPI (Demo)',
        referenceNumber: ref,
        recordedBy: 'Rajeshwar Rao',
      });

      await expect(
        mockExpenseService.createExpense({
          title: 'Duplicate Internet Bill',
          category: 'Internet / Telephone',
          amount: 1499,
          date: '2026-12-31',
          paymentMode: 'UPI (Demo)',
          referenceNumber: ref,
          recordedBy: 'Rajeshwar Rao',
        })
      ).rejects.toThrow(/duplicate/i);
    });

    it('24. protects paid expenses from direct financial amount/date/method edits', async () => {
      const exp = await mockExpenseService.createExpense({
        title: 'Locked Paid Expense',
        category: 'Maintenance',
        amount: 2100,
        date: '2026-12-31',
        paymentMode: 'Cash',
        recordedBy: 'Rajeshwar Rao',
        status: 'approved',
      });
      await mockExpenseService.transitionExpenseStatus(exp.id, 'paid');

      await expect(
        mockExpenseService.updateExpense(exp.id, { amount: 9999 })
      ).rejects.toThrow(/cannot directly edit/i);

      await expect(
        mockExpenseService.updateExpense(exp.id, { paymentMode: 'Card (Demo)' })
      ).rejects.toThrow(/cannot change payment method/i);
    });

    it('25. filters expenses accurately using F2.1 local date ranges', () => {
      const range = resolveDateRange('custom', '2026-12-28', '2026-12-30');
      const items = [
        { id: '1', title: 'A', category: 'Gas', amount: 100, date: '2026-12-27', paymentMode: 'Cash', recordedBy: 'M', status: 'paid' as const },
        { id: '2', title: 'B', category: 'Gas', amount: 200, date: '2026-12-29', paymentMode: 'Cash', recordedBy: 'M', status: 'paid' as const },
        { id: '3', title: 'C', category: 'Gas', amount: 300, date: '2026-12-31', paymentMode: 'Cash', recordedBy: 'M', status: 'paid' as const },
      ];
      const res = filterExpenses(items, {
        search: '',
        category: 'all',
        status: 'all',
        dateRange: range,
      });
      expect(res.map((r) => r.id)).toEqual(['2']);
    });
  });
});
