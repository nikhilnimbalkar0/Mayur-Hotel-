import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, createBrowserRouter } from 'react-router-dom';
import { ManagerLayout } from '@/layouts/ManagerLayout';

const BillingPage = lazy(() =>
  import('@/pages/manager/BillingPage').then((m) => ({ default: m.BillingPage }))
);
const CustomersPage = lazy(() =>
  import('@/pages/manager/CustomersPage').then((m) => ({ default: m.CustomersPage }))
);
const DashboardPage = lazy(() =>
  import('@/pages/manager/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const EmployeesPage = lazy(() =>
  import('@/pages/manager/EmployeesPage').then((m) => ({ default: m.EmployeesPage }))
);
const ExpensesPage = lazy(() =>
  import('@/pages/manager/ExpensesPage').then((m) => ({ default: m.ExpensesPage }))
);
const FoodManagementPage = lazy(() =>
  import('@/pages/manager/FoodManagementPage').then((m) => ({ default: m.FoodManagementPage }))
);
const InventoryPage = lazy(() =>
  import('@/pages/manager/InventoryPage').then((m) => ({ default: m.InventoryPage }))
);
const KitchenPage = lazy(() =>
  import('@/pages/manager/KitchenPage').then((m) => ({ default: m.KitchenPage }))
);
const OnlineOrdersPage = lazy(() =>
  import('@/pages/manager/OnlineOrdersPage').then((m) => ({ default: m.OnlineOrdersPage }))
);
const PaymentsPage = lazy(() =>
  import('@/pages/manager/PaymentsPage').then((m) => ({ default: m.PaymentsPage }))
);
const PosPage = lazy(() =>
  import('@/pages/manager/PosPage').then((m) => ({ default: m.PosPage }))
);
const PurchasesPage = lazy(() =>
  import('@/pages/manager/PurchasesPage').then((m) => ({ default: m.PurchasesPage }))
);
const ReportsPage = lazy(() =>
  import('@/pages/manager/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const SettingsPage = lazy(() =>
  import('@/pages/manager/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function withSuspense(node: ReactNode) {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-xs text-[#78716C]">Loading management module...</div>
      }
    >
      {node}
    </Suspense>
  );
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Navigate to="/manager/dashboard" replace />,
  },
  {
    path: '/manager',
    element: <ManagerLayout />,
    children: [
      { index: true, element: <Navigate to="/manager/dashboard" replace /> },
      { path: 'dashboard', element: withSuspense(<DashboardPage />) },
      { path: 'pos', element: withSuspense(<PosPage />) },
      { path: 'online-orders', element: withSuspense(<OnlineOrdersPage />) },
      { path: 'kitchen', element: withSuspense(<KitchenPage />) },
      { path: 'food', element: withSuspense(<FoodManagementPage />) },
      { path: 'billing', element: withSuspense(<BillingPage />) },
      { path: 'payments', element: withSuspense(<PaymentsPage />) },
      { path: 'inventory', element: withSuspense(<InventoryPage />) },
      { path: 'purchases', element: withSuspense(<PurchasesPage />) },
      { path: 'customers', element: withSuspense(<CustomersPage />) },
      { path: 'employees', element: withSuspense(<EmployeesPage />) },
      { path: 'expenses', element: withSuspense(<ExpensesPage />) },
      { path: 'reports', element: withSuspense(<ReportsPage />) },
      { path: 'settings', element: withSuspense(<SettingsPage />) },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/manager/dashboard" replace />,
  },
]);
