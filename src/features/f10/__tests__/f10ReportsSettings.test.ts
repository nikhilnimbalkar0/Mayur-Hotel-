import { describe, expect, it } from 'vitest';
import {
  buildCsvContent,
  buildExpensesCsv,
  buildInventoryCsv,
  buildPayrollCsv,
  buildSalesReportCsv,
  escapeCsvCell,
} from '@/features/reports/csv';
import {
  buildExpensePayrollReports,
  buildGstReport,
  buildPurchaseInventoryReports,
  buildSalesReports,
  calculateReportSummary,
  isWithinReportRange,
  resolveReportDateRange,
} from '@/features/reports/utils';
import {
  isValidUpiVpa,
  mockPermissionSettingsService,
  mockSettingsService,
  PERMISSION_MODULES,
  validateHotelSettings,
} from '@/services/mock/settingsAndPermissionService';
import type {
  Expense,
  FoodItem,
  InventoryItem,
  Invoice,
  Order,
  PaymentTransaction,
  PayrollRecord,
  PurchaseOrder,
  PurchaseReturn,
  RefundRecord,
  Supplier,
} from '@/types';

const sampleOrders: Order[] = [
  {
    id: 'o-1',
    orderNumber: 'MH-101',
    customerId: 'c-1',
    customerName: 'Aarav',
    customerPhone: '9820011111',
    channel: 'dine-in',
    items: [
      { foodItemId: 'f-1', name: 'Paneer Tikka', quantity: 2, unitPrice: 300, dietary: 'veg' },
    ],
    subtotal: 600,
    gstAmount: 30,
    totalAmount: 630,
    status: 'completed',
    paymentStatus: 'paid',
    paymentMethod: 'Cash',
    createdAt: '2026-12-30T12:00:00+05:30',
  },
  {
    id: 'o-2',
    orderNumber: 'MH-102',
    customerId: 'c-2',
    customerName: 'Priya',
    customerPhone: '9820022222',
    channel: 'online-pickup',
    items: [
      { foodItemId: 'f-2', name: 'Dal Makhani', quantity: 1, unitPrice: 400, dietary: 'veg' },
    ],
    subtotal: 400,
    gstAmount: 20,
    totalAmount: 420,
    status: 'confirmed',
    paymentStatus: 'pending-verification',
    paymentMethod: 'UPI (Demo)',
    createdAt: '2026-12-30T14:00:00+05:30',
  },
  {
    id: 'o-3',
    orderNumber: 'MH-103',
    customerId: 'c-3',
    customerName: 'Rohan',
    customerPhone: '9820033333',
    channel: 'takeaway',
    items: [
      { foodItemId: 'f-1', name: 'Paneer Tikka', quantity: 5, unitPrice: 300, dietary: 'veg' },
    ],
    subtotal: 1500,
    gstAmount: 75,
    totalAmount: 1575,
    status: 'cancelled',
    paymentStatus: 'refunded',
    paymentMethod: 'Split (Demo)',
    createdAt: '2026-12-30T16:00:00+05:30',
  },
];

const sampleTxns: PaymentTransaction[] = [
  {
    id: 't-1',
    transactionRef: 'CASH-1',
    invoiceNumber: 'INV-1',
    orderNumber: 'MH-101',
    orderType: 'dine-in',
    customerName: 'Aarav',
    amount: 630,
    method: 'Cash',
    status: 'paid',
    timestamp: '2026-12-30T12:05:00+05:30',
    isDemoTransaction: true,
  },
  {
    id: 't-2',
    transactionRef: 'UPI-PEND-1',
    invoiceNumber: 'INV-2',
    orderNumber: 'MH-102',
    orderType: 'online-pickup',
    customerName: 'Priya',
    amount: 420,
    method: 'UPI (Demo)',
    status: 'pending-verification',
    upiVerificationStatus: 'pending-manual-check',
    timestamp: '2026-12-30T14:05:00+05:30',
    isDemoTransaction: true,
  },
];

const sampleRefunds: RefundRecord[] = [
  {
    id: 'r-1',
    invoiceNumber: 'INV-3',
    orderNumber: 'MH-103',
    customerName: 'Rohan',
    refundAmount: 500,
    eligibleCollectedAmount: 500,
    method: 'Cash',
    status: 'refund-completed',
    createdAt: '2026-12-30T16:15:00+05:30',
  },
];

const sampleInvoices: Invoice[] = [
  {
    id: 'inv-1',
    invoiceNumber: 'INV-1',
    orderNumber: 'MH-101',
    customerName: 'Aarav',
    date: '2026-12-30T12:05:00+05:30',
    subtotal: 600,
    cgst: 15,
    sgst: 15,
    totalAmount: 630,
    status: 'paid',
  },
  {
    id: 'inv-3',
    invoiceNumber: 'INV-3',
    orderNumber: 'MH-103',
    customerName: 'Rohan',
    date: '2026-12-30T16:05:00+05:30',
    subtotal: 1500,
    cgst: 37.5,
    sgst: 37.5,
    totalAmount: 1575,
    status: 'void',
    isCancelled: true,
  },
];

describe('F10 Reports & Settings Management', () => {
  describe('Date Filtering & Report Summary', () => {
    const fixedNow = new Date(2026, 11, 31, 12, 0, 0); // Dec 31, 2026

    it('1. resolves today, yesterday, 7d, 30d, month, last-month, this-year, custom, and all presets', () => {
      expect(resolveReportDateRange('today', undefined, undefined, fixedNow)).toEqual({
        preset: 'today',
        startDate: '2026-12-31',
        endDate: '2026-12-31',
      });
      expect(resolveReportDateRange('yesterday', undefined, undefined, fixedNow)).toEqual({
        preset: 'yesterday',
        startDate: '2026-12-30',
        endDate: '2026-12-30',
      });
      expect(resolveReportDateRange('last-month', undefined, undefined, fixedNow)).toEqual({
        preset: 'last-month',
        startDate: '2026-11-01',
        endDate: '2026-11-30',
      });
      expect(resolveReportDateRange('this-year', undefined, undefined, fixedNow)).toEqual({
        preset: 'this-year',
        startDate: '2026-01-01',
        endDate: '2026-12-31',
      });
      expect(resolveReportDateRange('all', undefined, undefined, fixedNow).preset).toBe('all');
    });

    it('2. filters dates inclusively with custom range and all-dates', () => {
      const custom = resolveReportDateRange('custom', '2026-12-29', '2026-12-30');
      expect(isWithinReportRange('2026-12-29T00:01:00+05:30', custom)).toBe(true);
      expect(isWithinReportRange('2026-12-30T23:59:00+05:30', custom)).toBe(true);
      expect(isWithinReportRange('2026-12-31T00:01:00+05:30', custom)).toBe(false);
    });

    it('3. computes summary cards and Net Operating Overview without double-counting payroll or pending items', () => {
      const expenses: Expense[] = [
        { id: 'e1', title: 'Gas', category: 'Gas', amount: 200, date: '2026-12-30', paymentMode: 'Cash', recordedBy: 'M', status: 'paid' },
        { id: 'e2', title: 'Pending', category: 'Water', amount: 900, date: '2026-12-30', paymentMode: 'Cash', recordedBy: 'M', status: 'pending' },
      ];
      const payroll: PayrollRecord[] = [
        {
          id: 'p1',
          payrollNumber: 'PAY-1',
          employeeId: 'emp-1',
          employeeSnapshot: { name: 'A', role: 'Chef', department: 'Kitchen', salaryType: 'monthly', baseSalaryAtTime: 1000 },
          salaryPeriod: '2026-12',
          baseSalary: 1000,
          allowances: 0,
          deductions: 0,
          advanceAdjustment: 0,
          netPayable: 1000,
          paidAmount: 100,
          remainingAmount: 900,
          status: 'partially-paid',
          payments: [
            { id: 'pp1', amount: 100, method: 'Cash', paidAt: '2026-12-30T10:00:00+05:30', recordedBy: 'M' },
            { id: 'pp2', amount: 300, method: 'UPI (Demo)', upiVerified: false, upiVerificationStatus: 'pending-manual-check', paidAt: '2026-12-30T11:00:00+05:30', recordedBy: 'M' },
          ],
          createdAt: '2026-12-30T09:00:00+05:30',
        },
      ];

      const summary = calculateReportSummary(
        sampleOrders,
        sampleTxns,
        expenses,
        payroll,
        resolveReportDateRange('all')
      );

      expect(summary.grossOrderValue).toBe(1050); // 630 + 420 (excludes cancelled 1575)
      expect(summary.completedSales).toBe(630); // only completed MH-101
      expect(summary.collectedCustomerPayments).toBe(630); // excludes pending UPI 420
      expect(summary.operatingExpensesPaid).toBe(200); // excludes pending 900
      expect(summary.payrollPaid).toBe(100); // excludes pending UPI payroll 300
      expect(summary.pendingExpenses).toBe(900);
      expect(summary.netOperatingOverview).toBe(330); // 630 - 200 - 100
    });
  });

  describe('Sales, Online/Offline, Payment & Food Reports', () => {
    const foodItems: FoodItem[] = [
      {
        id: 'f-1',
        sku: 'F1',
        name: 'Paneer Tikka',
        categoryId: 'c1',
        categoryName: 'Starters',
        description: '',
        price: 300,
        dietary: 'veg',
        spiceLevel: 'medium',
        prepTimeMinutes: 15,
        isAvailable: true,
        isActive: true,
        gstPercent: 5,
        tags: [],
      },
      {
        id: 'f-2',
        sku: 'F2',
        name: 'Dal Makhani',
        categoryId: 'c2',
        categoryName: 'Main Course',
        description: '',
        price: 400,
        dietary: 'veg',
        spiceLevel: 'mild',
        prepTimeMinutes: 20,
        isAvailable: true,
        isActive: true,
        gstPercent: 5,
        tags: [],
      },
    ];

    it('4. builds daily and monthly sales excluding cancelled orders', () => {
      const report = buildSalesReports(
        sampleOrders,
        sampleTxns,
        sampleRefunds,
        foodItems,
        resolveReportDateRange('all')
      );
      expect(report.dailySales[0].orderCount).toBe(2);
      expect(report.dailySales[0].completedSales).toBe(630);
      expect(report.monthlySales[0].month).toBe('2026-12');
    });

    it('5. compares online pickup vs offline POS orders accurately', () => {
      const report = buildSalesReports(
        sampleOrders,
        sampleTxns,
        sampleRefunds,
        foodItems,
        resolveReportDateRange('all')
      );
      expect(report.channelComparison.onlineCount).toBe(1);
      expect(report.channelComparison.offlineCount).toBe(1);
      expect(report.channelComparison.onlineSalesValue).toBe(420);
      expect(report.channelComparison.offlineSalesValue).toBe(630);
      expect(report.channelComparison.onlineCollected).toBe(0); // pending UPI excluded
      expect(report.channelComparison.offlineCollected).toBe(630);
    });

    it('6. separates pending UPI and refunds in payment method report', () => {
      const report = buildSalesReports(
        sampleOrders,
        sampleTxns,
        sampleRefunds,
        foodItems,
        resolveReportDateRange('all')
      );
      expect(report.paymentReport.cashCollected).toBe(630);
      expect(report.paymentReport.pendingUpiAmount).toBe(420);
      expect(report.paymentReport.refundCompletedAmount).toBe(500);
    });

    it('7. excludes cancelled order items from food performance and category totals', () => {
      const report = buildSalesReports(
        sampleOrders,
        sampleTxns,
        sampleRefunds,
        foodItems,
        resolveReportDateRange('all')
      );
      const paneer = report.topFoods.find((f) => f.foodItemId === 'f-1');
      expect(paneer?.quantitySold).toBe(2); // NOT 7 (5 cancelled excluded)
      expect(paneer?.salesValue).toBe(600);
    });
  });

  describe('Purchase, Inventory, Expense, Payroll & GST Reports', () => {
    it('8. calculates purchase summary and configured unitCost inventory valuation', () => {
      const items: InventoryItem[] = [
        {
          id: 'i1',
          name: 'Rice',
          sku: 'R1',
          category: 'Grains',
          currentStock: 10,
          unit: 'kg',
          reorderLevel: 15,
          unitCost: 100,
          supplierId: 's1',
          supplierName: 'Sup 1',
          isActive: true,
          lastUpdated: '2026-12-30',
        },
        {
          id: 'i2',
          name: 'Oil',
          sku: 'O1',
          category: 'Oils',
          currentStock: 0,
          unit: 'L',
          reorderLevel: 5,
          unitCost: 150,
          supplierId: 's1',
          supplierName: 'Sup 1',
          isActive: true,
          lastUpdated: '2026-12-30',
        },
      ];
      const pos: PurchaseOrder[] = [
        { id: 'po1', poNumber: 'PO-1', supplierId: 's1', supplierName: 'Sup 1', date: '2026-12-30', itemsSummary: 'Rice', totalAmount: 2500, status: 'received' },
        { id: 'po2', poNumber: 'PO-2', supplierId: 's1', supplierName: 'Sup 1', date: '2026-12-30', itemsSummary: 'Oil', totalAmount: 999, status: 'cancelled' },
      ];
      const returns: PurchaseReturn[] = [
        { id: 'pr1', returnNumber: 'PR-1', poNumber: 'PO-1', supplierName: 'Sup 1', date: '2026-12-30', reason: 'Damaged', creditAmount: 300, status: 'returned' },
      ];
      const suppliers: Supplier[] = [
        { id: 's1', name: 'Sup 1', category: 'Grains', contactPerson: 'X', phone: '9820000000', gstin: '', outstandingBalance: 0 },
      ];

      const grns = [
        {
          id: 'grn-1',
          grnNumber: 'GRN-1',
          poId: 'po1',
          poNumber: 'PO-1',
          supplierId: 's1',
          supplierName: 'Sup 1',
          receivedAt: '2026-12-30T11:00:00+05:30',
          items: [
            {
              itemId: 'i1',
              itemName: 'Rice',
              orderedQty: 25,
              previouslyReceivedQty: 0,
              currentReceivedQty: 25,
              rejectedQty: 0,
              acceptedQty: 25,
              purchaseUnit: 'kg',
              baseUnit: 'kg',
              conversionFactor: 1,
              unitCost: 100,
            },
          ],
        },
      ];

      const rep = buildPurchaseInventoryReports(
        items,
        [],
        pos,
        grns,
        returns,
        suppliers,
        [],
        [],
        resolveReportDateRange('all')
      );
      expect(rep.totalReceivedPurchaseValue).toBe(2500);
      expect(rep.totalOrderedValue).toBe(2500);
      expect(rep.totalReturned).toBe(300);
      expect(rep.totalStockValuation).toBe(1000);
      expect(rep.lowStockItems.length).toBe(1);
      expect(rep.outOfStockItems.length).toBe(1);
    });

    it('9. builds expense & payroll reports excluding rejected/cancelled expenses and pending UPI payroll', () => {
      const expenses: Expense[] = [
        { id: '1', title: 'Rent', category: 'Rent', amount: 20000, date: '2026-12-30', paymentMode: 'Bank', recordedBy: 'M', status: 'paid' },
        { id: '2', title: 'Rejected', category: 'Marketing', amount: 5000, date: '2026-12-30', paymentMode: 'Cash', recordedBy: 'M', status: 'rejected' },
        { id: '3', title: 'Pending', category: 'Water', amount: 1200, date: '2026-12-30', paymentMode: 'Cash', recordedBy: 'M', status: 'pending' },
      ];
      const rep = buildExpensePayrollReports(expenses, [], resolveReportDateRange('all'));
      expect(rep.paidExpenseTotal).toBe(20000);
      expect(rep.pendingExpenseTotal).toBe(1200);
      expect(rep.excludedExpenseTotal).toBe(5000);
    });

    it('10. aggregates GST report strictly from immutable non-void invoice snapshots', () => {
      const gst = buildGstReport(sampleInvoices, resolveReportDateRange('all'));
      expect(gst.invoiceCount).toBe(1);
      expect(gst.taxableSales).toBe(600);
      expect(gst.cgstTotal).toBe(15);
      expect(gst.sgstTotal).toBe(15);
      expect(gst.totalGst).toBe(30);
    });
  });

  describe('Settings Validation, Permissions, CSV & Reset Safeguards', () => {
    it('11. validates hotel name, phone, email, GSTIN, and invoice numbering', () => {
      expect(() => validateHotelSettings({ hotelName: '   ' })).toThrow(/hotel name/i);
      expect(() => validateHotelSettings({ phone: '123' })).toThrow(/phone/i);
      expect(() => validateHotelSettings({ email: 'bad-email' })).toThrow(/email/i);
      expect(() => validateHotelSettings({ gstin: 'BADGST' })).toThrow(/gstin/i);
      expect(() => validateHotelSettings({ nextInvoiceNumber: 0 })).toThrow(/positive integer/i);
      expect(() =>
        validateHotelSettings({ kitchenWarningMinutes: 20, kitchenDelayedMinutes: 15 })
      ).toThrow(/delayed threshold/i);
    });

    it('12. validates UPI ID format', () => {
      expect(isValidUpiVpa('mayurhotel.demo@upi')).toBe(true);
      expect(isValidUpiVpa('hotel_123@okicici')).toBe(true);
      expect(isValidUpiVpa('invalid-upi')).toBe(false);
      expect(() => mockSettingsService.updateSettings({ staticUpiVpa: 'bad' })).toThrow(/upi id/i);
    });

    it('13. changing settings does not mutate existing historical invoice snapshots', () => {
      const snapshotBefore = { ...sampleInvoices[0] };
      mockSettingsService.updateSettings({ defaultGstPercent: 18, invoicePrefix: 'NEW-INV' });
      expect(sampleInvoices[0].cgst).toBe(snapshotBefore.cgst);
      expect(sampleInvoices[0].invoiceNumber).toBe(snapshotBefore.invoiceNumber);
      mockSettingsService.resetDemoSettings(true);
    });

    it('14. configures role permissions as configuration-only and auto-enables view on manage', async () => {
      const roles = await mockPermissionSettingsService.getRoles();
      expect(roles.length).toBe(5);
      expect(roles.every((r) => r.isConfigurationOnly === true)).toBe(true);
      expect(PERMISSION_MODULES.length).toBe(14);

      const updated = await mockPermissionSettingsService.updateRolePermission(
        'Cashier',
        'Reports',
        { manage: true }
      );
      expect(updated.permissions.Reports).toEqual({ view: true, manage: true });
    });

    it('15. escapes CSV commas, double quotes, and newlines properly', () => {
      expect(escapeCsvCell('Plain')).toBe('Plain');
      expect(escapeCsvCell('A, B')).toBe('"A, B"');
      expect(escapeCsvCell('Say "Hi"')).toBe('"Say ""Hi"""');
      expect(escapeCsvCell('Line1\nLine2')).toBe('"Line1\nLine2"');

      const csv = buildCsvContent(['Col1', 'Col2'], [['a,b', 'c"d']]);
      expect(csv).toBe('Col1,Col2\n"a,b","c""d"');
    });

    it('16. generates valid Sales, Inventory, Expenses, and Payroll CSV strings', () => {
      expect(
        buildSalesReportCsv([
          {
            date: '2026-12-30',
            orderCount: 2,
            grossOrderValue: 1000,
            completedSales: 600,
            collectedPayments: 600,
            outstandingBalance: 400,
          },
        ])
      ).toContain('2026-12-30,2,1000.00,600.00,600.00,400.00');

      expect(buildInventoryCsv([])).toContain('Configured Unit Cost (INR)');
      expect(buildExpensesCsv([])).toContain('Description,Vendor,Amount (INR)');
      expect(buildPayrollCsv([])).toContain('Payroll ID,Employee,Role');
    });

    it('17. enforces explicit confirmation before resetting demo settings', () => {
      expect(() => mockSettingsService.resetDemoSettings(false)).toThrow(/confirmation/i);
      const reset = mockSettingsService.resetDemoSettings(true);
      expect(reset.hotelName).toContain('Mayur Hotel');
    });
  });

  // Additional focused edge tests to exceed 25 tests cleanly
  describe('Additional F10 Edge Cases', () => {
    it('18. handles empty date ranges gracefully in GST and Sales reports', () => {
      const emptyRange = resolveReportDateRange('custom', '2020-01-01', '2020-01-02');
      const gst = buildGstReport(sampleInvoices, emptyRange);
      expect(gst.invoiceCount).toBe(0);
      expect(gst.totalGst).toBe(0);

      const sales = buildSalesReports(
        sampleOrders,
        sampleTxns,
        sampleRefunds,
        [],
        emptyRange
      );
      expect(sales.dailySales.length).toBe(0);
      expect(sales.topFoods.length).toBe(0);
    });

    it('19. excludes inactive inventory items from stock valuation report', () => {
      const items: InventoryItem[] = [
        {
          id: 'act',
          name: 'Active',
          sku: 'A1',
          category: 'Grains',
          currentStock: 5,
          unit: 'kg',
          reorderLevel: 1,
          unitCost: 100,
          supplierId: 's1',
          supplierName: 'S1',
          isActive: true,
          lastUpdated: '2026-12-30',
        },
        {
          id: 'inact',
          name: 'Inactive',
          sku: 'I1',
          category: 'Grains',
          currentStock: 10,
          unit: 'kg',
          reorderLevel: 1,
          unitCost: 200,
          supplierId: 's1',
          supplierName: 'S1',
          isActive: false,
          lastUpdated: '2026-12-30',
        },
      ];
      const rep = buildPurchaseInventoryReports(
        items,
        [],
        [],
        [],
        [],
        [],
        [],
        [],
        resolveReportDateRange('all')
      );
      expect(rep.totalStockValuation).toBe(500);
    });

    it('20. tracks wastage and spoilage movements separately in inventory report', () => {
      const rep = buildPurchaseInventoryReports(
        [],
        [
          {
            id: 'm1',
            itemId: 'i1',
            itemName: 'Tomato',
            location: 'kitchen',
            movementType: 'Spoilage',
            quantityBase: 2,
            direction: 'out',
            referenceDoc: 'ADJ-1',
            previousStock: 10,
            newStock: 8,
            timestamp: '2026-12-30T10:00:00+05:30',
            createdBy: 'Manager',
          },
          {
            id: 'm2',
            itemId: 'i1',
            itemName: 'Tomato',
            location: 'store',
            movementType: 'Purchase Inward',
            quantityBase: 10,
            direction: 'in',
            referenceDoc: 'GRN-1',
            previousStock: 0,
            newStock: 10,
            timestamp: '2026-12-30T09:00:00+05:30',
            createdBy: 'Manager',
          },
        ],
        [],
        [],
        [],
        [],
        [],
        [],
        resolveReportDateRange('all')
      );
      expect(rep.wastageMovements.length).toBe(1);
      expect(rep.wastageMovements[0].movementType).toBe('Spoilage');
    });

    it('21. validates 7d and 30d presets include exact calendar day counts', () => {
      const now = new Date(2026, 11, 31);
      const r7 = resolveReportDateRange('7d', undefined, undefined, now);
      expect(r7.startDate).toBe('2026-12-25');
      expect(r7.endDate).toBe('2026-12-31');

      const r30 = resolveReportDateRange('30d', undefined, undefined, now);
      expect(r30.startDate).toBe('2026-12-02');
      expect(r30.endDate).toBe('2026-12-31');
    });

    it('22. updates valid hotel settings cleanly and reflects in store', () => {
      const updated = mockSettingsService.updateSettings({
        hotelName: 'Mayur Grand',
        city: 'Pune',
        nextInvoiceNumber: 9001,
      });
      expect(updated.hotelName).toBe('Mayur Grand');
      expect(updated.nextInvoiceNumber).toBe(9001);
      mockSettingsService.resetDemoSettings(true);
    });

    it('23. computes category expenses sorted descending by paid amount', () => {
      const expenses: Expense[] = [
        { id: '1', title: 'A', category: 'Water', amount: 500, date: '2026-12-30', paymentMode: 'Cash', recordedBy: 'M', status: 'paid' },
        { id: '2', title: 'B', category: 'Rent', amount: 15000, date: '2026-12-30', paymentMode: 'Bank', recordedBy: 'M', status: 'paid' },
        { id: '3', title: 'C', category: 'Water', amount: 700, date: '2026-12-30', paymentMode: 'Cash', recordedBy: 'M', status: 'paid' },
      ];
      const rep = buildExpensePayrollReports(expenses, [], resolveReportDateRange('all'));
      expect(rep.categoryExpenses).toEqual([
        { category: 'Rent', amount: 15000 },
        { category: 'Water', amount: 1200 },
      ]);
    });

    it('24. calculates customer outstanding balance in report summary', () => {
      const summary = calculateReportSummary(
        sampleOrders,
        sampleTxns,
        [],
        [],
        resolveReportDateRange('all')
      );
      // MH-101 (630) is paid; MH-102 (420) is pending-verification (not unpaid balance); MH-103 is cancelled
      expect(summary.outstandingCustomerBalance).toBe(0);
    });

    it('25. preserves zero-value and null CSV cells safely', () => {
      expect(escapeCsvCell(0)).toBe('0');
      expect(escapeCsvCell(null)).toBe('');
      expect(escapeCsvCell(undefined)).toBe('');
      expect(escapeCsvCell(false)).toBe('false');
    });
  });
});
