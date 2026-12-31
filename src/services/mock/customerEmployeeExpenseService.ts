import {
  DEMO_CUSTOMERS,
  DEMO_EMPLOYEES,
  DEMO_EXPENSES,
  DEMO_INVOICES,
  DEMO_ORDERS,
} from '@/data/demoData';
import {
  isValidEmail,
  isValidGstin,
  isValidIndianPhone,
  normalizePhone,
} from '@/features/customers/utils';
import { getLocalDateKey } from '@/features/dashboard/calculations';
import { calculatePayrollNetPayable } from '@/features/employees/utils';
import { STANDARD_EXPENSE_CATEGORIES } from '@/features/expenses/utils';
import type {
  CreateCustomerInput,
  CreateEmployeeInput,
  CreateExpenseInput,
  CreatePayrollInput,
  ICustomerService,
  IEmployeeService,
  IExpenseService,
  IPayrollService,
  IStaffAndExpenseService,
  RecordPayrollPaymentInput,
  VerifyPayrollUpiInput,
} from '@/services/interfaces';
import type {
  Customer,
  Employee,
  Expense,
  ExpenseStatus,
  PayrollPaymentEntry,
  PayrollRecord,
} from '@/types';

const delay = (ms = 80) => new Promise((resolve) => setTimeout(resolve, ms));

let customersStore: Customer[] = DEMO_CUSTOMERS.map((c) => ({
  ...c,
  customerType: c.customerType ?? 'regular',
  isActive: c.isActive ?? true,
  createdAt: c.createdAt ?? c.lastVisit,
}));

let employeesStore: Employee[] = DEMO_EMPLOYEES.map((e) => ({
  ...e,
  salaryType: e.salaryType ?? 'monthly',
  isActive: e.isActive ?? true,
}));

let payrollStore: PayrollRecord[] = [
  {
    id: 'pay-101',
    payrollNumber: 'PAY-2026-12-001',
    employeeId: 'emp-1',
    employeeSnapshot: {
      name: 'Rajeshwar Rao',
      role: 'Manager',
      department: 'Management',
      salaryType: 'monthly',
      baseSalaryAtTime: 62000,
    },
    salaryPeriod: '2026-12',
    baseSalary: 62000,
    allowances: 3000,
    deductions: 0,
    advanceAdjustment: 0,
    netPayable: 65000,
    paidAmount: 65000,
    remainingAmount: 0,
    paymentDate: '2026-12-30T11:00:00+05:30',
    paymentMethod: 'Bank Transfer (Demo)',
    status: 'paid',
    payments: [
      {
        id: 'pp-101',
        amount: 65000,
        method: 'Bank Transfer (Demo)',
        reference: 'SAL-DEC-001',
        paidAt: '2026-12-30T11:00:00+05:30',
        recordedBy: 'Rajeshwar Rao',
      },
    ],
    notes: 'Demo December payroll',
    createdAt: '2026-12-28T10:00:00+05:30',
  },
  {
    id: 'pay-102',
    payrollNumber: 'PAY-2026-12-002',
    employeeId: 'emp-2',
    employeeSnapshot: {
      name: 'Chef Harpreet Singh',
      role: 'Head Chef',
      department: 'Kitchen',
      salaryType: 'monthly',
      baseSalaryAtTime: 58000,
    },
    salaryPeriod: '2026-12',
    baseSalary: 58000,
    allowances: 2000,
    deductions: 0,
    advanceAdjustment: 5000,
    netPayable: 55000,
    paidAmount: 25000,
    remainingAmount: 30000,
    paymentDate: '2026-12-29T16:30:00+05:30',
    paymentMethod: 'Cash',
    status: 'partially-paid',
    payments: [
      {
        id: 'pp-102',
        amount: 25000,
        method: 'Cash',
        reference: 'CASH-PART-01',
        paidAt: '2026-12-29T16:30:00+05:30',
        recordedBy: 'Rajeshwar Rao',
      },
    ],
    notes: 'Demo partial salary disbursement',
    createdAt: '2026-12-28T10:05:00+05:30',
  },
];

let expensesStore: Expense[] = DEMO_EXPENSES.map((e) => ({
  ...e,
  status: e.status ?? 'paid',
  paidAt: e.paidAt ?? `${e.date}T12:00:00+05:30`,
  statusHistory: e.statusHistory ?? [
    {
      status: 'paid',
      timestamp: `${e.date}T12:00:00+05:30`,
      actor: e.recordedBy,
      note: 'Demo paid expense record',
    },
  ],
}));

let payrollSeq = 2;

export const mockCustomerService: ICustomerService = {
  async getCustomers() {
    await delay();
    return [...customersStore];
  },

  async getCustomerById(id: string) {
    await delay(50);
    return customersStore.find((c) => c.id === id);
  },

  async createCustomer(input: CreateCustomerInput) {
    await delay(70);
    const name = input.name.trim();
    if (!name) throw new Error('Customer name is required.');
    if (!isValidIndianPhone(input.phone)) {
      throw new Error('Enter a valid 10-digit Indian mobile number.');
    }
    const phoneNorm = normalizePhone(input.phone);
    if (customersStore.some((c) => normalizePhone(c.phone) === phoneNorm)) {
      throw new Error(`A customer with mobile number ${input.phone.trim()} already exists.`);
    }
    if (input.email?.trim() && !isValidEmail(input.email)) {
      throw new Error('Invalid email address format.');
    }
    if (input.gstin?.trim() && !isValidGstin(input.gstin)) {
      throw new Error('Invalid GSTIN format (expected 15-character GSTIN).');
    }

    const nowIso = new Date().toISOString();
    const created: Customer = {
      id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name,
      phone: input.phone.trim(),
      email: input.email?.trim() ?? '',
      customerType: input.customerType ?? 'regular',
      address: input.address?.trim() || undefined,
      gstin: input.gstin?.trim().toUpperCase() || undefined,
      notes: input.notes?.trim() || undefined,
      isActive: input.isActive ?? true,
      createdAt: nowIso,
      totalOrders: 0,
      totalSpent: 0,
      lastVisit: nowIso,
      loyaltyPoints: 0,
      preferredChannel: input.preferredChannel ?? 'dine-in',
    };
    customersStore = [created, ...customersStore];
    return created;
  },

  async updateCustomer(id: string, patch: Partial<CreateCustomerInput>) {
    await delay(70);
    const idx = customersStore.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error('Customer not found.');
    const current = customersStore[idx];

    if (patch.name !== undefined && !patch.name.trim()) {
      throw new Error('Customer name cannot be empty.');
    }
    if (patch.phone !== undefined) {
      if (!isValidIndianPhone(patch.phone)) {
        throw new Error('Enter a valid 10-digit Indian mobile number.');
      }
      const phoneNorm = normalizePhone(patch.phone);
      if (
        customersStore.some(
          (c) => c.id !== id && normalizePhone(c.phone) === phoneNorm
        )
      ) {
        throw new Error(`Mobile number ${patch.phone.trim()} is already assigned to another customer.`);
      }
    }
    if (patch.email !== undefined && patch.email.trim() && !isValidEmail(patch.email)) {
      throw new Error('Invalid email address format.');
    }
    if (patch.gstin !== undefined && patch.gstin.trim() && !isValidGstin(patch.gstin)) {
      throw new Error('Invalid GSTIN format (expected 15-character GSTIN).');
    }

    const updated: Customer = {
      ...current,
      name: patch.name !== undefined ? patch.name.trim() : current.name,
      phone: patch.phone !== undefined ? patch.phone.trim() : current.phone,
      email: patch.email !== undefined ? patch.email.trim() : current.email,
      customerType: patch.customerType ?? current.customerType,
      address: patch.address !== undefined ? patch.address.trim() || undefined : current.address,
      gstin:
        patch.gstin !== undefined
          ? patch.gstin.trim().toUpperCase() || undefined
          : current.gstin,
      notes: patch.notes !== undefined ? patch.notes.trim() || undefined : current.notes,
      isActive: patch.isActive ?? current.isActive,
      preferredChannel: patch.preferredChannel ?? current.preferredChannel,
    };

    customersStore = [
      ...customersStore.slice(0, idx),
      updated,
      ...customersStore.slice(idx + 1),
    ];
    return updated;
  },

  async setCustomerActive(id: string, isActive: boolean) {
    return this.updateCustomer(id, { isActive });
  },

  async deleteCustomer(id: string) {
    await delay(60);
    const customer = customersStore.find((c) => c.id === id);
    if (!customer) throw new Error('Customer not found.');

    const phoneNorm = normalizePhone(customer.phone);
    const nameNorm = customer.name.trim().toLowerCase();

    const hasOrders =
      customer.totalOrders > 0 ||
      DEMO_ORDERS.some(
        (o) =>
          (phoneNorm && normalizePhone(o.customerPhone) === phoneNorm) ||
          o.customerName.trim().toLowerCase() === nameNorm
      );
    const hasInvoices = DEMO_INVOICES.some(
      (inv) => inv.customerName.trim().toLowerCase() === nameNorm
    );

    if (hasOrders || hasInvoices) {
      throw new Error(
        'Cannot delete a customer with linked order or invoice history. Deactivate the customer instead.'
      );
    }

    customersStore = customersStore.filter((c) => c.id !== id);
  },
};

export const mockEmployeeService: IEmployeeService = {
  async getEmployees() {
    await delay();
    return [...employeesStore];
  },

  async getEmployeeById(id: string) {
    await delay(50);
    return employeesStore.find((e) => e.id === id);
  },

  async createEmployee(input: CreateEmployeeInput) {
    await delay(70);
    if (!input.name.trim()) throw new Error('Employee name is required.');
    if (!isValidIndianPhone(input.phone)) {
      throw new Error('Enter a valid 10-digit Indian mobile number.');
    }
    const phoneNorm = normalizePhone(input.phone);
    if (employeesStore.some((e) => normalizePhone(e.phone) === phoneNorm)) {
      throw new Error(`An employee with mobile number ${input.phone.trim()} already exists.`);
    }
    if (input.email?.trim() && !isValidEmail(input.email)) {
      throw new Error('Invalid email address format.');
    }
    if (input.monthlySalary < 0 || !Number.isFinite(input.monthlySalary)) {
      throw new Error('Salary cannot be negative.');
    }
    const joinMs = Date.parse(input.joinedDate);
    if (!input.joinedDate || Number.isNaN(joinMs)) {
      throw new Error('Joining date is invalid.');
    }

    const created: Employee = {
      id: `emp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: input.name.trim(),
      phone: input.phone.trim(),
      email: input.email?.trim() || undefined,
      role: input.role,
      department: input.department,
      shift: input.shift ?? 'Morning (7 AM - 3 PM)',
      salaryType: input.salaryType ?? 'monthly',
      monthlySalary: Number(input.monthlySalary.toFixed(2)),
      address: input.address?.trim() || undefined,
      emergencyContact: input.emergencyContact?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
      isActive: input.isActive ?? true,
      status: input.status ?? 'on-duty',
      joinedDate: input.joinedDate,
    };

    employeesStore = [created, ...employeesStore];
    return created;
  },

  async updateEmployee(id: string, patch: Partial<CreateEmployeeInput>) {
    await delay(70);
    const idx = employeesStore.findIndex((e) => e.id === id);
    if (idx === -1) throw new Error('Employee not found.');
    const current = employeesStore[idx];

    if (patch.name !== undefined && !patch.name.trim()) {
      throw new Error('Employee name cannot be empty.');
    }
    if (patch.phone !== undefined) {
      if (!isValidIndianPhone(patch.phone)) {
        throw new Error('Enter a valid 10-digit Indian mobile number.');
      }
      const phoneNorm = normalizePhone(patch.phone);
      if (
        employeesStore.some(
          (e) => e.id !== id && normalizePhone(e.phone) === phoneNorm
        )
      ) {
        throw new Error(`Mobile number ${patch.phone.trim()} is already assigned to another employee.`);
      }
    }
    if (patch.email !== undefined && patch.email.trim() && !isValidEmail(patch.email)) {
      throw new Error('Invalid email address format.');
    }
    if (
      patch.monthlySalary !== undefined &&
      (patch.monthlySalary < 0 || !Number.isFinite(patch.monthlySalary))
    ) {
      throw new Error('Salary cannot be negative.');
    }
    if (patch.joinedDate !== undefined && Number.isNaN(Date.parse(patch.joinedDate))) {
      throw new Error('Joining date is invalid.');
    }

    const updated: Employee = {
      ...current,
      name: patch.name !== undefined ? patch.name.trim() : current.name,
      phone: patch.phone !== undefined ? patch.phone.trim() : current.phone,
      email: patch.email !== undefined ? patch.email.trim() || undefined : current.email,
      role: patch.role ?? current.role,
      department: patch.department ?? current.department,
      shift: patch.shift ?? current.shift,
      salaryType: patch.salaryType ?? current.salaryType,
      monthlySalary:
        patch.monthlySalary !== undefined
          ? Number(patch.monthlySalary.toFixed(2))
          : current.monthlySalary,
      address: patch.address !== undefined ? patch.address.trim() || undefined : current.address,
      emergencyContact:
        patch.emergencyContact !== undefined
          ? patch.emergencyContact.trim() || undefined
          : current.emergencyContact,
      notes: patch.notes !== undefined ? patch.notes.trim() || undefined : current.notes,
      isActive: patch.isActive ?? current.isActive,
      status: patch.status ?? current.status,
      joinedDate: patch.joinedDate ?? current.joinedDate,
    };

    employeesStore = [
      ...employeesStore.slice(0, idx),
      updated,
      ...employeesStore.slice(idx + 1),
    ];
    return updated;
  },

  async setEmployeeActive(id: string, isActive: boolean) {
    return this.updateEmployee(id, {
      isActive,
      status: isActive ? 'on-duty' : 'off-duty',
    });
  },
};

export const mockPayrollService: IPayrollService = {
  async getPayrollRecords() {
    await delay(60);
    return [...payrollStore];
  },

  async createPayrollRecord(input: CreatePayrollInput) {
    await delay(80);
    const emp = employeesStore.find((e) => e.id === input.employeeId);
    if (!emp) throw new Error('Employee not found.');
    if (emp.isActive === false) {
      throw new Error(`Inactive employee "${emp.name}" cannot be selected for new payroll.`);
    }
    if (!/^\d{4}-\d{2}$/.test(input.salaryPeriod)) {
      throw new Error('Salary period must be in YYYY-MM format.');
    }

    const allowances = input.allowances ?? 0;
    const deductions = input.deductions ?? 0;
    const advanceAdjustment = input.advanceAdjustment ?? 0;
    if (allowances < 0 || deductions < 0 || advanceAdjustment < 0) {
      throw new Error('Allowances, deductions, and advance adjustments cannot be negative.');
    }

    const netPayable = calculatePayrollNetPayable(
      emp.monthlySalary,
      allowances,
      deductions,
      advanceAdjustment
    );
    if (netPayable < 0) {
      throw new Error('Net payable cannot be negative.');
    }

    payrollSeq += 1;
    const created: PayrollRecord = {
      id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      payrollNumber: `PAY-${input.salaryPeriod}-${String(payrollSeq).padStart(3, '0')}`,
      employeeId: emp.id,
      employeeSnapshot: {
        name: emp.name,
        role: emp.role,
        department: emp.department,
        salaryType: emp.salaryType ?? 'monthly',
        baseSalaryAtTime: emp.monthlySalary,
      },
      salaryPeriod: input.salaryPeriod,
      baseSalary: emp.monthlySalary,
      allowances,
      deductions,
      advanceAdjustment,
      netPayable,
      paidAmount: 0,
      remainingAmount: netPayable,
      status: input.asDraft ? 'draft' : 'pending',
      payments: [],
      notes: input.notes?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    payrollStore = [created, ...payrollStore];
    return created;
  },

  async recordPayrollPayment(input: RecordPayrollPaymentInput) {
    await delay(80);
    const idx = payrollStore.findIndex((p) => p.id === input.payrollId);
    if (idx === -1) throw new Error('Payroll record not found.');
    const current = payrollStore[idx];

    if (input.idempotencyKey) {
      const dup = current.payments.some(
        (p) => p.idempotencyKey === input.idempotencyKey
      );
      if (dup) return current;
    }

    if (current.status === 'cancelled') {
      throw new Error('Cannot pay a cancelled payroll record.');
    }
    if (current.status === 'paid' || current.remainingAmount <= 0) {
      throw new Error('Payroll record is already fully paid.');
    }
    if (input.amount <= 0 || !Number.isFinite(input.amount)) {
      throw new Error('Payment amount must be greater than zero.');
    }
    const pendingUpiSum = current.payments
      .filter(
        (p) =>
          p.method === 'UPI (Demo)' && p.upiVerificationStatus === 'pending-manual-check'
      )
      .reduce((s, p) => s + p.amount, 0);
    const availableToSubmit = Number((current.remainingAmount - pendingUpiSum).toFixed(2));

    if (input.amount > availableToSubmit) {
      throw new Error(
        `Payment amount exceeds remaining payable (${availableToSubmit}).`
      );
    }

    const nowIso = new Date().toISOString();
    const isUpi = input.method === 'UPI (Demo)';

    // IMPORTANT: Payroll UPI payments ALWAYS start as pending manual verification
    // and MUST NOT increase paidAmount until verified via verifyPayrollUpiPayment.
    const paymentEntry: PayrollPaymentEntry = {
      id: `pp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      amount: Number(input.amount.toFixed(2)),
      method: input.method,
      reference: input.reference?.trim() || undefined,
      upiVerified: isUpi ? false : undefined,
      upiVerificationStatus: isUpi ? 'pending-manual-check' : 'not-applicable',
      paidAt: nowIso,
      recordedBy: input.recordedBy ?? 'Manager',
      idempotencyKey: input.idempotencyKey,
    };

    const newPaid = isUpi
      ? current.paidAmount
      : Number((current.paidAmount + paymentEntry.amount).toFixed(2));
    const newRemaining = Number(Math.max(0, current.netPayable - newPaid).toFixed(2));
    const newStatus =
      newRemaining === 0
        ? 'paid'
        : newPaid > 0
          ? 'partially-paid'
          : current.status;

    const updated: PayrollRecord = {
      ...current,
      paidAmount: newPaid,
      remainingAmount: newRemaining,
      paymentDate: isUpi ? current.paymentDate : nowIso,
      paymentMethod: isUpi ? current.paymentMethod : input.method,
      status: newStatus,
      payments: [...current.payments, paymentEntry],
    };

    payrollStore = [
      ...payrollStore.slice(0, idx),
      updated,
      ...payrollStore.slice(idx + 1),
    ];
    return updated;
  },

  async verifyPayrollUpiPayment(
    payrollId: string,
    paymentId: string,
    input: VerifyPayrollUpiInput
  ) {
    await delay(80);
    const idx = payrollStore.findIndex((p) => p.id === payrollId);
    if (idx === -1) throw new Error('Payroll record not found.');
    const current = payrollStore[idx];

    const pIdx = current.payments.findIndex((p) => p.id === paymentId);
    if (pIdx === -1) throw new Error('Payroll payment entry not found.');
    const entry = current.payments[pIdx];

    if (entry.method !== 'UPI (Demo)') {
      throw new Error('Only UPI payroll payments require manual UPI verification.');
    }
    if (
      entry.upiVerificationStatus === 'verified' ||
      entry.upiVerificationStatus === 'rejected'
    ) {
      throw new Error('This payroll UPI payment has already been verified or rejected.');
    }

    const nowIso = new Date().toISOString();

    if (input.decision === 'rejected') {
      const updatedEntry: PayrollPaymentEntry = {
        ...entry,
        upiVerified: false,
        upiVerificationStatus: 'rejected',
        verifiedAt: nowIso,
        verificationNote: input.note?.trim() || 'Rejected during manual bank check',
      };
      const updated: PayrollRecord = {
        ...current,
        payments: [
          ...current.payments.slice(0, pIdx),
          updatedEntry,
          ...current.payments.slice(pIdx + 1),
        ],
      };
      payrollStore = [
        ...payrollStore.slice(0, idx),
        updated,
        ...payrollStore.slice(idx + 1),
      ];
      return updated;
    }

    const bankRef = input.actualBankRef.trim();
    if (!bankRef) {
      throw new Error('Actual bank transaction reference is required to verify UPI payment.');
    }
    if (Number(input.verifiedAmount.toFixed(2)) !== Number(entry.amount.toFixed(2))) {
      throw new Error(
        `Verified amount (${input.verifiedAmount}) must exactly match submitted payment amount (${entry.amount}).`
      );
    }

    const dupRef = payrollStore.some((rec) =>
      rec.payments.some(
        (p) =>
          p.id !== entry.id &&
          p.upiVerificationStatus === 'verified' &&
          p.actualBankRef?.trim().toLowerCase() === bankRef.toLowerCase()
      )
    );
    if (dupRef) {
      throw new Error(`Duplicate bank reference "${bankRef}" has already been verified.`);
    }

    if (entry.amount > current.remainingAmount) {
      throw new Error('Verified payment exceeds remaining payroll payable.');
    }

    const updatedEntry: PayrollPaymentEntry = {
      ...entry,
      upiVerified: true,
      upiVerificationStatus: 'verified',
      actualBankRef: bankRef,
      verifiedAt: nowIso,
      verificationNote: input.note?.trim() || undefined,
    };

    const newPaid = Number((current.paidAmount + entry.amount).toFixed(2));
    const newRemaining = Number(Math.max(0, current.netPayable - newPaid).toFixed(2));
    const newStatus = newRemaining === 0 ? 'paid' : 'partially-paid';

    const updated: PayrollRecord = {
      ...current,
      paidAmount: newPaid,
      remainingAmount: newRemaining,
      paymentDate: nowIso,
      paymentMethod: 'UPI (Demo)',
      status: newStatus,
      payments: [
        ...current.payments.slice(0, pIdx),
        updatedEntry,
        ...current.payments.slice(pIdx + 1),
      ],
    };

    payrollStore = [
      ...payrollStore.slice(0, idx),
      updated,
      ...payrollStore.slice(idx + 1),
    ];
    return updated;
  },

  async cancelPayrollRecord(id: string) {
    await delay(60);
    const idx = payrollStore.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Payroll record not found.');
    const current = payrollStore[idx];
    if (current.paidAmount > 0) {
      throw new Error('Cannot cancel a payroll record that already has payments recorded.');
    }
    const updated: PayrollRecord = { ...current, status: 'cancelled' };
    payrollStore = [
      ...payrollStore.slice(0, idx),
      updated,
      ...payrollStore.slice(idx + 1),
    ];
    return updated;
  },
};

const VALID_EXPENSE_TRANSITIONS: Record<ExpenseStatus, ExpenseStatus[]> = {
  draft: ['pending', 'approved', 'cancelled'],
  pending: ['approved', 'rejected', 'cancelled'],
  approved: ['paid', 'rejected', 'cancelled'],
  paid: [],
  rejected: [],
  cancelled: [],
};

const expensePaymentIdempotencyKeys = new Set<string>();

export const mockExpenseService: IExpenseService = {
  async getExpenses() {
    await delay();
    return [...expensesStore];
  },

  async getExpenseCategories() {
    await delay(40);
    const existing = expensesStore.map((e) => e.category);
    return Array.from(new Set([...STANDARD_EXPENSE_CATEGORIES, ...existing]));
  },

  async createExpense(input: CreateExpenseInput) {
    await delay(70);
    if (!input.title.trim()) throw new Error('Expense description is required.');
    if (!input.category.trim()) throw new Error('Expense category is required.');
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new Error('Expense amount must be greater than zero.');
    }
    if (!input.date || Number.isNaN(Date.parse(input.date))) {
      throw new Error('Expense date is invalid.');
    }
    const refNorm = input.referenceNumber?.trim();
    if (
      refNorm &&
      expensesStore.some(
        (e) =>
          e.status !== 'rejected' &&
          e.status !== 'cancelled' &&
          e.referenceNumber?.trim().toLowerCase() === refNorm.toLowerCase()
      )
    ) {
      throw new Error(`Duplicate expense reference number "${refNorm}".`);
    }

    const initialStatus: ExpenseStatus = input.status ?? 'pending';
    const nowIso = new Date().toISOString();
    const created: Expense = {
      id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title: input.title.trim(),
      category: input.category.trim(),
      vendor: input.vendor?.trim() || undefined,
      amount: Number(input.amount.toFixed(2)),
      date: input.date,
      paymentMode: input.paymentMode,
      referenceNumber: refNorm || undefined,
      attachmentUrl: input.attachmentUrl?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
      recordedBy: input.recordedBy,
      status: initialStatus,
      statusHistory: [
        {
          status: initialStatus,
          timestamp: nowIso,
          actor: input.recordedBy,
          note: 'Expense recorded',
        },
      ],
    };

    expensesStore = [created, ...expensesStore];
    return created;
  },

  async updateExpense(id, patch) {
    await delay(70);
    const idx = expensesStore.findIndex((e) => e.id === id);
    if (idx === -1) throw new Error('Expense not found.');
    const current = expensesStore[idx];

    if (current.status === 'paid') {
      if (patch.amount !== undefined && patch.amount !== current.amount) {
        throw new Error('Cannot directly edit the financial amount of a paid expense.');
      }
      if (patch.paymentMode !== undefined && patch.paymentMode !== current.paymentMode) {
        throw new Error('Cannot change payment method of an already paid expense.');
      }
      if (patch.date !== undefined && patch.date !== current.date) {
        throw new Error('Cannot change the date of an already paid expense.');
      }
      if (
        patch.referenceNumber !== undefined &&
        patch.referenceNumber.trim() !== (current.referenceNumber ?? '')
      ) {
        throw new Error('Cannot change reference number of an already paid expense.');
      }
    }

    if (patch.amount !== undefined && (!Number.isFinite(patch.amount) || patch.amount <= 0)) {
      throw new Error('Expense amount must be greater than zero.');
    }
    if (patch.date !== undefined && Number.isNaN(Date.parse(patch.date))) {
      throw new Error('Expense date is invalid.');
    }
    if (patch.referenceNumber !== undefined && patch.referenceNumber.trim()) {
      const refNorm = patch.referenceNumber.trim().toLowerCase();
      if (
        expensesStore.some(
          (e) =>
            e.id !== id &&
            e.status !== 'rejected' &&
            e.status !== 'cancelled' &&
            e.referenceNumber?.trim().toLowerCase() === refNorm
        )
      ) {
        throw new Error(`Duplicate expense reference number "${patch.referenceNumber.trim()}".`);
      }
    }

    const updated: Expense = {
      ...current,
      title: patch.title !== undefined ? patch.title.trim() : current.title,
      category: patch.category !== undefined ? patch.category.trim() : current.category,
      vendor: patch.vendor !== undefined ? patch.vendor.trim() || undefined : current.vendor,
      amount: patch.amount !== undefined ? Number(patch.amount.toFixed(2)) : current.amount,
      date: patch.date ?? current.date,
      paymentMode: patch.paymentMode ?? current.paymentMode,
      referenceNumber:
        patch.referenceNumber !== undefined
          ? patch.referenceNumber.trim() || undefined
          : current.referenceNumber,
      attachmentUrl:
        patch.attachmentUrl !== undefined
          ? patch.attachmentUrl.trim() || undefined
          : current.attachmentUrl,
      notes: patch.notes !== undefined ? patch.notes.trim() || undefined : current.notes,
    };

    expensesStore = [
      ...expensesStore.slice(0, idx),
      updated,
      ...expensesStore.slice(idx + 1),
    ];
    return updated;
  },

  async transitionExpenseStatus(id, nextStatus, options = {}) {
    await delay(70);
    if (options.idempotencyKey && expensePaymentIdempotencyKeys.has(options.idempotencyKey)) {
      const existing = expensesStore.find((e) => e.id === id);
      if (existing) return existing;
    }

    const idx = expensesStore.findIndex((e) => e.id === id);
    if (idx === -1) throw new Error('Expense not found.');
    const current = expensesStore[idx];
    const currStatus: ExpenseStatus = current.status ?? 'paid';

    if (currStatus === 'paid' && nextStatus === 'paid') {
      throw new Error('Expense payment has already been processed.');
    }

    const allowed = VALID_EXPENSE_TRANSITIONS[currStatus];
    if (!allowed.includes(nextStatus)) {
      throw new Error(`Cannot transition expense from "${currStatus}" to "${nextStatus}".`);
    }

    const paymentMode = options.paymentMode ?? current.paymentMode;
    const referenceNumber = options.referenceNumber?.trim() || current.referenceNumber;

    if (nextStatus === 'paid') {
      if (!paymentMode.trim()) {
        throw new Error('Payment method is required to mark an expense as Paid.');
      }
      if (
        referenceNumber &&
        expensesStore.some(
          (e) =>
            e.id !== id &&
            e.status !== 'rejected' &&
            e.status !== 'cancelled' &&
            e.referenceNumber?.trim().toLowerCase() === referenceNumber.toLowerCase()
        )
      ) {
        throw new Error(`Duplicate payment reference "${referenceNumber}".`);
      }
    }

    const nowIso = new Date().toISOString();
    if (options.idempotencyKey) {
      expensePaymentIdempotencyKeys.add(options.idempotencyKey);
    }

    const updated: Expense = {
      ...current,
      status: nextStatus,
      paymentMode,
      referenceNumber,
      paidAt: nextStatus === 'paid' ? nowIso : current.paidAt,
      statusHistory: [
        ...(current.statusHistory ?? []),
        {
          status: nextStatus,
          timestamp: nowIso,
          actor: options.actor ?? 'Manager',
          note: options.note,
        },
      ],
    };

    expensesStore = [
      ...expensesStore.slice(0, idx),
      updated,
      ...expensesStore.slice(idx + 1),
    ];
    return updated;
  },
};

export const mockStaffAndExpenseService: IStaffAndExpenseService = {
  async getEmployees() {
    return mockEmployeeService.getEmployees();
  },
  async getExpenses() {
    return mockExpenseService.getExpenses();
  },
  async addExpense(expense) {
    return mockExpenseService.createExpense({
      title: expense.title,
      category: expense.category,
      vendor: expense.vendor,
      amount: expense.amount,
      date: expense.date || getLocalDateKey(),
      paymentMode: expense.paymentMode,
      referenceNumber: expense.referenceNumber,
      attachmentUrl: expense.attachmentUrl,
      notes: expense.notes,
      recordedBy: expense.recordedBy,
      status: 'pending',
    });
  },
};
