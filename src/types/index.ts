export type DietaryType = 'veg' | 'non-veg' | 'vegan' | 'egg';

export type OrderChannel = 'dine-in' | 'takeaway' | 'parcel' | 'online-pickup';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'cancelled';

export type PaymentMethod = 'UPI (Demo)' | 'Cash' | 'Card (Demo)' | 'Split (Demo)';

export type PaymentStatus =
  | 'paid'
  | 'partially-paid'
  | 'pending'
  | 'pending-verification'
  | 'refunded';

export type UpiVerificationStatus =
  | 'not-applicable'
  | 'pending-manual-check'
  | 'verified'
  | 'rejected';

export interface FoodVariant {
  id: string;
  name: string;
  additionalPrice: number;
  isActive: boolean;
}

export interface FoodAddOn {
  id: string;
  name: string;
  additionalPrice: number;
  isActive: boolean;
}

export interface FoodCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl?: string;
  itemCount: number;
  isActive: boolean;
  sortOrder: number;
}

export interface FoodItem {
  id: string;
  sku: string;
  name: string;
  categoryId: string;
  categoryName: string;
  description: string;
  price: number;
  dietary: DietaryType;
  spiceLevel: 'mild' | 'medium' | 'spicy';
  prepTimeMinutes: number;
  isAvailable: boolean;
  isActive: boolean;
  isPopular?: boolean;
  popularityScore?: number;
  gstPercent: number;
  imageUrl?: string;
  tags: string[];
  variants?: FoodVariant[];
  addOns?: FoodAddOn[];
}

export type CustomerType = 'regular' | 'walk-in' | 'corporate';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  customerType?: CustomerType;
  address?: string;
  gstin?: string;
  notes?: string;
  isActive?: boolean;
  createdAt?: string;
  totalOrders: number;
  totalSpent: number;
  lastVisit: string;
  loyaltyPoints: number;
  preferredChannel: OrderChannel;
}

export interface OrderItemSelection {
  id: string;
  name: string;
  additionalPrice: number;
}

export type KitchenItemStatus = 'pending' | 'preparing' | 'ready';

export type CustomerConfirmationStatus =
  | 'new-request'
  | 'calling-customer'
  | 'customer-confirmed'
  | 'customer-unreachable'
  | 'customer-cancelled'
  | 'rejected';

export type ManagerApprovalStatus = 'pending' | 'approved' | 'rejected';

export type RefundStatus = 'not-required' | 'refund-required' | 'refund-completed';

export interface ConfirmationHistoryEntry {
  id: string;
  status: CustomerConfirmationStatus;
  note?: string;
  timestamp: string;
  recordedBy: string;
}

export interface ManagerActionEntry {
  id: string;
  action: string;
  note?: string;
  timestamp: string;
  actor: string;
}

export interface CustomerPaymentSubmission {
  id: string;
  method: 'UPI';
  utrReference: string;
  submittedAmount: number;
  submittedAt: string;
  screenshotFilename?: string;
  notes?: string;
  status: 'pending-verification' | 'verified' | 'rejected';
  verifiedAmount?: number;
  actualBankRef?: string;
  verificationNote?: string;
  verifiedAt?: string;
}

export interface OrderItem {
  foodItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  dietary: DietaryType;
  gstPercent?: number;
  selectedVariant?: OrderItemSelection;
  selectedAddOns?: OrderItemSelection[];
  itemDiscount?: number;
  notes?: string;
  kitchenStatus?: KitchenItemStatus;
}

export interface Order {
  id: string;
  orderNumber: string;
  kotNumber?: string;
  invoiceNumber?: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  channel: OrderChannel;
  tableNumber?: string;
  guestCount?: number;
  status: OrderStatus;
  completionLabel?: 'Served' | 'Collected';
  items: OrderItem[];
  subtotal: number;
  discountType?: 'percent' | 'fixed';
  discountValue?: number;
  discountAmount?: number;
  gstAmount: number;
  roundOff?: number;
  totalAmount: number;
  paidAmount?: number;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethod;
  upiVerificationStatus?: UpiVerificationStatus;
  submittedUtr?: string;
  idempotencyKey?: string;
  createdAt: string;
  estimatedReadyAt?: string;
  notes?: string;
  requestedPickupTime?: string;
  customerConfirmationStatus?: CustomerConfirmationStatus;
  managerApprovalStatus?: ManagerApprovalStatus;
  isReleasedToKitchen?: boolean;
  releasedToKitchenAt?: string;
  refundStatus?: RefundStatus;
  cancellationReason?: string;
  confirmationHistory?: ConfirmationHistoryEntry[];
  actionHistory?: ManagerActionEntry[];
  paymentSubmissions?: CustomerPaymentSubmission[];
}

export interface HeldOrder {
  id: string;
  heldAt: string;
  channel: Exclude<OrderChannel, 'online-pickup'>;
  tableNumber?: string;
  guestCount?: number;
  customerName: string;
  customerPhone: string;
  notes?: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  items: OrderItem[];
}

export interface PosPaymentLeg {
  method: Exclude<PaymentMethod, 'Split (Demo)'>;
  amount: number;
  reference?: string;
}

export interface PosReceipt {
  invoiceNumber: string;
  orderNumber: string;
  createdAt: string;
  channel: OrderChannel;
  tableNumber?: string;
  customerName: string;
  customerPhone: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  cgst: number;
  sgst: number;
  roundOff: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
}

export interface KotTicket {
  id: string;
  kotNumber: string;
  orderId: string;
  orderNumber: string;
  channel: OrderChannel;
  tableNumber?: string;
  customerName: string;
  guestCount?: number;
  items: OrderItem[];
  notes?: string;
  createdAt: string;
  reprintCount: number;
}

export interface KitchenSettings {
  normalMaxMinutes: number;
  delayedMaxMinutes: number;
}

export interface KitchenSummary {
  newOrders: number;
  preparing: number;
  ready: number;
  completed: number;
  delayedOrders: number;
}

export interface OnlineOrderSummary {
  newRequests: number;
  awaitingConfirmation: number;
  confirmed: number;
  awaitingPayment: number;
  pendingVerification: number;
  paidApproved: number;
  preparing: number;
  readyForCollection: number;
  rejectedCancelled: number;
}

export type EmployeeDepartment =
  | 'Management'
  | 'Kitchen'
  | 'Service'
  | 'Accounts'
  | 'Billing'
  | 'Cleaning'
  | 'Other';

export type EmployeeSalaryType = 'monthly' | 'daily' | 'hourly';

export interface Employee {
  id: string;
  name: string;
  role:
    | 'Manager'
    | 'Head Chef'
    | 'Sous Chef'
    | 'Chef'
    | 'Kitchen Assistant'
    | 'Cashier'
    | 'Captain'
    | 'Steward'
    | 'Waiter'
    | 'Storekeeper'
    | 'Cleaning Staff'
    | 'Other';
  department: EmployeeDepartment;
  phone: string;
  email?: string;
  shift: 'Morning (7 AM - 3 PM)' | 'Evening (3 PM - 11 PM)' | 'Split Shift';
  salaryType?: EmployeeSalaryType;
  monthlySalary: number;
  address?: string;
  emergencyContact?: string;
  notes?: string;
  isActive?: boolean;
  status: 'on-duty' | 'off-duty' | 'on-leave';
  joinedDate: string;
}

export type PayrollStatus = 'draft' | 'pending' | 'partially-paid' | 'paid' | 'cancelled';

export interface PayrollPaymentEntry {
  id: string;
  amount: number;
  method: 'Cash' | 'Bank Transfer (Demo)' | 'UPI (Demo)';
  reference?: string;
  upiVerified?: boolean;
  upiVerificationStatus?: UpiVerificationStatus;
  actualBankRef?: string;
  verifiedAt?: string;
  verificationNote?: string;
  paidAt: string;
  recordedBy: string;
  idempotencyKey?: string;
}

export interface PayrollRecord {
  id: string;
  payrollNumber: string;
  employeeId: string;
  employeeSnapshot: {
    name: string;
    role: string;
    department: EmployeeDepartment;
    salaryType: EmployeeSalaryType;
    baseSalaryAtTime: number;
  };
  salaryPeriod: string; // e.g. '2026-12'
  baseSalary: number;
  allowances: number;
  deductions: number;
  advanceAdjustment: number;
  netPayable: number;
  paidAmount: number;
  remainingAmount: number;
  paymentDate?: string;
  paymentMethod?: 'Cash' | 'Bank Transfer (Demo)' | 'UPI (Demo)';
  status: PayrollStatus;
  payments: PayrollPaymentEntry[];
  notes?: string;
  createdAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  category: string;
  contactPerson: string;
  phone: string;
  email?: string;
  address?: string;
  gstin: string;
  outstandingBalance: number;
  notes?: string;
  isActive?: boolean;
}

export interface InventoryItem {
  id: string;
  name: string;
  sku: string;
  description?: string;
  category: string;
  currentStock: number;
  unit: string;
  purchaseUnit?: string;
  conversionFactor?: number;
  reorderLevel: number;
  reorderQuantity?: number;
  unitCost: number;
  supplierId: string;
  supplierName: string;
  isActive?: boolean;
  locationStock?: {
    store: number;
    kitchen: number;
  };
  lastUpdated: string;
}

export interface PurchaseOrderLine {
  itemId: string;
  itemName: string;
  sku: string;
  orderedQty: number;
  receivedQty: number;
  rejectedQty: number;
  purchaseUnit: string;
  baseUnit: string;
  conversionFactor: number;
  unitCost: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  date: string;
  expectedDeliveryDate?: string;
  itemsSummary: string;
  items?: PurchaseOrderLine[];
  discount?: number;
  gstAmount?: number;
  otherCharges?: number;
  totalAmount: number;
  notes?: string;
  status: 'draft' | 'ordered' | 'partially-received' | 'received' | 'cancelled';
}

export interface GrnLineItem {
  itemId: string;
  itemName: string;
  orderedQty: number;
  previouslyReceivedQty: number;
  currentReceivedQty: number;
  rejectedQty: number;
  acceptedQty: number;
  purchaseUnit: string;
  baseUnit: string;
  conversionFactor: number;
  unitCost: number;
}

export interface GoodsReceivedNote {
  id: string;
  grnNumber: string;
  poId: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  receivedAt: string;
  items: GrnLineItem[];
  notes?: string;
}

export interface PurchaseReturn {
  id: string;
  returnNumber: string;
  poNumber: string;
  grnNumber?: string;
  supplierId?: string;
  supplierName: string;
  date: string;
  itemId?: string;
  itemName?: string;
  quantity?: number;
  unitCost?: number;
  reason: string;
  notes?: string;
  creditAmount: number;
  status: 'draft' | 'approved' | 'returned' | 'rejected' | 'credited' | 'pending';
}

export type StockMovementType =
  | 'Opening Stock'
  | 'Purchase Inward'
  | 'Kitchen Transfer In'
  | 'Kitchen Transfer Out'
  | 'Purchase Return'
  | 'Stock Adjustment In'
  | 'Stock Adjustment Out'
  | 'Wastage'
  | 'Spoilage'
  | 'Future Recipe Consumption';

export interface StockMovement {
  id: string;
  itemId: string;
  itemName: string;
  location: 'store' | 'kitchen';
  movementType: StockMovementType;
  quantityBase: number;
  direction: 'in' | 'out';
  referenceDoc: string;
  unitCost?: number;
  previousStock: number;
  newStock: number;
  timestamp: string;
  notes?: string;
  createdBy: string;
  idempotencyKey?: string;
}

export interface KitchenStockTransfer {
  id: string;
  transferNumber: string;
  direction: 'inward' | 'outward';
  itemId: string;
  itemName: string;
  quantity: number;
  unit: string;
  baseQuantity: number;
  fromLocation: 'store' | 'kitchen';
  toLocation: 'store' | 'kitchen' | 'other';
  reason?: string;
  notes?: string;
  timestamp: string;
  idempotencyKey?: string;
}

export type StockAdjustmentReason =
  | 'Physical stock correction'
  | 'Wastage'
  | 'Spoilage'
  | 'Damage'
  | 'Expired stock'
  | 'Opening stock correction'
  | 'Other';

export interface StockAdjustment {
  id: string;
  itemId: string;
  itemName: string;
  location: 'store' | 'kitchen';
  direction: 'in' | 'out';
  quantity: number;
  reason: StockAdjustmentReason;
  notes?: string;
  managerName: string;
  timestamp: string;
  idempotencyKey?: string;
}

export interface RecipeIngredient {
  inventoryItemId: string;
  itemName: string;
  unit: string;
  quantityPerServing: number;
}

export interface FoodRecipe {
  foodItemId: string;
  foodItemName: string;
  ingredients: RecipeIngredient[];
  autoDeductEnabled: false;
  updatedAt: string;
}

export interface InventorySummary {
  totalItems: number;
  totalStockValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  todayInwardCount: number;
  todayOutwardCount: number;
  pendingPurchaseOrders: number;
  pendingPurchaseReturns: number;
}

export type ExpenseStatus = 'draft' | 'pending' | 'approved' | 'paid' | 'rejected' | 'cancelled';

export interface ExpenseStatusHistoryEntry {
  status: ExpenseStatus;
  timestamp: string;
  actor: string;
  note?: string;
}

export interface Expense {
  id: string;
  title: string;
  category:
    | 'Rent'
    | 'Electricity'
    | 'Water'
    | 'Gas'
    | 'Raw Materials'
    | 'Vegetables'
    | 'Groceries'
    | 'Staff Salary'
    | 'Maintenance'
    | 'Transport'
    | 'Internet / Telephone'
    | 'Cleaning'
    | 'Marketing'
    | 'Miscellaneous'
    | 'Utilities'
    | 'Ingredients'
    | 'Staff Welfare'
    | 'Rent & Lease'
    | (string & {});
  vendor?: string;
  amount: number;
  date: string;
  paymentMode: string;
  referenceNumber?: string;
  attachmentUrl?: string;
  status?: ExpenseStatus;
  paidAt?: string;
  statusHistory?: ExpenseStatusHistoryEntry[];
  recordedBy: string;
  notes?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  orderNumber: string;
  orderType?: OrderChannel;
  customerName: string;
  date: string;
  subtotal: number;
  discountAmount?: number;
  cgst: number;
  sgst: number;
  roundOff?: number;
  totalAmount: number;
  amountPaid?: number;
  balanceDue?: number;
  status: 'paid' | 'partially-paid' | 'unpaid' | 'void';
  paymentStatus?: PaymentStatus;
  refundStatus?: RefundStatus;
  isCancelled?: boolean;
}

export interface PaymentTransaction {
  id: string;
  transactionRef: string;
  invoiceNumber: string;
  orderNumber?: string;
  orderType?: OrderChannel;
  customerName: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  upiVerificationStatus?: UpiVerificationStatus;
  submittedUtr?: string;
  actualBankRef?: string;
  verifiedAmount?: number;
  verifiedAt?: string;
  verificationNote?: string;
  timestamp: string;
  isDemoTransaction: true;
}

export type RefundRecordStatus =
  | 'refund-required'
  | 'refund-pending'
  | 'refund-completed'
  | 'refund-rejected';

export interface RefundRecord {
  id: string;
  invoiceNumber: string;
  orderNumber: string;
  transactionId?: string;
  transactionRef?: string;
  customerName: string;
  refundAmount: number;
  eligibleCollectedAmount: number;
  method: string;
  refundReference?: string;
  refundDate?: string;
  managerNote?: string;
  status: RefundRecordStatus;
  createdAt: string;
  completedAt?: string;
}

export interface BillingSummary {
  totalInvoiced: number;
  totalCollected: number;
  outstandingAmount: number;
  partiallyPaidCount: number;
  fullyPaidCount: number;
  pendingUpiVerificationAmount: number;
  pendingUpiVerificationCount: number;
  refundRequiredAmount: number;
  refundCompletedAmount: number;
}

export interface PaymentSummary {
  cashCollected: number;
  verifiedUpiCollected: number;
  cardCollected: number;
  otherCollected: number;
  totalCollected: number;
  pendingVerificationAmount: number;
  pendingVerificationCount: number;
  refundedAmount: number;
}

export interface DailyCollectionReport {
  date: string;
  cashCollected: number;
  verifiedUpiCollected: number;
  cardCollected: number;
  otherCollected: number;
  totalCollected: number;
  pendingUpiAmount: number;
  refundCompletedAmount: number;
  netCollectionAfterRefunds: number;
  transactions: PaymentTransaction[];
  completedRefunds: RefundRecord[];
}

export interface DemoNotification {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type: 'order' | 'inventory' | 'system';
}

export interface DashboardSummary {
  todayRevenue: number;
  totalRevenue: number;
  todayOrders: number;
  totalExpenses: number;
  netCollection: number;
  pendingPaymentsAmount: number;
  activeKitchenTickets: number;
  lowStockCount: number;
  revenueByDay: { day: string; revenue: number; orders: number }[];
  revenueByCategory: { name: string; value: number }[];
}
