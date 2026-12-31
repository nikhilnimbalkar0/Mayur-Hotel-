import { isValidEmail, isValidGstin } from '@/features/customers/utils';
import {
  DEFAULT_HOTEL_SETTINGS,
  type HotelSettingsState,
  useHotelSettingsStore,
} from '@/stores/useHotelSettingsStore';

export type PermissionModule =
  | 'Dashboard'
  | 'POS'
  | 'Online Orders'
  | 'Kitchen'
  | 'Food'
  | 'Billing'
  | 'Payments'
  | 'Inventory'
  | 'Purchases'
  | 'Customers'
  | 'Employees'
  | 'Expenses'
  | 'Reports'
  | 'Settings';

export const PERMISSION_MODULES: PermissionModule[] = [
  'Dashboard',
  'POS',
  'Online Orders',
  'Kitchen',
  'Food',
  'Billing',
  'Payments',
  'Inventory',
  'Purchases',
  'Customers',
  'Employees',
  'Expenses',
  'Reports',
  'Settings',
];

export type RoleName = 'Owner' | 'Manager' | 'Cashier' | 'Kitchen Staff' | 'Accountant';

export interface RolePermissionConfig {
  role: RoleName;
  description: string;
  permissions: Record<PermissionModule, { view: boolean; manage: boolean }>;
  isConfigurationOnly: true;
}

export function isValidUpiVpa(vpa: string): boolean {
  return /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/.test(vpa.trim());
}

export function isValidContactPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 13;
}

export function validateHotelSettings(
  patch: Partial<Omit<HotelSettingsState, 'updateSettings' | 'resetDefaults'>>
): void {
  if (patch.hotelName !== undefined && !patch.hotelName.trim()) {
    throw new Error('Hotel name is required.');
  }
  if (patch.phone !== undefined && !isValidContactPhone(patch.phone)) {
    throw new Error('Enter a valid contact phone number (10–13 digits).');
  }
  if (patch.email !== undefined && patch.email.trim() && !isValidEmail(patch.email)) {
    throw new Error('Invalid email address format.');
  }
  if (patch.gstin !== undefined && patch.gstin.trim()) {
    const cleanGstin = patch.gstin.replace(/\s*\(Demo\)\s*/i, '').trim();
    if (!isValidGstin(cleanGstin)) {
      throw new Error('Invalid GSTIN format (expected 15-character GSTIN).');
    }
  }
  if (patch.invoicePrefix !== undefined && !patch.invoicePrefix.trim()) {
    throw new Error('Invoice prefix is required.');
  }
  if (patch.nextInvoiceNumber !== undefined) {
    if (!Number.isInteger(patch.nextInvoiceNumber) || patch.nextInvoiceNumber < 1) {
      throw new Error('Next invoice number must be a positive integer.');
    }
  }
  if (patch.staticUpiVpa !== undefined && patch.staticUpiVpa.trim()) {
    if (!isValidUpiVpa(patch.staticUpiVpa)) {
      throw new Error('Invalid UPI ID format (expected format like name@bank).');
    }
  }
  if (
    patch.kitchenWarningMinutes !== undefined &&
    patch.kitchenDelayedMinutes !== undefined &&
    patch.kitchenDelayedMinutes <= patch.kitchenWarningMinutes
  ) {
    throw new Error('Delayed threshold must be greater than warning threshold.');
  }
}

export const mockSettingsService = {
  getSettings() {
    return useHotelSettingsStore.getState();
  },

  updateSettings(
    patch: Partial<Omit<HotelSettingsState, 'updateSettings' | 'resetDefaults'>>
  ) {
    validateHotelSettings(patch);
    useHotelSettingsStore.getState().updateSettings(patch);
    return useHotelSettingsStore.getState();
  },

  resetDemoSettings(confirmed: boolean) {
    if (!confirmed) {
      throw new Error('Explicit confirmation is required to reset demo settings.');
    }
    useHotelSettingsStore.getState().updateSettings(DEFAULT_HOTEL_SETTINGS);
    return useHotelSettingsStore.getState();
  },
};

function makePerms(
  viewList: PermissionModule[],
  manageList: PermissionModule[]
): Record<PermissionModule, { view: boolean; manage: boolean }> {
  const out = {} as Record<PermissionModule, { view: boolean; manage: boolean }>;
  for (const mod of PERMISSION_MODULES) {
    out[mod] = {
      view: viewList.includes(mod),
      manage: manageList.includes(mod),
    };
  }
  return out;
}

let rolesStore: RolePermissionConfig[] = [
  {
    role: 'Owner',
    description: 'Full configuration visibility across all modules (Demo Config Only).',
    permissions: makePerms(PERMISSION_MODULES, PERMISSION_MODULES),
    isConfigurationOnly: true,
  },
  {
    role: 'Manager',
    description: 'Day-to-day hotel operations, approvals, and manual UPI verification.',
    permissions: makePerms(
      PERMISSION_MODULES,
      PERMISSION_MODULES.filter((m) => m !== 'Settings')
    ),
    isConfigurationOnly: true,
  },
  {
    role: 'Cashier',
    description: 'POS billing, cash/card collection, and invoice printing.',
    permissions: makePerms(['POS', 'Billing', 'Payments', 'Customers'], ['POS', 'Billing']),
    isConfigurationOnly: true,
  },
  {
    role: 'Kitchen Staff',
    description: 'Kitchen Display System (KDS) and KOT preparation updates.',
    permissions: makePerms(['Kitchen', 'Food', 'Inventory'], ['Kitchen']),
    isConfigurationOnly: true,
  },
  {
    role: 'Accountant',
    description: 'Billing, payments, expenses, payroll, and management reports.',
    permissions: makePerms(
      ['Dashboard', 'Billing', 'Payments', 'Expenses', 'Employees', 'Reports'],
      ['Expenses', 'Reports']
    ),
    isConfigurationOnly: true,
  },
];

export const mockPermissionSettingsService = {
  async getRoles(): Promise<RolePermissionConfig[]> {
    return rolesStore.map((r) => ({
      ...r,
      permissions: { ...r.permissions },
    }));
  },

  async updateRolePermission(
    role: RoleName,
    module: PermissionModule,
    patch: { view?: boolean; manage?: boolean }
  ): Promise<RolePermissionConfig> {
    const idx = rolesStore.findIndex((r) => r.role === role);
    if (idx === -1) throw new Error('Role not found.');
    const curr = rolesStore[idx];
    const prevMod = curr.permissions[module];
    const nextManage = patch.manage ?? prevMod.manage;
    const nextView = nextManage ? true : (patch.view ?? prevMod.view);

    const updated: RolePermissionConfig = {
      ...curr,
      permissions: {
        ...curr.permissions,
        [module]: { view: nextView, manage: nextManage },
      },
    };
    rolesStore = [...rolesStore.slice(0, idx), updated, ...rolesStore.slice(idx + 1)];
    return updated;
  },
};
