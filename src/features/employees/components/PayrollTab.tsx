import { useState } from 'react';
import { Plus, IndianRupee, Ban, ShieldCheck } from 'lucide-react';
import { DataTable, type ColumnDef } from '@/components/data-display/DataTable';
import { StatusBadge } from '@/components/data-display/StatusBadge';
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
import { calculatePayrollNetPayable } from '@/features/employees/utils';
import { payrollService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import type { Employee, PayrollPaymentEntry, PayrollRecord } from '@/types';
import { formatINR } from '@/utils/format';

interface PayrollTabProps {
  employees: Employee[];
  payrollRecords: PayrollRecord[];
  loading: boolean;
  onReload: () => void;
}

export function PayrollTab({
  employees,
  payrollRecords,
  loading,
  onReload,
}: PayrollTabProps) {
  const addToast = useUIStore((s) => s.addToast);
  const activeEmployees = employees.filter((e) => e.isActive !== false);

  const [createOpen, setCreateOpen] = useState(false);
  const [employeeId, setEmployeeId] = useState('');
  const [salaryPeriod, setSalaryPeriod] = useState(getLocalDateKey().slice(0, 7));
  const [allowances, setAllowances] = useState('0');
  const [deductions, setDeductions] = useState('0');
  const [advanceAdjustment, setAdvanceAdjustment] = useState('0');
  const [notes, setNotes] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  const [payingRecord, setPayingRecord] = useState<PayrollRecord | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'Cash' | 'Bank Transfer (Demo)' | 'UPI (Demo)'>('Cash');
  const [payRef, setPayRef] = useState('');
  const [payIdemKey, setPayIdemKey] = useState('');
  const [payError, setPayError] = useState<string | null>(null);

  const [verifyingTarget, setVerifyingTarget] = useState<{
    payroll: PayrollRecord;
    entry: PayrollPaymentEntry;
  } | null>(null);
  const [verifyBankRef, setVerifyBankRef] = useState('');
  const [verifyAmount, setVerifyAmount] = useState('');
  const [verifyNote, setVerifyNote] = useState('');
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const selectedEmployee = activeEmployees.find((e) => e.id === employeeId) ?? activeEmployees[0];
  const previewNet = selectedEmployee
    ? calculatePayrollNetPayable(
        selectedEmployee.monthlySalary,
        Number(allowances) || 0,
        Number(deductions) || 0,
        Number(advanceAdjustment) || 0
      )
    : 0;

  const handleCreatePayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee) return;
    setCreateError(null);
    try {
      const created = await payrollService.createPayrollRecord({
        employeeId: selectedEmployee.id,
        salaryPeriod,
        allowances: Number(allowances) || 0,
        deductions: Number(deductions) || 0,
        advanceAdjustment: Number(advanceAdjustment) || 0,
        notes,
      });
      addToast({ title: `Created ${created.payrollNumber}`, variant: 'success' });
      setCreateOpen(false);
      onReload();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create payroll.');
    }
  };

  const openPayDialog = (record: PayrollRecord) => {
    setPayingRecord(record);
    setPayAmount(String(record.remainingAmount));
    setPayMethod('Cash');
    setPayRef('');
    setPayError(null);
    setPayIdemKey(`pp-${record.id}-${Date.now()}`);
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingRecord) return;
    setPayError(null);
    try {
      await payrollService.recordPayrollPayment({
        payrollId: payingRecord.id,
        amount: Number(payAmount) || 0,
        method: payMethod,
        reference: payRef,
        recordedBy: 'Rajeshwar Rao',
        idempotencyKey: payIdemKey,
      });
      addToast({
        title:
          payMethod === 'UPI (Demo)'
            ? `UPI payment submitted for manual verification (${payingRecord.payrollNumber})`
            : `Payroll payment recorded for ${payingRecord.payrollNumber}`,
        variant: 'success',
      });
      setPayingRecord(null);
      onReload();
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Payment failed.');
    }
  };

  const handleVerifyDecision = async (decision: 'verified' | 'rejected') => {
    if (!verifyingTarget) return;
    setVerifyError(null);
    try {
      await payrollService.verifyPayrollUpiPayment(
        verifyingTarget.payroll.id,
        verifyingTarget.entry.id,
        {
          decision,
          verifiedAmount: Number(verifyAmount) || 0,
          actualBankRef: verifyBankRef,
          note: verifyNote,
          verifiedBy: 'Rajeshwar Rao',
        }
      );
      addToast({
        title: `Payroll UPI ${decision}`,
        variant: 'success',
      });
      setVerifyingTarget(null);
      onReload();
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'Verification failed.');
    }
  };

  const handleCancelPayroll = async (record: PayrollRecord) => {
    try {
      await payrollService.cancelPayrollRecord(record.id);
      addToast({ title: `Cancelled ${record.payrollNumber}`, variant: 'success' });
      onReload();
    } catch (err) {
      addToast({
        title: err instanceof Error ? err.message : 'Cannot cancel payroll.',
        variant: 'error',
      });
    }
  };

  const columns: ColumnDef<PayrollRecord>[] = [
    {
      key: 'num',
      header: 'Payroll ID',
      cell: (r) => <span className="font-mono text-xs font-semibold">{r.payrollNumber}</span>,
    },
    {
      key: 'emp',
      header: 'Employee Snapshot',
      cell: (r) => (
        <div>
          <p className="font-medium text-[#1C1917]">{r.employeeSnapshot.name}</p>
          <p className="text-[11px] text-[#78716C]">
            {r.employeeSnapshot.role} • {r.employeeSnapshot.department}
          </p>
        </div>
      ),
    },
    {
      key: 'period',
      header: 'Period',
      cell: (r) => <span className="text-xs tabular-nums">{r.salaryPeriod}</span>,
    },
    {
      key: 'net',
      header: 'Net Payable',
      cell: (r) => <span className="font-semibold tabular-nums">{formatINR(r.netPayable)}</span>,
    },
    {
      key: 'paid',
      header: 'Paid',
      cell: (r) => <span className="tabular-nums text-emerald-700">{formatINR(r.paidAmount)}</span>,
    },
    {
      key: 'rem',
      header: 'Remaining',
      cell: (r) => (
        <span className="font-semibold tabular-nums text-amber-700">
          {formatINR(r.remainingAmount)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (r) => {
        const pendingUpi = r.payments.find(
          (p) => p.method === 'UPI (Demo)' && p.upiVerificationStatus === 'pending-manual-check'
        );
        return (
          <div className="flex flex-wrap items-center gap-1">
            {pendingUpi && (
              <Button
                size="sm"
                variant="outline"
                className="border-amber-300 text-amber-800 hover:bg-amber-50"
                onClick={() => {
                  setVerifyingTarget({ payroll: r, entry: pendingUpi });
                  setVerifyAmount(String(pendingUpi.amount));
                  setVerifyBankRef(pendingUpi.reference ?? '');
                  setVerifyNote('');
                  setVerifyError(null);
                }}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Verify UPI
              </Button>
            )}
            {r.status !== 'paid' && r.status !== 'cancelled' && (
              <Button size="sm" variant="outline" onClick={() => openPayDialog(r)}>
                <IndianRupee className="h-3.5 w-3.5" />
                Pay
              </Button>
            )}
            {r.paidAmount === 0 && r.status !== 'cancelled' && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleCancelPayroll(r)}
                title="Cancel payroll"
              >
                <Ban className="h-3.5 w-3.5 text-red-700" />
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E7E5E4] bg-[#FAF8F5] px-4 py-3 text-xs">
        <p className="text-[#57534E]">
          Payroll disbursements are tracked separately from restaurant sales revenue and customer
          collections (Demo Data).
        </p>
        <Button
          size="sm"
          onClick={() => {
            setEmployeeId(activeEmployees[0]?.id ?? '');
            setAllowances('0');
            setDeductions('0');
            setAdvanceAdjustment('0');
            setNotes('');
            setCreateError(null);
            setCreateOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          Create Payroll
        </Button>
      </div>

      <DataTable
        data={payrollRecords}
        columns={columns}
        keyExtractor={(r) => r.id}
        loading={loading}
      />

      {/* Create Payroll Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Payroll Record</DialogTitle>
            <DialogDescription>
              Only active employees can be selected. Salary snapshot is preserved on creation.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreatePayroll} className="space-y-3 text-xs">
            {createError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
                {createError}
              </p>
            )}
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">Active Employee</label>
              <select
                value={selectedEmployee?.id ?? ''}
                onChange={(e) => setEmployeeId(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
              >
                {activeEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} — {emp.role} ({formatINR(emp.monthlySalary)})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-medium text-[#57534E]">Salary Period</label>
                <Input
                  type="month"
                  value={salaryPeriod}
                  onChange={(e) => setSalaryPeriod(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[#57534E]">Allowances</label>
                <Input
                  type="number"
                  min={0}
                  value={allowances}
                  onChange={(e) => setAllowances(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-medium text-[#57534E]">Deductions</label>
                <Input
                  type="number"
                  min={0}
                  value={deductions}
                  onChange={(e) => setDeductions(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[#57534E]">Advance Adj.</label>
                <Input
                  type="number"
                  min={0}
                  value={advanceAdjustment}
                  onChange={(e) => setAdvanceAdjustment(e.target.value)}
                />
              </div>
            </div>
            <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3 py-2 flex justify-between font-semibold">
              <span>Net Payable</span>
              <span className={previewNet < 0 ? 'text-red-700' : 'text-[#1C1917]'}>
                {formatINR(previewNet)}
              </span>
            </div>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Payroll notes (optional)..."
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Create Payroll</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Record Payroll Payment Dialog */}
      <Dialog open={!!payingRecord} onOpenChange={(o) => !o && setPayingRecord(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Record Payroll Payment — {payingRecord?.payrollNumber}</DialogTitle>
            <DialogDescription>
              {payingRecord?.employeeSnapshot.name} • Remaining:{' '}
              {formatINR(payingRecord?.remainingAmount ?? 0)}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePaySubmit} className="space-y-3 text-xs">
            {payError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
                {payError}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-medium text-[#57534E]">Amount (INR)</label>
                <Input
                  type="number"
                  min={1}
                  max={payingRecord?.remainingAmount ?? undefined}
                  step="0.01"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[#57534E]">Method</label>
                <select
                  value={payMethod}
                  onChange={(e) =>
                    setPayMethod(e.target.value as 'Cash' | 'Bank Transfer (Demo)' | 'UPI (Demo)')
                  }
                  className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer (Demo)">Bank Transfer (Demo)</option>
                  <option value="UPI (Demo)">UPI (Demo)</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">
                Payment Reference (Optional)
              </label>
              <Input
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="Ref / voucher number"
              />
            </div>
            {payMethod === 'UPI (Demo)' && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
                Submitting a UPI payment creates a <strong>Pending Verification</strong> record.
                A separate manager verification against the actual bank account is required before
                it counts as paid.
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setPayingRecord(null)}>
                Cancel
              </Button>
              <Button type="submit">
                {payMethod === 'UPI (Demo)' ? 'Submit Pending UPI' : 'Record Payment'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Separate Manual UPI Verification Dialog */}
      <Dialog open={!!verifyingTarget} onOpenChange={(o) => !o && setVerifyingTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              Verify Payroll UPI — {verifyingTarget?.payroll.payrollNumber}
            </DialogTitle>
            <DialogDescription>
              Submitted Amount: {formatINR(verifyingTarget?.entry.amount ?? 0)} • Check actual
              bank statement before confirming.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            {verifyError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
                {verifyError}
              </p>
            )}
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">
                Actual Bank Reference / UTR *
              </label>
              <Input
                value={verifyBankRef}
                onChange={(e) => setVerifyBankRef(e.target.value)}
                placeholder="Actual bank transaction ref"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">
                Verified Amount (INR) *
              </label>
              <Input
                type="number"
                step="0.01"
                value={verifyAmount}
                onChange={(e) => setVerifyAmount(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[#57534E]">
                Verification Note (Optional)
              </label>
              <Input
                value={verifyNote}
                onChange={(e) => setVerifyNote(e.target.value)}
                placeholder="Manager audit note..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                className="text-red-700"
                onClick={() => handleVerifyDecision('rejected')}
              >
                Reject UPI
              </Button>
              <Button type="button" onClick={() => handleVerifyDecision('verified')}>
                Verify &amp; Mark Paid
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
