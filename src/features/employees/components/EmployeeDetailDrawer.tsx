import { X, Phone, Mail, Calendar, Briefcase } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import type { Employee, PayrollRecord } from '@/types';
import { formatDate, formatINR } from '@/utils/format';

interface EmployeeDetailDrawerProps {
  employee: Employee | null;
  payrollRecords: PayrollRecord[];
  onClose: () => void;
  onEdit: () => void;
}

export function EmployeeDetailDrawer({
  employee,
  payrollRecords,
  onClose,
  onEdit,
}: EmployeeDetailDrawerProps) {
  if (!employee) return null;

  const isActive = employee.isActive !== false;
  const linkedPayroll = payrollRecords.filter((p) => p.employeeId === employee.id);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div
        role="dialog"
        aria-label={`Employee Details — ${employee.name}`}
        className="h-full w-full max-w-xl overflow-y-auto bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E7E5E4] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-[#1C1917]">{employee.name}</h2>
              <Badge variant={isActive ? 'success' : 'default'}>
                {isActive ? 'Active' : 'Inactive'}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-[#78716C]">
              ID: {employee.id} • {employee.role} ({employee.department})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg p-1.5 text-[#78716C] hover:bg-[#F5F5F4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-[#E7E5E4] bg-[#FAF8F5] p-4 text-xs sm:grid-cols-2">
          <div className="flex items-center gap-2">
            <Phone className="h-3.5 w-3.5 text-[#78716C]" />
            <span>{employee.phone}</span>
          </div>
          <div className="flex items-center gap-2">
            <Mail className="h-3.5 w-3.5 text-[#78716C]" />
            <span>{employee.email || 'No email'}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 text-[#78716C]" />
            <span>Joined: {formatDate(employee.joinedDate)}</span>
          </div>
          <div className="flex items-center gap-2">
            <Briefcase className="h-3.5 w-3.5 text-[#78716C]" />
            <span>{employee.shift}</span>
          </div>
          {employee.address && (
            <div className="text-[#57534E] sm:col-span-2">
              <span className="font-medium text-[#1C1917]">Address:</span> {employee.address}
            </div>
          )}
          {employee.emergencyContact && (
            <div className="text-[#57534E] sm:col-span-2">
              <span className="font-medium text-[#1C1917]">Emergency Contact:</span>{' '}
              {employee.emergencyContact}
            </div>
          )}
          {employee.notes && (
            <div className="text-[#57534E] sm:col-span-2">
              <span className="font-medium text-[#1C1917]">Notes:</span> {employee.notes}
            </div>
          )}
        </div>

        <div className="mt-4 rounded-xl border border-[#E7E5E4] p-4 text-xs">
          <p className="text-[11px] text-[#78716C] uppercase tracking-wide font-semibold">
            Current Compensation
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-[#1C1917]">
            {formatINR(employee.monthlySalary)}{' '}
            <span className="text-xs font-normal text-[#78716C] capitalize">
              ({employee.salaryType ?? 'monthly'})
            </span>
          </p>
        </div>

        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#78716C]">
            Payroll &amp; Payment History ({linkedPayroll.length})
          </h3>
          {linkedPayroll.length === 0 ? (
            <p className="mt-2 text-xs text-[#78716C]">No payroll records yet.</p>
          ) : (
            <div className="mt-2 space-y-2">
              {linkedPayroll.map((p) => (
                <div
                  key={p.id}
                  className="rounded-lg border border-[#E7E5E4] p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#1C1917]">
                      {p.payrollNumber} ({p.salaryPeriod})
                    </span>
                    <StatusBadge status={p.status} />
                  </div>
                  <div className="flex justify-between text-[#57534E]">
                    <span>
                      Base: {formatINR(p.baseSalary)} • Net: {formatINR(p.netPayable)}
                    </span>
                    <span className="font-semibold tabular-nums">
                      Paid: {formatINR(p.paidAmount)} / Rem: {formatINR(p.remainingAmount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-2 border-t border-[#E7E5E4] pt-4">
          <Button size="sm" variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button size="sm" onClick={onEdit}>
            Edit Employee
          </Button>
        </div>
      </div>
    </div>
  );
}
