import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { getLocalDateKey } from '@/features/dashboard/calculations';
import { employeeService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import type { Employee, EmployeeDepartment, EmployeeSalaryType } from '@/types';

const ROLES: Employee['role'][] = [
  'Manager',
  'Head Chef',
  'Sous Chef',
  'Chef',
  'Kitchen Assistant',
  'Cashier',
  'Captain',
  'Steward',
  'Waiter',
  'Storekeeper',
  'Cleaning Staff',
  'Other',
];

const DEPARTMENTS: EmployeeDepartment[] = [
  'Management',
  'Kitchen',
  'Service',
  'Accounts',
  'Billing',
  'Cleaning',
  'Other',
];

interface EmployeeFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingEmployee: Employee | null;
  onSaved: () => void;
}

export function EmployeeFormDialog({
  open,
  onOpenChange,
  editingEmployee,
  onSaved,
}: EmployeeFormDialogProps) {
  const addToast = useUIStore((s) => s.addToast);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Employee['role']>('Waiter');
  const [department, setDepartment] = useState<EmployeeDepartment>('Service');
  const [shift, setShift] = useState<Employee['shift']>('Morning (7 AM - 3 PM)');
  const [joinedDate, setJoinedDate] = useState(getLocalDateKey());
  const [salaryType, setSalaryType] = useState<EmployeeSalaryType>('monthly');
  const [monthlySalary, setMonthlySalary] = useState('18000');
  const [address, setAddress] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [notes, setNotes] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingEmployee) {
      setName(editingEmployee.name);
      setPhone(editingEmployee.phone);
      setEmail(editingEmployee.email ?? '');
      setRole(editingEmployee.role);
      setDepartment(editingEmployee.department);
      setShift(editingEmployee.shift);
      setJoinedDate(editingEmployee.joinedDate);
      setSalaryType(editingEmployee.salaryType ?? 'monthly');
      setMonthlySalary(String(editingEmployee.monthlySalary));
      setAddress(editingEmployee.address ?? '');
      setEmergencyContact(editingEmployee.emergencyContact ?? '');
      setNotes(editingEmployee.notes ?? '');
      setIsActive(editingEmployee.isActive ?? true);
    } else {
      setName('');
      setPhone('');
      setEmail('');
      setRole('Waiter');
      setDepartment('Service');
      setShift('Morning (7 AM - 3 PM)');
      setJoinedDate(getLocalDateKey());
      setSalaryType('monthly');
      setMonthlySalary('18000');
      setAddress('');
      setEmergencyContact('');
      setNotes('');
      setIsActive(true);
    }
  }, [open, editingEmployee]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload = {
        name,
        phone,
        email,
        role,
        department,
        shift,
        joinedDate,
        salaryType,
        monthlySalary: Number(monthlySalary),
        address,
        emergencyContact,
        notes,
        isActive,
      };
      if (editingEmployee) {
        await employeeService.updateEmployee(editingEmployee.id, payload);
        addToast({ title: `Updated employee ${name.trim()}`, variant: 'success' });
      } else {
        await employeeService.createEmployee(payload);
        addToast({ title: `Added employee ${name.trim()}`, variant: 'success' });
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save employee.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {editingEmployee ? `Edit Employee — ${editingEmployee.name}` : 'Add Employee'}
          </DialogTitle>
          <DialogDescription>
            Staff directory &amp; compensation details (Demo Data).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Employee Name *</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Mobile Number *</label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as Employee['role'])}
                className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value as EmployeeDepartment)}
                className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Shift</label>
              <select
                value={shift}
                onChange={(e) => setShift(e.target.value as Employee['shift'])}
                className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
              >
                <option value="Morning (7 AM - 3 PM)">Morning (7 AM - 3 PM)</option>
                <option value="Evening (3 PM - 11 PM)">Evening (3 PM - 11 PM)</option>
                <option value="Split Shift">Split Shift</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Joining Date *</label>
              <Input
                type="date"
                value={joinedDate}
                onChange={(e) => setJoinedDate(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Salary Type</label>
              <select
                value={salaryType}
                onChange={(e) => setSalaryType(e.target.value as EmployeeSalaryType)}
                className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
              >
                <option value="monthly">Monthly</option>
                <option value="daily">Daily</option>
                <option value="hourly">Hourly</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Salary Amount (INR) *</label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={monthlySalary}
                onChange={(e) => setMonthlySalary(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Email (Optional)</label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">
                Emergency Contact (Optional)
              </label>
              <Input
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium text-[#57534E]">Address (Optional)</label>
            <Input value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 items-center">
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Notes (Optional)</label>
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 pt-4 font-medium text-[#1C1917] cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-[#D6D3D1]"
              />
              Active Employee (Eligible for assignments &amp; payroll)
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingEmployee ? 'Save Changes' : 'Add Employee'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
