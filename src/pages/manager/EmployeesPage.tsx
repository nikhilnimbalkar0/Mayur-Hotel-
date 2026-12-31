import { useCallback, useMemo, useState } from 'react';
import {
  Users,
  UserCheck,
  UserX,
  ChefHat,
  Utensils,
  Briefcase,
  IndianRupee,
  Plus,
  Eye,
  Edit2,
  Power,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable, type ColumnDef } from '@/components/data-display/DataTable';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getLocalDateKey } from '@/features/dashboard/calculations';
import { EmployeeDetailDrawer } from '@/features/employees/components/EmployeeDetailDrawer';
import { EmployeeFormDialog } from '@/features/employees/components/EmployeeFormDialog';
import { PayrollTab } from '@/features/employees/components/PayrollTab';
import { calculateEmployeeSummary } from '@/features/employees/utils';
import { useAsyncData } from '@/hooks/useAsyncData';
import { employeeService, payrollService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import type { Employee } from '@/types';
import { formatDate, formatINR } from '@/utils/format';

export function EmployeesPage() {
  const addToast = useUIStore((s) => s.addToast);
  const fetchAll = useCallback(async () => {
    const [employees, payrollRecords] = await Promise.all([
      employeeService.getEmployees(),
      payrollService.getPayrollRecords(),
    ]);
    return { employees, payrollRecords };
  }, []);

  const { data, loading, reload } = useAsyncData(fetchAll, {
    employees: [],
    payrollRecords: [],
  });

  const [tab, setTab] = useState<'roster' | 'payroll'>('roster');
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);

  const currentPeriod = getLocalDateKey().slice(0, 7);
  const summary = useMemo(
    () => calculateEmployeeSummary(data.employees, data.payrollRecords, currentPeriod),
    [data, currentPeriod]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.employees.filter((e) => {
      if (q) {
        const match =
          e.name.toLowerCase().includes(q) ||
          e.role.toLowerCase().includes(q) ||
          e.department.toLowerCase().includes(q) ||
          e.phone.includes(q) ||
          e.id.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (deptFilter !== 'all' && e.department !== deptFilter) return false;
      const active = e.isActive !== false;
      if (statusFilter === 'active' && !active) return false;
      if (statusFilter === 'inactive' && active) return false;
      return true;
    });
  }, [data.employees, search, deptFilter, statusFilter]);

  const handleToggleActive = async (emp: Employee) => {
    const next = emp.isActive === false;
    await employeeService.setEmployeeActive(emp.id, next);
    addToast({
      title: `${emp.name} ${next ? 'activated' : 'deactivated'}`,
      variant: 'success',
    });
    reload();
  };

  const columns: ColumnDef<Employee>[] = [
    {
      key: 'id',
      header: 'ID',
      cell: (r) => <span className="font-mono text-[11px] text-[#78716C]">{r.id}</span>,
    },
    {
      key: 'name',
      header: 'Employee Name',
      cell: (r) => (
        <div>
          <p className="font-medium text-[#1C1917]">{r.name}</p>
          <p className="text-[11px] text-[#78716C]">{r.phone}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role & Dept',
      cell: (r) => (
        <div>
          <p className="text-xs font-medium text-[#1C1917]">{r.role}</p>
          <p className="text-[11px] text-[#78716C]">{r.department}</p>
        </div>
      ),
    },
    {
      key: 'joined',
      header: 'Joined',
      cell: (r) => <span className="text-xs text-[#78716C]">{formatDate(r.joinedDate)}</span>,
    },
    {
      key: 'salaryType',
      header: 'Salary Type',
      cell: (r) => (
        <span className="text-xs capitalize text-[#57534E]">{r.salaryType ?? 'monthly'}</span>
      ),
    },
    {
      key: 'salary',
      header: 'Salary',
      cell: (r) => (
        <span className="font-semibold tabular-nums">{formatINR(r.monthlySalary)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (r) => (
        <div className="flex items-center gap-1.5">
          <Badge variant={r.isActive !== false ? 'success' : 'default'}>
            {r.isActive !== false ? 'Active' : 'Inactive'}
          </Badge>
          <StatusBadge status={r.status} />
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (r) => (
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setSelectedEmployee(r)}
            title="View details"
          >
            <Eye className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setEditingEmployee(r);
              setFormOpen(true);
            }}
            title="Edit employee"
          >
            <Edit2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleToggleActive(r)}
            title={r.isActive !== false ? 'Deactivate' : 'Activate'}
          >
            <Power className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  const kpis = [
    { label: 'Total Staff', value: summary.totalEmployees, icon: Users },
    { label: 'Active Staff', value: summary.activeEmployees, icon: UserCheck },
    { label: 'Inactive Staff', value: summary.inactiveEmployees, icon: UserX },
    { label: 'Kitchen Staff', value: summary.kitchenStaff, icon: ChefHat },
    { label: 'Service Staff', value: summary.serviceStaff, icon: Utensils },
    { label: 'Other Staff', value: summary.otherStaff, icon: Briefcase },
    {
      label: 'Month Payroll',
      value: formatINR(summary.currentMonthPayrollTotal),
      icon: IndianRupee,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employees & Payroll"
        description="Staff directory, active/inactive status, and salary payroll management (Demo Data)."
        breadcrumbs={[{ label: 'Manager', to: '/manager/dashboard' }, { label: 'Employees' }]}
        actions={
          <Button
            onClick={() => {
              setEditingEmployee(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Employee
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Card key={k.label} className="p-3">
              <div className="flex items-center justify-between text-[#78716C]">
                <span className="text-[11px] font-medium">{k.label}</span>
                <Icon className="h-3.5 w-3.5" />
              </div>
              <p className="mt-1.5 text-base font-bold tabular-nums text-[#1C1917]">{k.value}</p>
            </Card>
          );
        })}
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as 'roster' | 'payroll')}>
        <TabsList>
          <TabsTrigger value="roster">Employee Roster ({data.employees.length})</TabsTrigger>
          <TabsTrigger value="payroll">Payroll ({data.payrollRecords.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="roster" className="mt-4 space-y-4">
          <Card className="p-4">
            <div className="flex flex-wrap items-center gap-3">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, role, mobile, or ID..."
                className="w-full sm:max-w-xs"
              />
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
              >
                <option value="all">All Departments</option>
                <option value="Management">Management</option>
                <option value="Kitchen">Kitchen</option>
                <option value="Service">Service</option>
                <option value="Accounts">Accounts</option>
                <option value="Billing">Billing</option>
                <option value="Cleaning">Cleaning</option>
                <option value="Other">Other</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                className="h-9 rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
              </select>
            </div>
          </Card>

          <DataTable
            data={filtered}
            columns={columns}
            keyExtractor={(r) => r.id}
            loading={loading}
          />
        </TabsContent>

        <TabsContent value="payroll" className="mt-4">
          <PayrollTab
            employees={data.employees}
            payrollRecords={data.payrollRecords}
            loading={loading}
            onReload={reload}
          />
        </TabsContent>
      </Tabs>

      <EmployeeFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingEmployee={editingEmployee}
        onSaved={reload}
      />

      <EmployeeDetailDrawer
        employee={selectedEmployee}
        payrollRecords={data.payrollRecords}
        onClose={() => setSelectedEmployee(null)}
        onEdit={() => {
          if (!selectedEmployee) return;
          setEditingEmployee(selectedEmployee);
          setFormOpen(true);
        }}
      />
    </div>
  );
}
