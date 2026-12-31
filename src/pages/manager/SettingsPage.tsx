import { useCallback, useState } from 'react';
import { Download, RotateCcw, ShieldAlert } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  buildExpensesCsv,
  buildInventoryCsv,
  buildPayrollCsv,
  downloadCsvFile,
} from '@/features/reports/csv';
import { useAsyncData } from '@/hooks/useAsyncData';
import {
  expenseService,
  inventoryService,
  payrollService,
  permissionSettingsService,
  settingsService,
} from '@/services';
import {
  PERMISSION_MODULES,
  type PermissionModule,
  type RoleName,
} from '@/services/mock/settingsAndPermissionService';
import { useHotelSettingsStore } from '@/stores/useHotelSettingsStore';
import { useUIStore } from '@/stores/useUIStore';

export function SettingsPage() {
  const addToast = useUIStore((s) => s.addToast);
  const s = useHotelSettingsStore();

  const [tab, setTab] = useState('hotel');
  const [error, setError] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);

  // Hotel & Invoice form state
  const [hotelName, setHotelName] = useState(s.hotelName);
  const [logoUrl, setLogoUrl] = useState(s.logoUrl);
  const [address, setAddress] = useState(s.address);
  const [city, setCity] = useState(s.city);
  const [stateName, setStateName] = useState(s.state);
  const [pinCode, setPinCode] = useState(s.pinCode);
  const [country, setCountry] = useState(s.country);
  const [phone, setPhone] = useState(s.phone);
  const [email, setEmail] = useState(s.email);
  const [gstin, setGstin] = useState(s.gstin);
  const [fssaiNumber, setFssaiNumber] = useState(s.fssaiNumber);
  const [invoicePrefix, setInvoicePrefix] = useState(s.invoicePrefix);
  const [nextInvoiceNumber, setNextInvoiceNumber] = useState(String(s.nextInvoiceNumber));
  const [invoiceFooter, setInvoiceFooter] = useState(s.invoiceFooter);
  const [showGstBreakdown, setShowGstBreakdown] = useState(s.showGstBreakdown);
  const [showHotelLogo, setShowHotelLogo] = useState(s.showHotelLogo);
  const [printBusinessContact, setPrintBusinessContact] = useState(s.printBusinessContact);

  // Payment & Static UPI state
  const [staticUpiVpa, setStaticUpiVpa] = useState(s.staticUpiVpa);
  const [staticUpiPayeeName, setStaticUpiPayeeName] = useState(s.staticUpiPayeeName);
  const [upiQrUrl, setUpiQrUrl] = useState(s.upiQrUrl);
  const [paymentInstructions, setPaymentInstructions] = useState(s.paymentInstructions);
  const [enableUpi, setEnableUpi] = useState(s.enableUpi);
  const [acceptCash, setAcceptCash] = useState(s.acceptCash);
  const [acceptCard, setAcceptCard] = useState(s.acceptCard);

  // Order & Kitchen state
  const [orderPrefix, setOrderPrefix] = useState(s.orderPrefix);
  const [kotPrefix, setKotPrefix] = useState(s.kotPrefix);
  const [defaultOrderType, setDefaultOrderType] = useState(s.defaultOrderType);
  const [kitchenWarningMinutes, setKitchenWarningMinutes] = useState(String(s.kitchenWarningMinutes));
  const [kitchenDelayedMinutes, setKitchenDelayedMinutes] = useState(String(s.kitchenDelayedMinutes));
  const [kotPrintIncludeNotes, setKotPrintIncludeNotes] = useState(s.kotPrintIncludeNotes);
  const [receiptPrintIncludeGst, setReceiptPrintIncludeGst] = useState(s.receiptPrintIncludeGst);

  const fetchRoles = useCallback(() => permissionSettingsService.getRoles(), []);
  const { data: roles, reload: reloadRoles } = useAsyncData(fetchRoles, []);

  const handleSaveHotel = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      settingsService.updateSettings({
        hotelName: hotelName.trim(),
        logoUrl: logoUrl.trim(),
        address: address.trim(),
        city: city.trim(),
        state: stateName.trim(),
        pinCode: pinCode.trim(),
        country: country.trim(),
        phone: phone.trim(),
        email: email.trim(),
        gstin: gstin.trim(),
        fssaiNumber: fssaiNumber.trim(),
        invoicePrefix: invoicePrefix.trim(),
        nextInvoiceNumber: Number(nextInvoiceNumber),
        invoiceFooter: invoiceFooter.trim(),
        showGstBreakdown,
        showHotelLogo,
        printBusinessContact,
      });
      addToast({ title: 'Hotel & Invoice settings saved', variant: 'success' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid hotel settings.');
    }
  };

  const handleSavePayment = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      settingsService.updateSettings({
        staticUpiVpa: staticUpiVpa.trim(),
        staticUpiPayeeName: staticUpiPayeeName.trim(),
        upiQrUrl: upiQrUrl.trim(),
        paymentInstructions: paymentInstructions.trim(),
        enableUpi,
        acceptCash,
        acceptCard,
      });
      addToast({ title: 'Payment & Static UPI settings saved', variant: 'success' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid payment settings.');
    }
  };

  const handleSaveKitchen = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      settingsService.updateSettings({
        orderPrefix: orderPrefix.trim() || 'MH',
        kotPrefix: kotPrefix.trim() || 'KOT',
        defaultOrderType,
        kitchenWarningMinutes: Number(kitchenWarningMinutes) || 15,
        kitchenDelayedMinutes: Number(kitchenDelayedMinutes) || 25,
        kotPrintIncludeNotes,
        receiptPrintIncludeGst,
      });
      addToast({ title: 'Order & Kitchen settings saved', variant: 'success' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid operational settings.');
    }
  };

  const handleTogglePerm = async (
    role: RoleName,
    mod: PermissionModule,
    field: 'view' | 'manage',
    val: boolean
  ) => {
    await permissionSettingsService.updateRolePermission(role, mod, { [field]: val });
    reloadRoles();
  };

  const handleResetConfirmed = () => {
    const reset = settingsService.resetDemoSettings(true);
    setHotelName(reset.hotelName);
    setAddress(reset.address);
    setPhone(reset.phone);
    setEmail(reset.email);
    setGstin(reset.gstin);
    setStaticUpiVpa(reset.staticUpiVpa);
    setResetOpen(false);
    addToast({ title: 'Demo settings reset to defaults', variant: 'success' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Administration"
        description="Configure hotel profile, static UPI QR, operational thresholds, demo permissions, and data exports."
        breadcrumbs={[{ label: 'Manager', to: '/manager/dashboard' }, { label: 'Settings' }]}
      />

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex flex-wrap">
          <TabsTrigger value="hotel">Hotel &amp; Invoice</TabsTrigger>
          <TabsTrigger value="payment">Payment &amp; Static UPI</TabsTrigger>
          <TabsTrigger value="kitchen">Order &amp; Kitchen</TabsTrigger>
          <TabsTrigger value="permissions">Roles &amp; Permissions</TabsTrigger>
          <TabsTrigger value="data">Data &amp; Backup</TabsTrigger>
        </TabsList>

        {/* 1. Hotel & Invoice */}
        <TabsContent value="hotel" className="mt-4">
          <Card className="max-w-3xl">
            <CardHeader>
              <CardTitle className="text-base">Hotel Profile &amp; Invoice Configuration</CardTitle>
              <CardDescription>
                Changes apply to future receipts and invoices only; historical invoice snapshots are
                never rewritten.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveHotel} className="space-y-3 text-xs">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-medium text-[#57534E]">Hotel Name *</label>
                    <Input value={hotelName} onChange={(e) => setHotelName(e.target.value)} />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-[#57534E]">Logo URL</label>
                    <Input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-medium text-[#57534E]">Address</label>
                    <Input value={address} onChange={(e) => setAddress(e.target.value)} />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block font-medium text-[#57534E]">City</label>
                      <Input value={city} onChange={(e) => setCity(e.target.value)} />
                    </div>
                    <div>
                      <label className="mb-1 block font-medium text-[#57534E]">State</label>
                      <Input value={stateName} onChange={(e) => setStateName(e.target.value)} />
                    </div>
                    <div>
                      <label className="mb-1 block font-medium text-[#57534E]">PIN</label>
                      <Input value={pinCode} onChange={(e) => setPinCode(e.target.value)} />
                    </div>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block font-medium text-[#57534E]">Country</label>
                    <Input value={country} onChange={(e) => setCountry(e.target.value)} />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-[#57534E]">Contact Phone *</label>
                    <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-[#57534E]">Email</label>
                    <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block font-medium text-[#57534E]">GSTIN</label>
                    <Input value={gstin} onChange={(e) => setGstin(e.target.value)} />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-[#57534E]">FSSAI (Optional)</label>
                    <Input value={fssaiNumber} onChange={(e) => setFssaiNumber(e.target.value)} />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-[#57534E]">Invoice Prefix</label>
                    <Input
                      value={invoicePrefix}
                      onChange={(e) => setInvoicePrefix(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-[#57534E]">Next Invoice #</label>
                    <Input
                      type="number"
                      min={1}
                      value={nextInvoiceNumber}
                      onChange={(e) => setNextInvoiceNumber(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#57534E]">Invoice Footer</label>
                  <Input
                    value={invoiceFooter}
                    onChange={(e) => setInvoiceFooter(e.target.value)}
                  />
                </div>
                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showGstBreakdown}
                      onChange={(e) => setShowGstBreakdown(e.target.checked)}
                    />
                    Show GST Breakdown
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showHotelLogo}
                      onChange={(e) => setShowHotelLogo(e.target.checked)}
                    />
                    Show Hotel Logo
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={printBusinessContact}
                      onChange={(e) => setPrintBusinessContact(e.target.checked)}
                    />
                    Print Business Contact
                  </label>
                </div>
                <Button type="submit">Save Hotel &amp; Invoice Settings</Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 2. Payment & Static UPI */}
        <TabsContent value="payment" className="mt-4">
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle className="text-base">Static UPI QR &amp; Payment Settings</CardTitle>
              <CardDescription>
                Static UPI QR only (no Razorpay or payment gateway). Displaying a QR is never proof
                of payment; manual bank verification remains mandatory.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSavePayment} className="space-y-3 text-xs">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-medium text-[#57534E]">Static UPI ID *</label>
                    <Input value={staticUpiVpa} onChange={(e) => setStaticUpiVpa(e.target.value)} />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-[#57534E]">Payee Name</label>
                    <Input
                      value={staticUpiPayeeName}
                      onChange={(e) => setStaticUpiPayeeName(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#57534E]">
                    Static UPI QR Image URL (Optional)
                  </label>
                  <Input value={upiQrUrl} onChange={(e) => setUpiQrUrl(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#57534E]">
                    Payment Instructions
                  </label>
                  <Input
                    value={paymentInstructions}
                    onChange={(e) => setPaymentInstructions(e.target.value)}
                  />
                </div>
                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enableUpi}
                      onChange={(e) => setEnableUpi(e.target.checked)}
                    />
                    Enable UPI Instructions
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acceptCash}
                      onChange={(e) => setAcceptCash(e.target.checked)}
                    />
                    Accept Cash
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acceptCard}
                      onChange={(e) => setAcceptCard(e.target.checked)}
                    />
                    Accept Card
                  </label>
                </div>
                <Button type="submit">Save Payment Settings</Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 3. Order & Kitchen */}
        <TabsContent value="kitchen" className="mt-4">
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle className="text-base">Order &amp; Kitchen Operational Settings</CardTitle>
              <CardDescription>
                Applies to new orders and KDS thresholds; historical order and KOT numbers remain
                unchanged.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveKitchen} className="space-y-3 text-xs">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block font-medium text-[#57534E]">Order Prefix</label>
                    <Input value={orderPrefix} onChange={(e) => setOrderPrefix(e.target.value)} />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-[#57534E]">KOT Prefix</label>
                    <Input value={kotPrefix} onChange={(e) => setKotPrefix(e.target.value)} />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-[#57534E]">
                      Default Order Type
                    </label>
                    <select
                      value={defaultOrderType}
                      onChange={(e) =>
                        setDefaultOrderType(e.target.value as 'dine-in' | 'takeaway' | 'parcel')
                      }
                      className="h-9 w-full rounded-lg border border-[#D6D3D1] bg-white px-2.5 text-xs"
                    >
                      <option value="dine-in">Dine-in</option>
                      <option value="takeaway">Takeaway</option>
                      <option value="parcel">Parcel</option>
                    </select>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block font-medium text-[#57534E]">
                      Warning Threshold (mins)
                    </label>
                    <Input
                      type="number"
                      min={1}
                      value={kitchenWarningMinutes}
                      onChange={(e) => setKitchenWarningMinutes(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-[#57534E]">
                      Delayed Threshold (mins)
                    </label>
                    <Input
                      type="number"
                      min={2}
                      value={kitchenDelayedMinutes}
                      onChange={(e) => setKitchenDelayedMinutes(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-[#57534E]">Currency</label>
                    <Input value="INR (₹)" disabled />
                  </div>
                </div>
                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={kotPrintIncludeNotes}
                      onChange={(e) => setKotPrintIncludeNotes(e.target.checked)}
                    />
                    Include Notes on KOT Print
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={receiptPrintIncludeGst}
                      onChange={(e) => setReceiptPrintIncludeGst(e.target.checked)}
                    />
                    Include GST Summary on POS Receipt
                  </label>
                </div>
                <Button type="submit">Save Operational Settings</Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 4. Roles & Permissions */}
        <TabsContent value="permissions" className="mt-4 space-y-4">
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
            <strong>Frontend Configuration Only:</strong> This role matrix prepares permission
            definitions for future backend authentication and server-side authorization. It does not
            enforce real security in this frontend demo.
          </div>

          <Card className="overflow-x-auto p-4">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E7E5E4] text-[#78716C]">
                  <th className="py-2 pr-3">Module</th>
                  {roles.map((r) => (
                    <th key={r.role} className="px-2 py-2 text-center font-semibold text-[#1C1917]">
                      {r.role}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PERMISSION_MODULES.map((mod) => (
                  <tr key={mod} className="border-b border-[#F5F5F4]">
                    <td className="py-2 pr-3 font-medium text-[#1C1917]">{mod}</td>
                    {roles.map((r) => {
                      const p = r.permissions[mod];
                      return (
                        <td key={r.role} className="px-2 py-2 text-center">
                          <div className="inline-flex items-center gap-2">
                            <label className="flex items-center gap-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={p.view}
                                onChange={(e) =>
                                  handleTogglePerm(r.role, mod, 'view', e.target.checked)
                                }
                              />
                              <span className="text-[10px] text-[#78716C]">V</span>
                            </label>
                            <label className="flex items-center gap-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={p.manage}
                                onChange={(e) =>
                                  handleTogglePerm(r.role, mod, 'manage', e.target.checked)
                                }
                              />
                              <span className="text-[10px] text-[#9A3412]">M</span>
                            </label>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </TabsContent>

        {/* 5. Data & Backup */}
        <TabsContent value="data" className="mt-4 space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="p-4 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-[#1C1917]">Application &amp; Demo Status</p>
                <Badge variant="warning">Frontend Demo Mode</Badge>
              </div>
              <p className="text-[#57534E]">
                All records are stored in browser memory for frontend verification. No automatic
                cloud backup or Firebase sync is connected in this phase.
              </p>
              <div className="pt-2 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    const inv = await inventoryService.getInventory();
                    downloadCsvFile('mayur-inventory.csv', buildInventoryCsv(inv));
                    addToast({ title: 'Inventory CSV exported', variant: 'success' });
                  }}
                >
                  <Download className="h-3.5 w-3.5" />
                  Inventory CSV
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    const exp = await expenseService.getExpenses();
                    downloadCsvFile('mayur-expenses.csv', buildExpensesCsv(exp));
                    addToast({ title: 'Expenses CSV exported', variant: 'success' });
                  }}
                >
                  <Download className="h-3.5 w-3.5" />
                  Expenses CSV
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    const pay = await payrollService.getPayrollRecords();
                    downloadCsvFile('mayur-payroll.csv', buildPayrollCsv(pay));
                    addToast({ title: 'Payroll CSV exported', variant: 'success' });
                  }}
                >
                  <Download className="h-3.5 w-3.5" />
                  Payroll CSV
                </Button>
              </div>
            </Card>

            <Card className="p-4 text-xs space-y-2">
              <p className="text-sm font-semibold text-[#1C1917]">Reset Settings to Defaults</p>
              <p className="text-[#57534E]">
                Restores hotel profile, invoice, static UPI, and kitchen settings to defaults. Does
                not clear or modify in-memory orders, invoices, inventory, payroll, or expenses
                (reload the page to reset session mock data).
              </p>
              <div className="pt-2 flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setResetOpen(true)}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Settings to Defaults
                </Button>
              </div>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm Reset Settings to Defaults</DialogTitle>
            <DialogDescription>
              This will restore hotel, invoice, static UPI, and kitchen settings to their default
              values. Existing orders, invoices, and ledger records are not modified.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setResetOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleResetConfirmed}>Confirm Reset</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
