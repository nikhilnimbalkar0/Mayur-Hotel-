import { describe, expect, it } from 'vitest';
import { buildCustomerFinancialView } from '@/features/customers/utils';
import {
  calculateExpensesTotal,
  calculatePaymentOverview,
} from '@/features/dashboard/calculations';
import { calculatePayrollPaidTotal } from '@/features/employees/utils';
import {
  mockEmployeeService,
  mockExpenseService,
  mockPayrollService,
} from '@/services/mock/customerEmployeeExpenseService';
import type { Customer, Invoice, Order, PaymentTransaction, RefundRecord } from '@/types';

describe('F9.1 Customer, Payroll & Expense Financial Integrity Audit', () => {
  describe('Customer Financial Reconciliation', () => {
    const baseCustomer: Customer = {
      id: 'cust-aud-1',
      name: 'Aditi Sharma',
      phone: '+91 98200 55501',
      email: 'aditi@example.com',
      totalOrders: 9,
      totalSpent: 15000,
      lastVisit: '2026-12-20T12:00:00+05:30',
      loyaltyPoints: 200,
      preferredChannel: 'dine-in',
    };

    it('reconciles partial payments, verified UPI, pending UPI, refunds, and cancelled orders without double counting', () => {
      const orders: Order[] = [
        {
          id: 'o-a1',
          orderNumber: 'MH-A1',
          customerId: 'cust-aud-1',
          customerName: 'Aditi Sharma',
          customerPhone: '9820055501',
          channel: 'dine-in',
          items: [],
          subtotal: 1000,
          gstAmount: 50,
          totalAmount: 1050,
          status: 'completed',
          paymentStatus: 'partially-paid',
          createdAt: '2026-12-30T12:00:00+05:30',
        },
        {
          id: 'o-a2',
          orderNumber: 'MH-A2',
          customerId: 'cust-aud-1',
          customerName: 'Aditi Sharma',
          customerPhone: '9820055501',
          channel: 'online-pickup',
          items: [],
          subtotal: 600,
          gstAmount: 30,
          totalAmount: 630,
          status: 'confirmed',
          paymentStatus: 'pending-verification',
          createdAt: '2026-12-30T14:00:00+05:30',
        },
        {
          id: 'o-a3',
          orderNumber: 'MH-A3',
          customerId: 'cust-aud-1',
          customerName: 'Aditi Sharma',
          customerPhone: '9820055501',
          channel: 'dine-in',
          items: [],
          subtotal: 500,
          gstAmount: 25,
          totalAmount: 525,
          status: 'cancelled',
          paymentStatus: 'refunded',
          createdAt: '2026-12-30T15:00:00+05:30',
        },
        // Same name, DIFFERENT phone -> must NOT match Aditi!
        {
          id: 'o-other',
          orderNumber: 'MH-OTHER',
          customerId: 'cust-other',
          customerName: 'Aditi Sharma',
          customerPhone: '9999900000',
          channel: 'dine-in',
          items: [],
          subtotal: 2000,
          gstAmount: 100,
          totalAmount: 2100,
          status: 'completed',
          paymentStatus: 'paid',
          createdAt: '2026-12-30T16:00:00+05:30',
        },
      ];

      const invoices: Invoice[] = [
        {
          id: 'inv-a1',
          invoiceNumber: 'INV-A1',
          orderNumber: 'MH-A1',
          customerName: 'Aditi Sharma',
          date: '2026-12-30T12:05:00+05:30',
          subtotal: 1000,
          cgst: 25,
          sgst: 25,
          totalAmount: 1050,
          status: 'partially-paid',
        },
        {
          id: 'inv-a3',
          invoiceNumber: 'INV-A3',
          orderNumber: 'MH-A3',
          customerName: 'Aditi Sharma',
          date: '2026-12-30T15:05:00+05:30',
          subtotal: 500,
          cgst: 12.5,
          sgst: 12.5,
          totalAmount: 525,
          status: 'void',
          isCancelled: true,
        },
      ];

      const transactions: PaymentTransaction[] = [
        {
          id: 't-a1-cash',
          transactionRef: 'CASH-A1',
          invoiceNumber: 'INV-A1',
          orderNumber: 'MH-A1',
          customerName: 'Aditi Sharma',
          amount: 400,
          method: 'Cash',
          status: 'paid',
          timestamp: '2026-12-30T12:05:00+05:30',
          isDemoTransaction: true,
        },
        {
          id: 't-a1-upi-ver',
          transactionRef: 'UPI-A1',
          invoiceNumber: 'INV-A1',
          orderNumber: 'MH-A1',
          customerName: 'Aditi Sharma',
          amount: 350,
          method: 'UPI (Demo)',
          status: 'paid',
          upiVerificationStatus: 'verified',
          actualBankRef: 'BANK-A1',
          timestamp: '2026-12-30T12:10:00+05:30',
          isDemoTransaction: true,
        },
        {
          id: 't-a2-upi-pend',
          transactionRef: 'UPI-A2',
          invoiceNumber: 'INV-A2',
          orderNumber: 'MH-A2',
          customerName: 'Aditi Sharma',
          amount: 630,
          method: 'UPI (Demo)',
          status: 'pending-verification',
          upiVerificationStatus: 'pending-manual-check',
          timestamp: '2026-12-30T14:05:00+05:30',
          isDemoTransaction: true,
        },
        {
          id: 't-a3-cancelled',
          transactionRef: 'CASH-A3',
          invoiceNumber: 'INV-A3',
          orderNumber: 'MH-A3',
          customerName: 'Aditi Sharma',
          amount: 525,
          method: 'Cash',
          status: 'paid',
          timestamp: '2026-12-30T15:05:00+05:30',
          isDemoTransaction: true,
        },
      ];

      const refunds: RefundRecord[] = [
        {
          id: 'ref-a3',
          invoiceNumber: 'INV-A3',
          orderNumber: 'MH-A3',
          customerName: 'Aditi Sharma',
          refundAmount: 525,
          eligibleCollectedAmount: 525,
          method: 'Cash',
          refundReference: 'REF-CASH-A3',
          status: 'refund-completed',
          createdAt: '2026-12-30T15:10:00+05:30',
          completedAt: '2026-12-30T15:12:00+05:30',
        },
      ];

      const view = buildCustomerFinancialView(
        baseCustomer,
        orders,
        invoices,
        transactions,
        refunds
      );

      expect(view.validOrderCount).toBe(2); // MH-A1 + MH-A2 (excludes MH-A3 cancelled & MH-OTHER)
      expect(view.totalPurchaseAmount).toBe(1680); // 1050 + 630
      expect(view.collectedAmount).toBe(750); // 400 cash + 350 verified UPI
      expect(view.pendingUpiAmount).toBe(630);
      expect(view.outstandingBalance).toBe(930); // 1680 - 750
      expect(view.refundedAmount).toBe(525);
    });

    it('returns 0 financial totals when customer has no linked orders or invoices (no misleading fallback)', () => {
      const view = buildCustomerFinancialView(baseCustomer, [], [], [], []);
      expect(view.validOrderCount).toBe(0);
      expect(view.totalPurchaseAmount).toBe(0);
      expect(view.collectedAmount).toBe(0);
      expect(view.outstandingBalance).toBe(0);
    });
  });

  describe('Payroll UPI & Payment Integrity', () => {
    it('creates pending UPI payroll record, requires separate verification with exact amount & unique ref, and blocks double verification', async () => {
      const emp = await mockEmployeeService.createEmployee({
        name: 'Payroll UPI Audit Staff',
        phone: '9844011111',
        role: 'Sous Chef',
        department: 'Kitchen',
        joinedDate: '2024-04-01',
        monthlySalary: 40000,
      });

      const rec = await mockPayrollService.createPayrollRecord({
        employeeId: emp.id,
        salaryPeriod: '2026-12',
      });

      // Even if upiVerified: true is passed at creation, it MUST remain pending-manual-check!
      const submitted = await mockPayrollService.recordPayrollPayment({
        payrollId: rec.id,
        amount: 15000,
        method: 'UPI (Demo)',
        reference: 'UTR-STAFF-001',
        upiVerified: true,
      });

      expect(submitted.paidAmount).toBe(0);
      expect(submitted.remainingAmount).toBe(40000);
      expect(submitted.payments[0].upiVerificationStatus).toBe('pending-manual-check');
      const paymentId = submitted.payments[0].id;

      // Mismatched amount rejected
      await expect(
        mockPayrollService.verifyPayrollUpiPayment(rec.id, paymentId, {
          decision: 'verified',
          verifiedAmount: 14000,
          actualBankRef: 'BANK-PAY-001',
        })
      ).rejects.toThrow(/must exactly match/i);

      // Empty bank ref rejected
      await expect(
        mockPayrollService.verifyPayrollUpiPayment(rec.id, paymentId, {
          decision: 'verified',
          verifiedAmount: 15000,
          actualBankRef: '   ',
        })
      ).rejects.toThrow(/required/i);

      // Valid verification increases paidAmount
      const verified = await mockPayrollService.verifyPayrollUpiPayment(rec.id, paymentId, {
        decision: 'verified',
        verifiedAmount: 15000,
        actualBankRef: 'BANK-PAY-001',
      });
      expect(verified.paidAmount).toBe(15000);
      expect(verified.remainingAmount).toBe(25000);
      expect(verified.status).toBe('partially-paid');
      expect(verified.payments[0].upiVerificationStatus).toBe('verified');

      // Double verification rejected
      await expect(
        mockPayrollService.verifyPayrollUpiPayment(rec.id, paymentId, {
          decision: 'verified',
          verifiedAmount: 15000,
          actualBankRef: 'BANK-PAY-001',
        })
      ).rejects.toThrow(/already been verified/i);

      // Duplicate bank ref on another payroll UPI payment rejected
      const sub2 = await mockPayrollService.recordPayrollPayment({
        payrollId: rec.id,
        amount: 5000,
        method: 'UPI (Demo)',
        reference: 'UTR-STAFF-002',
      });
      await expect(
        mockPayrollService.verifyPayrollUpiPayment(
          rec.id,
          sub2.payments[sub2.payments.length - 1].id,
          {
            decision: 'verified',
            verifiedAmount: 5000,
            actualBankRef: 'BANK-PAY-001',
          }
        )
      ).rejects.toThrow(/duplicate bank reference/i);
    });

    it('blocks overpayment and payments on cancelled payroll', async () => {
      const emp = await mockEmployeeService.createEmployee({
        name: 'Payroll Cancel Guard',
        phone: '9844022222',
        role: 'Waiter',
        department: 'Service',
        joinedDate: '2024-05-01',
        monthlySalary: 18000,
      });

      const rec = await mockPayrollService.createPayrollRecord({
        employeeId: emp.id,
        salaryPeriod: '2026-12',
      });

      await expect(
        mockPayrollService.recordPayrollPayment({
          payrollId: rec.id,
          amount: 19000,
          method: 'Cash',
        })
      ).rejects.toThrow(/exceeds remaining/i);

      await mockPayrollService.cancelPayrollRecord(rec.id);

      await expect(
        mockPayrollService.recordPayrollPayment({
          payrollId: rec.id,
          amount: 1000,
          method: 'Cash',
        })
      ).rejects.toThrow(/cancelled payroll/i);
    });
  });

  describe('Expense & Double-Counting Integrity', () => {
    it('enforces paid-only expense totals, duplicate payment block, and financial edit lock', async () => {
      const exp = await mockExpenseService.createExpense({
        title: 'Audit Gas Refill',
        category: 'Gas',
        amount: 3800,
        date: '2026-12-31',
        paymentMode: 'Cash',
        referenceNumber: 'GAS-AUD-99',
        recordedBy: 'Rajeshwar Rao',
        status: 'approved',
      });

      // Approved but unpaid -> NOT in paid expense total
      const beforePay = await mockExpenseService.getExpenses();
      expect(calculateExpensesTotal(beforePay.filter((e) => e.id === exp.id))).toBe(0);

      const paid = await mockExpenseService.transitionExpenseStatus(exp.id, 'paid');
      expect(paid.status).toBe('paid');
      expect(paid.paidAt).toBeTruthy();

      const afterPay = await mockExpenseService.getExpenses();
      expect(calculateExpensesTotal(afterPay.filter((e) => e.id === exp.id))).toBe(3800);

      // Duplicate payment rejected
      await expect(
        mockExpenseService.transitionExpenseStatus(exp.id, 'paid')
      ).rejects.toThrow(/already been processed/i);

      // Financial fields locked after payment
      await expect(
        mockExpenseService.updateExpense(exp.id, { amount: 4000 })
      ).rejects.toThrow(/cannot directly edit/i);
      await expect(
        mockExpenseService.updateExpense(exp.id, { referenceNumber: 'CHANGED' })
      ).rejects.toThrow(/cannot change reference/i);
    });

    it('keeps payroll paid separate from operating expenses and customer collections (no double counting)', async () => {
      const payrollRecords = await mockPayrollService.getPayrollRecords();
      const expenses = await mockExpenseService.getExpenses();
      const payrollPaid = calculatePayrollPaidTotal(payrollRecords);
      const operatingExpensesPaid = calculateExpensesTotal(expenses);
      const customerCollections = calculatePaymentOverview([], []).totalCollected;

      expect(payrollPaid).toBeGreaterThan(0);
      expect(operatingExpensesPaid).toBeGreaterThan(0);
      expect(customerCollections).toBe(0);
      // Operating expenses in demo/service do not duplicate Staff Salary from payrollStore
      expect(expenses.some((e) => e.category === 'Staff Salary')).toBe(false);
    });
  });
});
