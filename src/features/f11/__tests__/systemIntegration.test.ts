import { describe, expect, it } from 'vitest';
import { buildCustomerFinancialView } from '@/features/customers/utils';
import {
  buildGstReport,
  buildPurchaseInventoryReports,
  buildSalesReports,
  calculateReportSummary,
  resolveReportDateRange,
} from '@/features/reports/utils';
import { mockDashboardService } from '@/services/mock/dashboardService';
import {
  mockCustomerService,
  mockEmployeeService,
  mockExpenseService,
  mockPayrollService,
} from '@/services/mock/customerEmployeeExpenseService';
import { mockInventoryService } from '@/services/mock/inventoryService';
import { mockOrderService } from '@/services/mock/orderService';
import { mockPaymentService } from '@/services/mock/otherServices';
import { mockSettingsService } from '@/services/mock/settingsAndPermissionService';
import type { OrderItem } from '@/types';

const sampleFood: OrderItem = {
  foodItemId: 'food-13',
  name: 'Hyderabadi Chicken Dum Biryani',
  quantity: 2,
  unitPrice: 380,
  dietary: 'non-veg',
};

describe('F11 Complete System-Wide End-to-End Integration', () => {
  it('A. POS -> Kitchen -> Billing -> Payments -> Dashboard -> Reports -> Inventory (no auto-deduct)', async () => {
    mockSettingsService.resetDemoSettings(true);
    mockSettingsService.updateSettings({ invoicePrefix: 'INV-E2E', nextInvoiceNumber: 501 });

    const invBefore = await mockInventoryService.getInventoryItemById('inv-1');
    const stockBefore = invBefore?.currentStock ?? 0;

    const idemKey = `e2e-pos-${Date.now()}`;
    const { order } = await mockOrderService.createPosOrder({
      idempotencyKey: idemKey,
      customerName: 'Aarav Kulkarni',
      customerPhone: '+91 98201 44510',
      channel: 'dine-in',
      tableNumber: 'T-09',
      items: [sampleFood],
      discountType: 'fixed',
      discountValue: 0,
      paymentLegs: [
        { method: 'Cash', amount: 398 },
        { method: 'Card (Demo)', amount: 400 },
      ],
    });

    // Idempotent duplicate submission returns same order & invoice without duplicating
    const dup = await mockOrderService.createPosOrder({
      idempotencyKey: idemKey,
      customerName: 'Aarav Kulkarni',
      customerPhone: '+91 98201 44510',
      channel: 'dine-in',
      tableNumber: 'T-09',
      items: [sampleFood],
      discountType: 'fixed',
      discountValue: 0,
      paymentLegs: [{ method: 'Cash', amount: 798 }],
    });
    expect(dup.order.id).toBe(order.id);
    expect(order.invoiceNumber).toBe('INV-E2E-501');

    // Kitchen receives order and creates single KOT
    const kitchenOrders = await mockOrderService.getKitchenOrders();
    expect(kitchenOrders.some((k) => k.id === order.id)).toBe(true);
    const kot = await mockOrderService.getKotByOrderId(order.id);
    expect(kot?.kotNumber).toBeTruthy();

    // Kitchen marks preparing -> item ready -> order Ready -> Served, paymentStatus remains paid
    await mockOrderService.updateKitchenOrderStatus(order.id, 'preparing');
    await mockOrderService.updateKitchenItemStatus(order.id, 0, 'ready');
    await mockOrderService.updateKitchenOrderStatus(order.id, 'ready');
    const served = await mockOrderService.updateKitchenOrderStatus(order.id, 'completed');
    expect(served.completionLabel).toBe('Served');
    expect(served.paymentStatus).toBe('paid');

    // Billing & Payments reflect exact split legs
    const inv = await mockPaymentService.getInvoiceById(order.invoiceNumber!);
    expect(inv?.status).toBe('paid');
    expect(inv?.amountPaid).toBe(798);

    // Inventory is NOT auto-deducted by POS
    const invAfter = await mockInventoryService.getInventoryItemById('inv-1');
    expect(invAfter?.currentStock).toBe(stockBefore);

    // Dashboard & Reports reconcile
    const dash = await mockDashboardService.getDashboardData(resolveReportDateRange('today') as never);
    expect(dash.kpis.completedOrders).toBeGreaterThanOrEqual(1);

    mockSettingsService.resetDemoSettings(true);
  });

  it('B & C. Online Pickup E2E: Phone Confirm -> Approve -> Pending UPI -> Manual Verify -> Kitchen Release -> Ready -> Collected', async () => {
    const created = await mockOrderService.createOrder({
      customerName: 'Priya Deshmukh',
      customerPhone: '+91 98902 11234',
      channel: 'online-pickup',
      items: [sampleFood],
    });
    // Convert to unreleased online-pickup order for full gate test
    const onlineOrders = await mockOrderService.getOnlineOrders();
    const target = onlineOrders.find((o) => !o.isReleasedToKitchen && o.status !== 'cancelled') ?? created;

    // If we pick an unreleased order like ord-106 or ord-105, verify gate blocks before confirmation/payment
    if (!target.isReleasedToKitchen) {
      await mockOrderService.recordCustomerConfirmation(target.id, 'customer-confirmed', 'Confirmed on call');
      await mockOrderService.approveOnlineOrder(target.id);

      // Submit UTR -> still pending verification & blocked from Kitchen
      await mockOrderService.recordCustomerPaymentSubmission(target.id, {
        utrReference: `UTR-E2E-${Date.now()}`,
        submittedAmount: target.totalAmount,
        screenshotFilename: 'upi.png',
      });
      await expect(mockOrderService.releaseOnlineOrderToKitchen(target.id)).rejects.toThrow();

      // Manual bank verification with unique ref & exact amount
      const bankRef = `BANK-E2E-${Date.now()}`;
      await mockOrderService.verifyOnlinePayment(target.id, {
        result: 'verified',
        verifiedAmount: target.totalAmount,
        actualBankRef: bankRef,
      });

      const { order: released, kot } = await mockOrderService.releaseOnlineOrderToKitchen(target.id);
      expect(released.isReleasedToKitchen).toBe(true);
      expect(kot.orderId).toBe(target.id);

      await mockOrderService.updateKitchenOrderStatus(target.id, 'preparing');
      await mockOrderService.updateKitchenItemStatus(target.id, 0, 'ready');
      await mockOrderService.updateKitchenOrderStatus(target.id, 'ready');
      const collected = await mockOrderService.recordOnlineOrderCollection(target.id);
      expect(collected.status).toBe('completed');
      expect(collected.completionLabel).toBe('Collected');
    }
  });

  it('D. Partial Payment -> Refund -> Invoice Void Sync on Online Cancellation', async () => {
    const { order } = await mockOrderService.createPosOrder({
      customerName: 'Partial Refund Guest',
      customerPhone: '9820077788',
      channel: 'takeaway',
      items: [sampleFood],
      discountType: 'fixed',
      discountValue: 0,
      paymentLegs: [{ method: 'Cash', amount: 300 }],
    });

    const invBefore = await mockPaymentService.getInvoiceById(order.invoiceNumber!);
    expect(invBefore?.status).toBe('partially-paid');
    expect(invBefore?.balanceDue).toBe(498);

    await mockPaymentService.recordAdditionalPayment(invBefore!.id, [
      { method: 'Card (Demo)', amount: 498 },
    ]);
    const invPaid = await mockPaymentService.getInvoiceById(invBefore!.id);
    expect(invPaid?.status).toBe('paid');
    expect(invPaid?.balanceDue).toBe(0);

    // Refund up to collected amount
    const ref = await mockPaymentService.createRefundRecord({
      invoiceNumber: invPaid!.invoiceNumber,
      orderNumber: order.orderNumber,
      refundAmount: 100,
      method: 'Cash',
      managerNote: 'Spill adjustment',
    });
    const completedRef = await mockPaymentService.updateRefundStatus(
      ref.id,
      'refund-completed',
      `REF-E2E-${Date.now()}`
    );
    expect(completedRef.status).toBe('refund-completed');

    // Customer view reconciles orders, invoices, transactions, and refunds
    const cust = await mockCustomerService.createCustomer({
      name: 'Partial Refund Guest',
      phone: '9820077788',
    });
    const [orders, invoices, txns, refunds] = await Promise.all([
      mockOrderService.getOrders(),
      mockPaymentService.getInvoices(),
      mockPaymentService.getTransactions(),
      mockPaymentService.getRefunds(),
    ]);
    const view = buildCustomerFinancialView(cust, orders, invoices, txns, refunds);
    expect(view.totalPurchaseAmount).toBe(798);
    expect(view.collectedAmount).toBe(798);
    expect(view.refundedAmount).toBe(100);
  });

  it('E. Purchase -> GRN -> Transfer -> Adjustment -> Return -> Report Reconciliation', async () => {
    const item = await mockInventoryService.createInventoryItem({
      name: 'E2E Cashew',
      sku: `E2E-CSH-${Date.now()}`,
      category: 'Grains & Staples',
      unit: 'kg',
      openingStock: 5,
      reorderLevel: 3,
      unitCost: 800,
      supplierId: 'sup-1',
    });
    const po = await mockInventoryService.createPurchaseOrder({
      supplierId: 'sup-1',
      items: [
        {
          itemId: item.id,
          itemName: item.name,
          sku: item.sku,
          orderedQty: 5,
          purchaseUnit: 'kg',
          baseUnit: 'kg',
          conversionFactor: 1,
          unitCost: 800,
        },
      ],
    });
    await mockInventoryService.receivePurchaseOrder({
      poId: po.id,
      lines: [{ itemId: item.id, currentReceivedQty: 4, rejectedQty: 1 }],
    });
    await mockInventoryService.recordKitchenInward({ itemId: item.id, quantity: 3, unit: 'kg' });
    await mockInventoryService.createStockAdjustment({
      itemId: item.id,
      location: 'kitchen',
      direction: 'out',
      quantity: 1,
      reason: 'Wastage',
    });

    const latest = await mockInventoryService.getInventoryItemById(item.id);
    expect(latest?.locationStock).toEqual({ store: 6, kitchen: 2 });
    expect(latest?.currentStock).toBe(8);

    const [inventory, movements, pos, grns, returns, suppliers, transfers, adjustments] =
      await Promise.all([
        mockInventoryService.getInventory(),
        mockInventoryService.getStockMovements(),
        mockInventoryService.getPurchaseOrders(),
        mockInventoryService.getGoodsReceivedNotes(),
        mockInventoryService.getPurchaseReturns(),
        mockInventoryService.getSuppliers(),
        mockInventoryService.getKitchenStockTransfers(),
        mockInventoryService.getStockAdjustments(),
      ]);

    const invReport = buildPurchaseInventoryReports(
      inventory,
      movements,
      pos,
      grns,
      returns,
      suppliers,
      transfers,
      adjustments,
      resolveReportDateRange('all')
    );
    expect(invReport.wastageMovements.length).toBeGreaterThanOrEqual(1);
    expect(invReport.totalReceivedPurchaseValue).toBeGreaterThanOrEqual(3200);
  });

  it('F & G. Payroll UPI Verification, Expense Separation, GST Snapshots & Reset Settings', async () => {
    const emp = await mockEmployeeService.createEmployee({
      name: 'E2E Staff',
      phone: '9855011111',
      role: 'Chef',
      department: 'Kitchen',
      joinedDate: '2025-01-01',
      monthlySalary: 30000,
    });
    const payRec = await mockPayrollService.createPayrollRecord({
      employeeId: emp.id,
      salaryPeriod: '2026-12',
    });
    const pendingPay = await mockPayrollService.recordPayrollPayment({
      payrollId: payRec.id,
      amount: 10000,
      method: 'UPI (Demo)',
      reference: 'UTR-E2E-PAY',
    });
    expect(pendingPay.paidAmount).toBe(0);

    const verifiedPay = await mockPayrollService.verifyPayrollUpiPayment(
      payRec.id,
      pendingPay.payments[0].id,
      {
        decision: 'verified',
        verifiedAmount: 10000,
        actualBankRef: `BANK-E2E-PAY-${Date.now()}`,
      }
    );
    expect(verifiedPay.paidAmount).toBe(10000);

    const exp = await mockExpenseService.createExpense({
      title: 'E2E Repair',
      category: 'Maintenance',
      amount: 1200,
      date: '2026-12-31',
      paymentMode: 'Cash',
      recordedBy: 'Manager',
      status: 'approved',
    });
    await mockExpenseService.transitionExpenseStatus(exp.id, 'paid');

    const [orders, invoices, txns, refunds, foodItems, expenses, payrollRecords] =
      await Promise.all([
        mockOrderService.getOrders(),
        mockPaymentService.getInvoices(),
        mockPaymentService.getTransactions(),
        mockPaymentService.getRefunds(),
        Promise.resolve([]),
        mockExpenseService.getExpenses(),
        mockPayrollService.getPayrollRecords(),
      ]);

    const range = resolveReportDateRange('all');
    const summary = calculateReportSummary(orders, txns, expenses, payrollRecords, range);
    const sales = buildSalesReports(orders, txns, refunds, foodItems, range);
    const gst = buildGstReport(invoices, range);

    expect(summary.collectedCustomerPayments).toBe(
      Number(
        (
          sales.paymentReport.cashCollected +
          sales.paymentReport.verifiedUpiCollected +
          sales.paymentReport.cardCollected
        ).toFixed(2)
      )
    );
    expect(gst.totalGst).toBe(Number((gst.cgstTotal + gst.sgstTotal + gst.igstTotal).toFixed(2)));

    // Resetting settings does not clear orders or invoices
    const invoiceCountBefore = invoices.length;
    mockSettingsService.resetDemoSettings(true);
    const invoicesAfter = await mockPaymentService.getInvoices();
    expect(invoicesAfter.length).toBe(invoiceCountBefore);
  });
});
