import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  ChefHat,
  CreditCard,
  FileSpreadsheet,
  Globe,
  LayoutDashboard,
  Package,
  Receipt,
  Settings,
  ShoppingBag,
  Store,
  UserCog,
  Users,
  UtensilsCrossed,
} from 'lucide-react';

export interface ManagerNavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  group: 'Operations' | 'Catalog & Stock' | 'Finance & People';
}

export const MANAGER_NAV_ITEMS: ManagerNavItem[] = [
  { label: 'Dashboard', path: '/manager/dashboard', icon: LayoutDashboard, group: 'Operations' },
  { label: 'POS', path: '/manager/pos', icon: Store, group: 'Operations' },
  { label: 'Online Orders', path: '/manager/online-orders', icon: Globe, group: 'Operations' },
  { label: 'Kitchen', path: '/manager/kitchen', icon: ChefHat, group: 'Operations' },
  { label: 'Food Management', path: '/manager/food', icon: UtensilsCrossed, group: 'Catalog & Stock' },
  { label: 'Inventory', path: '/manager/inventory', icon: Package, group: 'Catalog & Stock' },
  { label: 'Purchases', path: '/manager/purchases', icon: ShoppingBag, group: 'Catalog & Stock' },
  { label: 'Billing', path: '/manager/billing', icon: Receipt, group: 'Finance & People' },
  { label: 'Payments', path: '/manager/payments', icon: CreditCard, group: 'Finance & People' },
  { label: 'Customers', path: '/manager/customers', icon: Users, group: 'Finance & People' },
  { label: 'Employees', path: '/manager/employees', icon: UserCog, group: 'Finance & People' },
  { label: 'Expenses', path: '/manager/expenses', icon: FileSpreadsheet, group: 'Finance & People' },
  { label: 'Reports', path: '/manager/reports', icon: BarChart3, group: 'Finance & People' },
  { label: 'Settings', path: '/manager/settings', icon: Settings, group: 'Finance & People' },
];
