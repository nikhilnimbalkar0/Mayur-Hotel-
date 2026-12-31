import { describe, expect, it } from 'vitest';
import { escapeCsvCell } from '@/features/reports/csv';
import {
  buildExpensePayrollReports,
  buildGstReport,
  buildPurchaseInventoryReports,
  buildSalesReports,
  calculateReportSummary,
  resolveReportDateRange,
} from '@/features/reports/utils';
import {
  mockSettingsService,
  validateHotelSettings,
} from '@/services/mock/settingsAndPermissionService';
import type {
  GoodsReceivedNote,
  Invoice,
  KitchenStockTransfer,
  Order,
  PaymentTransaction,
  PayrollRecord,
  PurchaseOrder,
  RefundRecord,
  StockAdjustment,
} from '@/types';

describe('F10.1 Final Reports & Settings Integrity Audit', () => {
  it('handles reversed custom date ranges safely without inverting start/end', () => {
    const r = resolveReportDateRange('custom', '2026-12-30', '2026-12-25');
    expect(r.startDate <= r.endDate).toBe(true);
  });

  it('filters collections by actual payment timestamp and completed refunds by completedAt', () => {
    const orders: Order[] = [
      {
        id: 'o1',
        orderNumber: 'MH-D1',
        customerId: 'c1',
        customerName: 'Guest 1',
        customerPhone: '9820000001',
        channel: 'dine-in',
        items: [],
        subtotal: 1000,
        gstAmount: 50,
        totalAmount: 1050,
        status: 'completed',
        paymentStatus: 'paid',
        paymentMethod: 'Split (Demo)',
        createdAt: '2026-12-28T12:00:00+05:30',
      },
    ];
    const txns: PaymentTransaction[] = [
      {
        id: 't1',
        transactionRef: 'CASH-D1',
        invoiceNumber: 'INV-D1',
        orderNumber: 'MH-D1',
        orderType: 'dine-in',
        customerName: 'Guest 1',
        amount: 500,
        method: 'Cash',
        status: 'paid',
        timestamp: '2026-12-28T12:05:00+05:30',
        isDemoTransaction: true,
      },
      {
        id: 't2',
        transactionRef: 'UPI-D2',
        invoiceNumber: 'INV-D1',
        orderNumber: 'MH-D1',
        orderType: 'dine-in',
        customerName: 'Guest 1',
        amount: 550,
        method: 'UPI (Demo)',
        status: 'paid',
        upiVerificationStatus: 'verified',
        timestamp: '2026-12-29T10:00:00+05:30',
        isDemoTransaction: true,
      },
    ];
    const refunds: RefundRecord[] = [
      {
        id: 'ref-1',
        invoiceNumber: 'INV-D1',
        orderNumber: 'MH-D1',
        customerName: 'Guest 1',
        refundAmount: 200,
        eligibleCollectedAmount: 1050,
        method: 'Cash',
        status: 'refund-completed',
        createdAt: '2026-12-28T14:00:00+05:30',
        completedAt: '2026-12-30T11:00:00+05:30',
      },
    ];

    // Day 29 only: 0 orders created, 550 UPI collected, 0 refunds completed on Dec 29
    const dec29 = resolveReportDateRange('custom', '2026-12-29', '2026-12-29');
    const rep29 = buildSalesReports(orders, txns, refunds, [], dec29);
    expect(rep29.paymentReport.verifiedUpiCollected).toBe(550);
    expect(rep29.paymentReport.cashCollected).toBe(0);
    expect(rep29.paymentReport.refundCompletedAmount).toBe(0);

    // Day 30 only: refund completed on Dec 30 appears on Dec 30
    const dec30 = resolveReportDateRange('custom', '2026-12-30', '2026-12-30');
    const rep30 = buildSalesReports(orders, txns, refunds, [], dec30);
    expect(rep30.paymentReport.refundCompletedAmount).toBe(200);
  });

  it('excludes Draft/Ordered POs, rejected GRN qty, Kitchen transfers, and Stock adjustments from received purchases', () => {
    const pos: PurchaseOrder[] = [
      { id: 'p-draft', poNumber: 'PO-D', supplierId: 's1', supplierName: 'S1', date: '2026-12-30', itemsSummary: 'X', totalAmount: 5000, status: 'draft' },
      { id: 'p-ord', poNumber: 'PO-O', supplierId: 's1', supplierName: 'S1', date: '2026-12-30', itemsSummary: 'Y', totalAmount: 4000, status: 'ordered' },
      { id: 'p-part', poNumber: 'PO-P', supplierId: 's1', supplierName: 'S1', date: '2026-12-30', itemsSummary: 'Z', totalAmount: 3000, status: 'partially-received' },
    ];
    const grns: GoodsReceivedNote[] = [
      {
        id: 'g-1',
        grnNumber: 'GRN-1',
        poId: 'p-part',
        poNumber: 'PO-P',
        supplierId: 's1',
        supplierName: 'S1',
        receivedAt: '2026-12-30T12:00:00+05:30',
        items: [
          {
            itemId: 'i1',
            itemName: 'Paneer',
            orderedQty: 10,
            previouslyReceivedQty: 0,
            currentReceivedQty: 8,
            rejectedQty: 2,
            acceptedQty: 6, // Only 6 accepted * 300 = 1800
            purchaseUnit: 'kg',
            baseUnit: 'kg',
            conversionFactor: 1,
            unitCost: 300,
          },
        ],
      },
    ];
    const transfers: KitchenStockTransfer[] = [
      {
        id: 't1',
        transferNumber: 'KI-1',
        direction: 'inward',
        itemId: 'i1',
        itemName: 'Paneer',
        quantity: 4,
        unit: 'kg',
        baseQuantity: 4,
        fromLocation: 'store',
        toLocation: 'kitchen',
        timestamp: '2026-12-30T13:00:00+05:30',
      },
    ];
    const adjustments: StockAdjustment[] = [
      {
        id: 'a1',
        itemId: 'i1',
        itemName: 'Paneer',
        location: 'store',
        direction: 'in',
        quantity: 5,
        reason: 'Physical stock correction',
        managerName: 'M',
        timestamp: '2026-12-30T14:00:00+05:30',
      },
    ];

    const rep = buildPurchaseInventoryReports(
      [],
      [],
      pos,
      grns,
      [],
      [],
      transfers,
      adjustments,
      resolveReportDateRange('all')
    );
    expect(rep.totalReceivedPurchaseValue).toBe(1800);
    expect(rep.totalOrderedValue).toBe(7000); // PO-O (4000) + PO-P (3000), excludes Draft PO-D
  });

  it('filters payroll paid by actual payment timestamp and matches summary vs detail reports', () => {
    const payroll: PayrollRecord[] = [
      {
        id: 'p1',
        payrollNumber: 'PAY-1',
        employeeId: 'e1',
        employeeSnapshot: { name: 'Chef', role: 'Chef', department: 'Kitchen', salaryType: 'monthly', baseSalaryAtTime: 30000 },
        salaryPeriod: '2026-12',
        baseSalary: 30000,
        allowances: 0,
        deductions: 0,
        advanceAdjustment: 0,
        netPayable: 30000,
        paidAmount: 10000,
        remainingAmount: 20000,
        status: 'partially-paid',
        payments: [
          { id: 'pp1', amount: 10000, method: 'Cash', paidAt: '2026-12-29T10:00:00+05:30', recordedBy: 'M' },
          { id: 'pp2', amount: 5000, method: 'UPI (Demo)', upiVerified: false, upiVerificationStatus: 'pending-manual-check', paidAt: '2026-12-30T10:00:00+05:30', recordedBy: 'M' },
        ],
        createdAt: '2026-12-28T10:00:00+05:30',
      },
    ];

    const dec29 = resolveReportDateRange('custom', '2026-12-29', '2026-12-29');
    const dec30 = resolveReportDateRange('custom', '2026-12-30', '2026-12-30');

    expect(buildExpensePayrollReports([], payroll, dec29).totalPayrollPaid).toBe(10000);
    expect(calculateReportSummary([], [], [], payroll, dec29).payrollPaid).toBe(10000);
    // Dec 30 only has pending UPI payroll -> 0 paid
    expect(buildExpensePayrollReports([], payroll, dec30).totalPayrollPaid).toBe(0);
    expect(calculateReportSummary([], [], [], payroll, dec30).payrollPaid).toBe(0);
  });

  it('validates invoicePrefix and ensures settings reset preserves historical invoices', () => {
    expect(() => validateHotelSettings({ invoicePrefix: '   ' })).toThrow(/invoice prefix/i);

    const historicalInvoice: Invoice = {
      id: 'inv-h1',
      invoiceNumber: 'INV-MH-8841',
      orderNumber: 'MH-2042',
      customerName: 'Priya',
      date: '2026-12-30T17:18:00+05:30',
      subtotal: 1200,
      cgst: 30,
      sgst: 30,
      totalAmount: 1260,
      status: 'paid',
    };

    mockSettingsService.updateSettings({ invoicePrefix: 'CUSTOM', nextInvoiceNumber: 9999 });
    mockSettingsService.resetDemoSettings(true);

    const gst = buildGstReport([historicalInvoice], resolveReportDateRange('all'));
    expect(gst.invoices[0].invoiceNumber).toBe('INV-MH-8841');
    expect(gst.cgstTotal).toBe(30);
  });

  it('escapes Unicode, currency symbols, commas, quotes, and newlines in CSV cells', () => {
    expect(escapeCsvCell('₹1,250.50')).toBe('"₹1,250.50"');
    expect(escapeCsvCell('Paneer "Special"\nExtra')).toBe('"Paneer ""Special""\nExtra"');
  });
});
