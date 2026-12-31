# Mayur Hotel & Kitchen

Admin & Staff Management Frontend Application (Phases F1–F11).

> **Important Scope Notice:** This is an **admin/manager-only frontend application** using mock services and in-memory state. Customer ordering is planned as a separate mobile application. No Firebase backend, live payment gateway, real authentication, or durable offline synchronization is connected in this phase.

## 1. Project Overview
Mayur Hotel & Kitchen is a React + TypeScript hospitality administration web application designed for restaurant, kitchen, billing, inventory, staff, and management operations. All business logic is structured behind clean TypeScript service interfaces and pure calculation utilities so mock services can be replaced by a real backend in future phases.

## 2. Main Objectives
- Provide a unified admin console for daily hotel & restaurant operations in Indian Rupees (INR).
- Enforce financial and operational safeguards (manual UPI verification, Kitchen Release Gate, immutable invoice snapshots, stock ledger reconciliation, and payroll/expense separation).
- Maintain strict TypeScript safety, modular feature architecture, and automated Vitest test coverage.

## 3. Current Frontend Features (F1–F11)
- **Dashboard (`/manager/dashboard`):** F2.1 local-calendar date filters, KPI cards (Gross Order Value, Completed Sales, Collected Payments, Outstanding Balance, Expenses, Net Collection, Pending UPI), and Recharts visualizations.
- **POS (`/manager/pos`):** Dine-in, Takeaway, and Parcel order creation, variants/add-ons, GST & rounding, Cash/Card/UPI/Split payments, Hold/Resume orders, and printable receipts.
- **Online Orders (`/manager/online-orders`):** Pickup-only online order management, phone confirmation tracking, static UPI QR instructions, UTR submission, manual bank verification, and Kitchen Release Gate.
- **Kitchen Display System (`/manager/kitchen`):** Linked KOTs, item-level preparation tracking, `Confirmed → Preparing → Ready → Served / Collected` workflow, delay thresholds, and KOT reprinting.
- **Food & Category Management (`/manager/food`):** Categories, food items, variants, add-ons, dietary types, availability, and active/inactive controls.
- **Billing & Payments (`/manager/billing`, `/manager/payments`):** Immutable tax invoices, sequential collision-safe invoice numbering, additional/split payments, manual UPI verification, and separate refund tracking.
- **Inventory & Purchases (`/manager/inventory`, `/manager/purchases`):** Store & Kitchen stock locations, unit conversions, Suppliers, Purchase Orders, GRNs (accepted vs. rejected), balanced Kitchen Inward/Outward transfers, Stock Adjustments, and Purchase Returns.
- **Customers, Employees, Payroll & Expenses (`/manager/customers`, `/manager/employees`, `/manager/expenses`):** Customer financial history, staff roster, two-step Payroll UPI verification, and approval-gated operating expenses.
- **Reports & Settings (`/manager/reports`, `/manager/settings`):** Sales, Purchase/Inventory, Expense/Payroll, and non-statutory GST management summaries, RFC 4180 CSV exports, hotel/invoice/UPI/kitchen settings, configuration-only role permission matrix, and Reset Settings to Defaults.

## 4. Technology Stack
- **Framework:** React 19, TypeScript (strict mode), Vite 6
- **Styling & UI:** Tailwind CSS v4, Radix UI (`Dialog`, `DropdownMenu`, `Select`, `Slot`, `Tabs`), Lucide React
- **State & Routing:** Zustand 5, React Router DOM 7 (with route-level `React.lazy` code splitting)
- **Charts & Testing:** Recharts 2, Vitest 5

## 5. Project Folder Structure
```text
src/
├── app/            # Router configuration (lazy-loaded manager routes) & App root
├── components/     # Shared UI primitives, navigation, data tables, status badges
├── data/           # Demo dataset (DEMO_ORDERS, DEMO_FOOD, DEMO_INVENTORY, etc.)
├── features/       # Feature-scoped utilities, components, and Vitest suites
├── hooks/          # Shared React hooks (useAsyncData, etc.)
├── layouts/        # ManagerLayout (responsive sidebar, header, notifications)
├── pages/manager/  # Route pages for all 14 admin modules
├── services/       # Service interfaces & mock implementations
├── stores/         # Zustand stores (useHotelSettingsStore, useUIStore)
├── types/          # Strict TypeScript domain models
└── utils/          # Formatting and className helpers
```

## 6. Installation Instructions
```bash
npm install
```

## 7. Development Commands
```bash
npm run dev        # Start Vite dev server
npm run typecheck  # Run TypeScript compiler check (tsc --noEmit)
npm run lint       # Run ESLint
```

## 8. Testing Instructions
```bash
npm test           # Run all Vitest unit and integration suites (15 files, 128 tests)
```

## 9. Production Build Instructions
```bash
npm run build      # Typecheck (tsc -b) and build production bundle to dist/
npm run preview    # Preview production bundle locally
```

## 10. Current Frontend Architecture
- **UI Layer:** Pages and feature components consume service interfaces (`src/services/index.ts`) and Zustand UI/settings stores.
- **Calculation Layer:** Financial, billing, inventory reconciliation, payroll, and report aggregations live in pure TypeScript utilities under `src/features/*/utils.ts` and `calculations.ts`.
- **Mock Service Layer:** Stateful in-memory mock services (`src/services/mock/*`) enforce business invariants (idempotency keys, status transitions, location stock guards, and duplicate reference checks).

## 11. Important Business Workflows
- **Static UPI & Manual Verification:** Displaying a static UPI QR or recording a customer/staff UTR never marks a payment as collected. A separate manager verification against the actual bank statement (exact amount + unique bank reference) is required.
- **Kitchen Release Gate:** Online pickup orders require customer confirmation, manager approval, and full verified payment before release to Kitchen or KOT generation.
- **Invoice Snapshot Integrity:** Changing hotel GST or invoice prefix settings applies only to future invoices; historical invoices remain immutable.

## 12. Current Limitations
- **No Backend / No Firebase:** All records live in in-memory mock stores and reset on full page reload.
- **No Real Authentication:** Roles & Permissions in Settings is a frontend configuration matrix only; server-side auth/authorization will be added with the backend.
- **No Durable Offline Sync:** Offline-first IndexedDB/Dexie persistence and sync queues are not yet implemented.
- **Inventory Valuation:** Uses each item's configured `unitCost` snapshot rather than FIFO or moving weighted-average costing.
- **GST Reports:** Informational management summaries from invoice snapshots, not statutory GST filing certificates.
