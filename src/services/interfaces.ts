import type { DashboardDateRange, DashboardPayload } from '@/features/dashboard/types';
import type {
  BillingSummary,
  Customer,
  CustomerConfirmationStatus,
  CustomerPaymentSubmission,
  CustomerType,
  DailyCollectionReport,
  DashboardSummary,
  Employee,
  EmployeeDepartment,
  EmployeeSalaryType,
  Expense,
  ExpenseStatus,
  FoodCategory,
  FoodItem,
  FoodRecipe,
  GoodsReceivedNote,
  HeldOrder,
  InventoryItem,
  InventorySummary,
  Invoice,
  KitchenItemStatus,
  KitchenSettings,
  KitchenStockTransfer,
  KitchenSummary,
  KotTicket,
  OnlineOrderSummary,
  Order,
  OrderChannel,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentSummary,
  PaymentTransaction,
  PayrollRecord,
  PosPaymentLeg,
  PosReceipt,
  PurchaseOrder,
  PurchaseOrderLine,
  PurchaseReturn,
  RecipeIngredient,
  RefundRecord,
  RefundRecordStatus,
  StockAdjustment,
  StockAdjustmentReason,
  StockMovement,
  Supplier,
} from '@/types';

export interface IFoodService {
  getCategories(): Promise<FoodCategory[]>;
  createCategory(category: Omit<FoodCategory, 'id' | 'itemCount' | 'slug'>): Promise<FoodCategory>;
  updateCategory(id: string, patch: Partial<Omit<FoodCategory, 'id' | 'itemCount'>>): Promise<FoodCategory | undefined>;
  deleteCategory(id: string): Promise<void>;
  updateCategoryStatus(id: string, isActive: boolean): Promise<FoodCategory | undefined>;
  getFoodItems(): Promise<FoodItem[]>;
  getFoodItemById(id: string): Promise<FoodItem | undefined>;
  toggleAvailability(id: string): Promise<FoodItem | undefined>;
  updateFoodAvailability(id: string, isAvailable: boolean): Promise<FoodItem | undefined>;
  updateFoodActiveStatus(id: string, isActive: boolean): Promise<FoodItem | undefined>;
  createFoodItem(item: Omit<FoodItem, 'id'>): Promise<FoodItem>;
  updateFoodItem(id: string, patch: Partial<Omit<FoodItem, 'id'>>): Promise<FoodItem | undefined>;
  deleteFoodItem(id: string): Promise<void>;
}

export interface CreateOrderInput {
  customerName: string;
  customerPhone: string;
  channel: OrderChannel;
  tableNumber?: string;
  items: OrderItem[];
  paymentMethod?: PaymentMethod;
  notes?: string;
}

export interface CreatePosOrderInput {
  idempotencyKey?: string;
  customerName: string;
  customerPhone: string;
  channel: Exclude<OrderChannel, 'online-pickup'>;
  tableNumber?: string;
  guestCount?: number;
  items: OrderItem[];
  discountType: 'percent' | 'fixed';
  discountValue: number;
  notes?: string;
  paymentLegs: PosPaymentLeg[];
}

export interface RecordPaymentSubmissionInput {
  utrReference: string;
  submittedAmount: number;
  screenshotFilename?: string;
  notes?: string;
}

export interface VerifyOnlinePaymentInput {
  result: 'verified' | 'rejected';
  verifiedAmount: number;
  actualBankRef: string;
  note?: string;
}

export interface IOrderService {
  getOrders(): Promise<Order[]>;
  getOrderById(id: string): Promise<Order | undefined>;
  updateOrderStatus(id: string, status: OrderStatus): Promise<Order | undefined>;
  verifyOrderUpi(id: string, verified: boolean): Promise<Order | undefined>;
  createOrder(input: CreateOrderInput): Promise<Order>;
  createPosOrder(input: CreatePosOrderInput): Promise<{ order: Order; receipt: PosReceipt }>;
  getPosOrders(): Promise<Order[]>;
  getPosOrderById(id: string): Promise<Order | undefined>;
  updatePosOrder(id: string, patch: Partial<Order>): Promise<Order | undefined>;
  holdOrder(input: Omit<HeldOrder, 'id' | 'heldAt'>): Promise<HeldOrder>;
  getHeldOrders(): Promise<HeldOrder[]>;
  resumeHeldOrder(id: string): Promise<HeldOrder | undefined>;
  deleteHeldOrder(id: string): Promise<void>;
  generatePosReceipt(orderId: string): Promise<PosReceipt | undefined>;
  getPosOrderHistory(): Promise<Order[]>;
  // Kitchen & KOT operations
  getKitchenOrders(): Promise<Order[]>;
  getKitchenOrderById(id: string): Promise<Order | undefined>;
  getKitchenSummary(nowMs?: number): Promise<KitchenSummary>;
  updateKitchenOrderStatus(id: string, nextStatus: OrderStatus): Promise<Order>;
  updateKitchenItemStatus(
    orderId: string,
    itemIndex: number,
    status: KitchenItemStatus
  ): Promise<Order>;
  getKotByOrderId(orderId: string): Promise<KotTicket | undefined>;
  generateKot(orderId: string, isReprint?: boolean): Promise<KotTicket>;
  getKotHistory(): Promise<KotTicket[]>;
  getKitchenSettings(): Promise<KitchenSettings>;
  updateKitchenSettings(patch: Partial<KitchenSettings>): Promise<KitchenSettings>;
  // Online Order Management operations (F6)
  getOnlineOrders(): Promise<Order[]>;
  getOnlineOrderById(id: string): Promise<Order | undefined>;
  getOnlineOrderSummary(): Promise<OnlineOrderSummary>;
  recordCustomerConfirmation(
    id: string,
    status: CustomerConfirmationStatus,
    note?: string
  ): Promise<Order>;
  approveOnlineOrder(id: string, note?: string): Promise<Order>;
  rejectOnlineOrder(id: string, reason: string): Promise<Order>;
  recordCustomerPaymentSubmission(
    id: string,
    input: RecordPaymentSubmissionInput
  ): Promise<Order>;
  verifyOnlinePayment(id: string, input: VerifyOnlinePaymentInput): Promise<Order>;
  getPaymentVerificationHistory(id: string): Promise<CustomerPaymentSubmission[]>;
  releaseOnlineOrderToKitchen(id: string): Promise<{ order: Order; kot: KotTicket }>;
  cancelOnlineOrder(id: string, reason: string): Promise<Order>;
  recordOnlineOrderCollection(id: string): Promise<Order>;
  getOnlineOrderHistory(): Promise<Order[]>;
}

export interface CreateCustomerInput {
  name: string;
  phone: string;
  email?: string;
  customerType?: CustomerType;
  address?: string;
  gstin?: string;
  notes?: string;
  isActive?: boolean;
  preferredChannel?: OrderChannel;
}

export interface ICustomerService {
  getCustomers(): Promise<Customer[]>;
  getCustomerById(id: string): Promise<Customer | undefined>;
  createCustomer(input: CreateCustomerInput): Promise<Customer>;
  updateCustomer(id: string, patch: Partial<CreateCustomerInput>): Promise<Customer>;
  setCustomerActive(id: string, isActive: boolean): Promise<Customer>;
  deleteCustomer(id: string): Promise<void>;
}

export interface VerifyInvoicePaymentInput {
  result: 'verified' | 'rejected';
  verifiedAmount: number;
  actualBankRef: string;
  note?: string;
}

export interface CreateRefundInput {
  invoiceNumber: string;
  orderNumber: string;
  transactionId?: string;
  refundAmount: number;
  method: string;
  managerNote?: string;
}

export interface IPaymentService {
  getInvoices(): Promise<Invoice[]>;
  getInvoiceById(id: string): Promise<Invoice | undefined>;
  getBillingSummary(range?: DashboardDateRange): Promise<BillingSummary>;
  getTransactions(): Promise<PaymentTransaction[]>;
  getPaymentTransactions(): Promise<PaymentTransaction[]>;
  getPaymentById(id: string): Promise<PaymentTransaction | undefined>;
  getPaymentSummary(range?: DashboardDateRange): Promise<PaymentSummary>;
  recordDemoPayment(invoiceId: string, method: PaymentMethod): Promise<PaymentTransaction | undefined>;
  verifyUpiTransaction(id: string, verified: boolean): Promise<PaymentTransaction | undefined>;
  recordAdditionalPayment(invoiceId: string, legs: PosPaymentLeg[]): Promise<PaymentTransaction[]>;
  getOutstandingInvoices(): Promise<Invoice[]>;
  getPendingUpiVerifications(): Promise<PaymentTransaction[]>;
  verifyInvoicePayment(
    transactionId: string,
    input: VerifyInvoicePaymentInput
  ): Promise<PaymentTransaction>;
  getRefunds(): Promise<RefundRecord[]>;
  markOrderCancelled(orderNumber: string): void;
  createRefundRecord(input: CreateRefundInput): Promise<RefundRecord>;
  updateRefundStatus(
    refundId: string,
    status: RefundRecordStatus,
    refundReference?: string,
    managerNote?: string
  ): Promise<RefundRecord>;
  getDailyCollectionReport(dateKey: string): Promise<DailyCollectionReport>;
  registerPosBillingAndPayments(
    order: Order,
    cgst: number,
    sgst: number,
    legs: PosPaymentLeg[]
  ): Promise<void>;
}

export interface CreateInventoryItemInput {
  name: string;
  sku: string;
  description?: string;
  category: string;
  unit: string;
  purchaseUnit?: string;
  conversionFactor?: number;
  openingStock: number;
  reorderLevel: number;
  reorderQuantity?: number;
  unitCost: number;
  supplierId: string;
  isActive?: boolean;
}

export interface CreatePurchaseOrderInput {
  supplierId: string;
  date?: string;
  expectedDeliveryDate?: string;
  items: Omit<PurchaseOrderLine, 'receivedQty' | 'rejectedQty'>[];
  discount?: number;
  gstAmount?: number;
  otherCharges?: number;
  notes?: string;
  asDraft?: boolean;
}

export interface ReceivePurchaseInput {
  poId: string;
  lines: {
    itemId: string;
    currentReceivedQty: number;
    rejectedQty: number;
  }[];
  notes?: string;
  idempotencyKey?: string;
}

export interface KitchenTransferInput {
  itemId: string;
  quantity: number;
  unit: string;
  reason?: string;
  notes?: string;
  idempotencyKey?: string;
}

export interface CreateStockAdjustmentInput {
  itemId: string;
  location: 'store' | 'kitchen';
  direction: 'in' | 'out';
  quantity: number;
  reason: StockAdjustmentReason;
  notes?: string;
  managerName?: string;
  idempotencyKey?: string;
}

export interface CreatePurchaseReturnInput {
  poNumber: string;
  grnNumber?: string;
  itemId: string;
  quantity: number;
  reason: string;
  notes?: string;
}

export interface IInventoryService {
  getInventory(): Promise<InventoryItem[]>;
  getInventoryItems(): Promise<InventoryItem[]>;
  getInventoryItemById(id: string): Promise<InventoryItem | undefined>;
  createInventoryItem(input: CreateInventoryItemInput): Promise<InventoryItem>;
  updateInventoryItem(
    id: string,
    patch: Partial<Omit<InventoryItem, 'id' | 'currentStock' | 'locationStock'>>
  ): Promise<InventoryItem>;
  deactivateInventoryItem(id: string): Promise<InventoryItem>;
  getInventorySummary(todayDateKey?: string): Promise<InventorySummary>;
  getInventoryCategories(): Promise<string[]>;
  getStockMovements(): Promise<StockMovement[]>;
  getItemStockHistory(itemId: string): Promise<StockMovement[]>;
  // Suppliers
  getSuppliers(): Promise<Supplier[]>;
  createSupplier(input: Omit<Supplier, 'id'>): Promise<Supplier>;
  updateSupplier(id: string, patch: Partial<Omit<Supplier, 'id'>>): Promise<Supplier>;
  deactivateSupplier(id: string): Promise<Supplier>;
  deleteSupplier(id: string): Promise<void>;
  // Purchases & GRN
  getPurchases(): Promise<PurchaseOrder[]>;
  getPurchaseOrders(): Promise<PurchaseOrder[]>;
  getPurchaseOrderById(id: string): Promise<PurchaseOrder | undefined>;
  createPurchaseOrder(input: CreatePurchaseOrderInput): Promise<PurchaseOrder>;
  updatePurchaseOrder(
    id: string,
    patch: Partial<CreatePurchaseOrderInput>
  ): Promise<PurchaseOrder>;
  confirmPurchaseOrder(id: string): Promise<PurchaseOrder>;
  cancelPurchaseOrder(id: string): Promise<PurchaseOrder>;
  receivePurchaseOrder(input: ReceivePurchaseInput): Promise<GoodsReceivedNote>;
  getGoodsReceivedNotes(): Promise<GoodsReceivedNote[]>;
  getPurchaseHistory(): Promise<PurchaseOrder[]>;
  // Kitchen Inward / Outward
  recordKitchenInward(input: KitchenTransferInput): Promise<KitchenStockTransfer>;
  recordKitchenOutward(input: KitchenTransferInput): Promise<KitchenStockTransfer>;
  getKitchenStockTransfers(): Promise<KitchenStockTransfer[]>;
  // Purchase Returns
  getPurchaseReturns(): Promise<PurchaseReturn[]>;
  createPurchaseReturn(input: CreatePurchaseReturnInput): Promise<PurchaseReturn>;
  approvePurchaseReturn(id: string): Promise<PurchaseReturn>;
  completePurchaseReturn(id: string): Promise<PurchaseReturn>;
  // Stock Adjustments
  adjustStock(id: string, delta: number): Promise<InventoryItem | undefined>;
  createStockAdjustment(input: CreateStockAdjustmentInput): Promise<StockAdjustment>;
  getStockAdjustments(): Promise<StockAdjustment[]>;
  // Recipes
  getFoodRecipes(): Promise<FoodRecipe[]>;
  saveFoodRecipe(
    foodItemId: string,
    foodItemName: string,
    ingredients: RecipeIngredient[]
  ): Promise<FoodRecipe>;
  // Reports
  getInventoryReport(): Promise<{
    totalValue: number;
    lowStock: InventoryItem[];
    outOfStock: InventoryItem[];
    items: InventoryItem[];
  }>;
  getPurchaseReport(): Promise<{
    totalPurchased: number;
    totalReturned: number;
    ordersCount: number;
    orders: PurchaseOrder[];
    returns: PurchaseReturn[];
  }>;
  getSupplierReport(): Promise<
    { supplier: Supplier; orderCount: number; totalPurchased: number }[]
  >;
}

export interface CreateEmployeeInput {
  name: string;
  phone: string;
  email?: string;
  role: Employee['role'];
  department: EmployeeDepartment;
  shift?: Employee['shift'];
  joinedDate: string;
  salaryType?: EmployeeSalaryType;
  monthlySalary: number;
  address?: string;
  emergencyContact?: string;
  notes?: string;
  isActive?: boolean;
  status?: Employee['status'];
}

export interface CreatePayrollInput {
  employeeId: string;
  salaryPeriod: string;
  allowances?: number;
  deductions?: number;
  advanceAdjustment?: number;
  notes?: string;
  asDraft?: boolean;
}

export interface RecordPayrollPaymentInput {
  payrollId: string;
  amount: number;
  method: 'Cash' | 'Bank Transfer (Demo)' | 'UPI (Demo)';
  reference?: string;
  upiVerified?: boolean;
  recordedBy?: string;
  idempotencyKey?: string;
}

export interface CreateExpenseInput {
  title: string;
  category: Expense['category'];
  vendor?: string;
  amount: number;
  date: string;
  paymentMode: string;
  referenceNumber?: string;
  attachmentUrl?: string;
  notes?: string;
  recordedBy: string;
  status?: Extract<ExpenseStatus, 'draft' | 'pending' | 'approved'>;
}

export interface IEmployeeService {
  getEmployees(): Promise<Employee[]>;
  getEmployeeById(id: string): Promise<Employee | undefined>;
  createEmployee(input: CreateEmployeeInput): Promise<Employee>;
  updateEmployee(id: string, patch: Partial<CreateEmployeeInput>): Promise<Employee>;
  setEmployeeActive(id: string, isActive: boolean): Promise<Employee>;
}

export interface VerifyPayrollUpiInput {
  decision: 'verified' | 'rejected';
  verifiedAmount: number;
  actualBankRef: string;
  note?: string;
  verifiedBy?: string;
}

export interface IPayrollService {
  getPayrollRecords(): Promise<PayrollRecord[]>;
  createPayrollRecord(input: CreatePayrollInput): Promise<PayrollRecord>;
  recordPayrollPayment(input: RecordPayrollPaymentInput): Promise<PayrollRecord>;
  verifyPayrollUpiPayment(
    payrollId: string,
    paymentId: string,
    input: VerifyPayrollUpiInput
  ): Promise<PayrollRecord>;
  cancelPayrollRecord(id: string): Promise<PayrollRecord>;
}

export interface IExpenseService {
  getExpenses(): Promise<Expense[]>;
  createExpense(input: CreateExpenseInput): Promise<Expense>;
  updateExpense(
    id: string,
    patch: Partial<Omit<CreateExpenseInput, 'status'>>
  ): Promise<Expense>;
  transitionExpenseStatus(
    id: string,
    nextStatus: ExpenseStatus,
    options?: {
      actor?: string;
      note?: string;
      paymentMode?: string;
      referenceNumber?: string;
      idempotencyKey?: string;
    }
  ): Promise<Expense>;
  getExpenseCategories(): Promise<string[]>;
}

export interface IStaffAndExpenseService {
  getEmployees(): Promise<Employee[]>;
  getExpenses(): Promise<Expense[]>;
  addExpense(expense: Omit<Expense, 'id'>): Promise<Expense>;
}

export interface IReportService {
  getDashboardSummary(): Promise<DashboardSummary>;
}

export interface IDashboardService {
  getDashboardData(range: DashboardDateRange): Promise<DashboardPayload>;
}
