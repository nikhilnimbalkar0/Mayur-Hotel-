import { useCallback, useMemo, useState } from 'react';
import { Clock, Minus, PauseCircle, Plus, Receipt, ShoppingCart, Trash2 } from 'lucide-react';
import { DietaryBadge } from '@/components/common/DietaryBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchFilterBar } from '@/components/common/SearchFilterBar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FoodImagePreview } from '@/features/food/components/FoodImagePreview';
import { calculatePosBill, getLineItemSubtotal } from '@/features/pos/calculations';
import { FoodCustomizationDialog } from '@/features/pos/components/FoodCustomizationDialog';
import { HeldOrdersDrawer } from '@/features/pos/components/HeldOrdersDrawer';
import { PosOrderHistoryTab } from '@/features/pos/components/PosOrderHistoryTab';
import { PosPaymentDialog } from '@/features/pos/components/PosPaymentDialog';
import { PosReceiptDialog } from '@/features/pos/components/PosReceiptDialog';
import { useAsyncData } from '@/hooks/useAsyncData';
import { foodService, orderService } from '@/services';
import { useUIStore } from '@/stores/useUIStore';
import type { FoodItem, OrderChannel, OrderItem, PosPaymentLeg, PosReceipt } from '@/types';
import { cn } from '@/utils/cn';
import { formatINR } from '@/utils/format';

type PosChannel = Exclude<OrderChannel, 'online-pickup'>;

export function PosPage() {
  const addToast = useUIStore((s) => s.addToast);

  const fetchItems = useCallback(() => foodService.getFoodItems(), []);
  const fetchCats = useCallback(() => foodService.getCategories(), []);
  const fetchHeld = useCallback(() => orderService.getHeldOrders(), []);
  const fetchHistory = useCallback(() => orderService.getPosOrderHistory(), []);

  const { data: items, loading } = useAsyncData(fetchItems, []);
  const { data: categories } = useAsyncData(fetchCats, []);
  const { data: heldOrders, reload: reloadHeld } = useAsyncData(fetchHeld, []);
  const { data: posHistory, loading: historyLoading, reload: reloadHistory } = useAsyncData(
    fetchHistory,
    []
  );

  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [ticket, setTicket] = useState<OrderItem[]>([]);
  const [channel, setChannel] = useState<PosChannel>('dine-in');
  const [tableNumber, setTableNumber] = useState('T-02');
  const [guestCount, setGuestCount] = useState('2');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState('0');
  const [formError, setFormError] = useState<string | null>(null);

  const [customizingFood, setCustomizingFood] = useState<FoodItem | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [heldDrawerOpen, setHeldDrawerOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<PosReceipt | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => `pos-${Date.now()}`);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.isActive),
    [categories]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (!item.isActive) return false;
      const matchesCat = selectedCat === 'all' || item.categoryId === selectedCat;
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [items, selectedCat, search]);

  const bill = useMemo(
    () => calculatePosBill(ticket, discountType, Number(discountValue) || 0),
    [ticket, discountType, discountValue]
  );

  const handleSelectFood = (food: FoodItem) => {
    if (!food.isAvailable || !food.isActive) return;
    const hasVariants = (food.variants ?? []).some((v) => v.isActive);
    const hasAddOns = (food.addOns ?? []).some((a) => a.isActive);
    if (hasVariants || hasAddOns) {
      setCustomizingFood(food);
      return;
    }
    addOrderLine({
      foodItemId: food.id,
      name: food.name,
      quantity: 1,
      unitPrice: food.price,
      dietary: food.dietary,
      gstPercent: food.gstPercent,
    });
  };

  const addOrderLine = (newLine: OrderItem) => {
    setTicket((prev) => {
      const existingIdx = prev.findIndex(
        (line) =>
          line.foodItemId === newLine.foodItemId &&
          line.selectedVariant?.id === newLine.selectedVariant?.id &&
          JSON.stringify(line.selectedAddOns ?? []) ===
            JSON.stringify(newLine.selectedAddOns ?? []) &&
          (line.notes ?? '') === (newLine.notes ?? '')
      );
      if (existingIdx !== -1) {
        return prev.map((line, i) =>
          i === existingIdx ? { ...line, quantity: line.quantity + newLine.quantity } : line
        );
      }
      return [...prev, newLine];
    });
  };

  const updateLineQty = (idx: number, delta: number) => {
    setTicket((prev) =>
      prev
        .map((line, i) => (i === idx ? { ...line, quantity: line.quantity + delta } : line))
        .filter((line) => line.quantity > 0)
    );
  };

  const resetCartState = () => {
    setTicket([]);
    setCustomerName('');
    setCustomerPhone('');
    setOrderNotes('');
    setDiscountValue('0');
    setFormError(null);
    setIdempotencyKey(`pos-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`);
  };

  const handleOpenPayment = () => {
    setFormError(null);
    if (ticket.length === 0) {
      setFormError('Add at least one item to the cart.');
      return;
    }
    if (channel === 'dine-in' && !tableNumber.trim()) {
      setFormError('Table number is required for dine-in orders.');
      return;
    }
    setPaymentOpen(true);
  };

  const handleConfirmPosOrder = async (legs: PosPaymentLeg[]) => {
    setSubmitting(true);
    try {
      const { order, receipt } = await orderService.createPosOrder({
        idempotencyKey,
        customerName: customerName.trim() || 'Walk-in Guest',
        customerPhone: customerPhone.trim() || '—',
        channel,
        tableNumber: channel === 'dine-in' ? tableNumber.trim() : undefined,
        guestCount: guestCount ? Number(guestCount) : undefined,
        items: ticket,
        discountType,
        discountValue: Number(discountValue) || 0,
        notes: orderNotes,
        paymentLegs: legs,
      });

      addToast({
        title: `Order ${order.orderNumber} & KOT Sent`,
        description: `Invoice ${order.invoiceNumber} • ${formatINR(order.totalAmount, true)}`,
        variant: 'success',
      });
      setPaymentOpen(false);
      setActiveReceipt(receipt);
      resetCartState();
      reloadHistory();
    } catch (err) {
      addToast({
        title: 'Order creation failed',
        description: err instanceof Error ? err.message : 'Unable to create POS order.',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleHoldOrder = async () => {
    if (ticket.length === 0) return;
    await orderService.holdOrder({
      channel,
      tableNumber: channel === 'dine-in' ? tableNumber : undefined,
      guestCount: guestCount ? Number(guestCount) : undefined,
      customerName: customerName.trim() || 'Walk-in Guest',
      customerPhone: customerPhone.trim(),
      notes: orderNotes.trim() || undefined,
      discountType,
      discountValue: Number(discountValue) || 0,
      items: ticket,
    });
    addToast({ title: 'Order held', description: 'Saved to Held Orders drawer.' });
    resetCartState();
    reloadHeld();
  };

  const handleResumeHeld = async (id: string) => {
    const held = await orderService.resumeHeldOrder(id);
    if (!held) return;
    setChannel(held.channel);
    if (held.tableNumber) setTableNumber(held.tableNumber);
    if (held.guestCount) setGuestCount(String(held.guestCount));
    setCustomerName(held.customerName === 'Walk-in Guest' ? '' : held.customerName);
    setCustomerPhone(held.customerPhone);
    setOrderNotes(held.notes ?? '');
    setDiscountType(held.discountType);
    setDiscountValue(String(held.discountValue));
    setTicket(held.items);
    reloadHeld();
    addToast({ title: 'Held order resumed', variant: 'success' });
  };

  const handleDeleteHeld = async (id: string) => {
    await orderService.deleteHeldOrder(id);
    reloadHeld();
    addToast({ title: 'Held order deleted' });
  };

  const handleReprintReceipt = async (orderId: string) => {
    const receipt = await orderService.generatePosReceipt(orderId);
    if (receipt) setActiveReceipt(receipt);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Point of Sale (POS)"
        description="Walk-in dine-in, takeaway, and parcel billing with KOT & receipt generation (Demo)."
        breadcrumbs={[{ label: 'Manager', to: '/manager/dashboard' }, { label: 'POS' }]}
        actions={
          <Button variant="outline" onClick={() => setHeldDrawerOpen(true)}>
            <Clock className="h-4 w-4 text-[#9A3412]" />
            Held Orders ({heldOrders.length})
          </Button>
        }
      />

      <Tabs defaultValue="terminal">
        <TabsList>
          <TabsTrigger value="terminal">POS Terminal</TabsTrigger>
          <TabsTrigger value="history">Order History ({posHistory.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="terminal">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* LEFT SECTION: Categories & Menu Catalog */}
            <div className="space-y-4 lg:col-span-7 xl:col-span-8">
              <SearchFilterBar
                search={search}
                onSearchChange={setSearch}
                placeholder="Search food by name or SKU..."
              />

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedCat('all')}
                  className={cn(
                    'rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                    selectedCat === 'all'
                      ? 'bg-[#9A3412] text-white'
                      : 'border border-[#E7E5E4] bg-white text-[#57534E] hover:bg-[#F3F0EA]'
                  )}
                >
                  All Categories
                </button>
                {activeCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCat(cat.id)}
                    className={cn(
                      'rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                      selectedCat === cat.id
                        ? 'bg-[#9A3412] text-white'
                        : 'border border-[#E7E5E4] bg-white text-[#57534E] hover:bg-[#F3F0EA]'
                    )}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>

              {loading ? (
                <LoadingState rows={4} />
              ) : filteredItems.length === 0 ? (
                <EmptyState
                  title="No matching dishes"
                  description="Try clearing your search or selecting another category."
                />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {filteredItems.map((food) => {
                    const disabled = !food.isAvailable;
                    return (
                      <button
                        key={food.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleSelectFood(food)}
                        className={cn(
                          'flex flex-col justify-between rounded-xl border bg-white p-3.5 text-left transition-all',
                          disabled
                            ? 'border-[#E7E5E4] opacity-60 cursor-not-allowed'
                            : 'border-[#E7E5E4] hover:border-[#9A3412]/50 hover:shadow-xs cursor-pointer'
                        )}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start gap-2.5">
                            <FoodImagePreview
                              src={food.imageUrl}
                              alt={food.name}
                              className="h-14 w-14 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <DietaryBadge type={food.dietary} />
                                {disabled ? (
                                  <Badge variant="danger" className="text-[10px]">
                                    Unavailable
                                  </Badge>
                                ) : (
                                  <span className="text-[10px] font-mono text-[#78716C]">
                                    {food.sku}
                                  </span>
                                )}
                              </div>
                              <h3 className="mt-1 truncate text-sm font-semibold text-[#1C1917]">
                                {food.name}
                              </h3>
                              <p className="text-[11px] text-[#78716C]">{food.categoryName}</p>
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-[#F3F0EA] pt-2">
                          <span className="font-semibold text-[#1C1917] tabular-nums">
                            {formatINR(food.price)}
                          </span>
                          <span className="text-xs font-medium text-[#9A3412]">
                            {disabled ? 'Out of stock' : '+ Add'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* RIGHT SECTION: Active Ticket & Bill */}
            <Card className="flex flex-col p-5 lg:col-span-5 xl:col-span-4 h-fit lg:sticky lg:top-20 space-y-3.5">
              <div className="flex items-center justify-between border-b border-[#E7E5E4] pb-3">
                <div className="flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-[#9A3412]" />
                  <h2 className="font-semibold text-[#1C1917]">Current Order</h2>
                </div>
                {ticket.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setClearConfirmOpen(true)}
                    className="inline-flex items-center gap-1 text-xs text-red-700 hover:underline cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear
                  </button>
                )}
              </div>

              {/* Order Type */}
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { key: 'dine-in', label: 'Dine-in' },
                    { key: 'takeaway', label: 'Takeaway' },
                    { key: 'parcel', label: 'Parcel' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setChannel(t.key)}
                    className={cn(
                      'rounded-lg border py-1.5 text-xs font-medium cursor-pointer',
                      channel === t.key
                        ? 'border-[#9A3412] bg-[#9A3412] text-white'
                        : 'border-[#E7E5E4] bg-white text-[#57534E] hover:bg-[#FAF8F5]'
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Order Details */}
              <div className="grid grid-cols-2 gap-2">
                {channel === 'dine-in' && (
                  <Input
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    placeholder="Table # * (e.g. T-02)"
                    aria-label="Table number"
                  />
                )}
                <Input
                  type="number"
                  min={1}
                  value={guestCount}
                  onChange={(e) => setGuestCount(e.target.value)}
                  placeholder="Guests"
                  aria-label="Number of guests"
                />
                <Input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer name (opt.)"
                  aria-label="Customer name"
                />
                <Input
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Mobile (opt.)"
                  aria-label="Customer mobile"
                />
              </div>

              {formError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {formError}
                </p>
              )}

              {/* Cart Items */}
              <div className="max-h-60 space-y-2 overflow-y-auto">
                {ticket.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#78716C] space-y-1">
                    <ShoppingCart className="mx-auto h-6 w-6 text-[#D6D3D1]" />
                    <p>Select dishes from the left to build a POS bill.</p>
                  </div>
                ) : (
                  ticket.map((entry, idx) => (
                    <div
                      key={`${entry.foodItemId}-${idx}`}
                      className="rounded-lg bg-[#FAF8F5] p-2.5 text-xs space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[#1C1917] truncate">
                            {entry.name}
                            {entry.selectedVariant ? ` (${entry.selectedVariant.name})` : ''}
                          </p>
                          {entry.selectedAddOns && entry.selectedAddOns.length > 0 && (
                            <p className="text-[11px] text-[#78716C]">
                              + {entry.selectedAddOns.map((a) => a.name).join(', ')}
                            </p>
                          )}
                          {entry.notes && (
                            <p className="text-[11px] text-[#9A3412]">Note: {entry.notes}</p>
                          )}
                        </div>
                        <span className="font-semibold tabular-nums">
                          {formatINR(getLineItemSubtotal(entry))}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-[#78716C]">
                          GST {entry.gstPercent ?? 5}%
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateLineQty(idx, -1)}
                            aria-label={`Decrease ${entry.name}`}
                            className="flex h-6 w-6 items-center justify-center rounded border border-[#D6D3D1] bg-white cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-5 text-center font-semibold tabular-nums">
                            {entry.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateLineQty(idx, 1)}
                            aria-label={`Increase ${entry.name}`}
                            className="flex h-6 w-6 items-center justify-center rounded border border-[#D6D3D1] bg-white cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Order Notes & Discount */}
              <Input
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="Order-level instructions (optional)"
                className="h-8 text-xs"
              />

              <div className="flex items-center gap-2 text-xs">
                <span className="text-[#57534E] shrink-0">Discount:</span>
                <select
                  aria-label="Discount type"
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as 'percent' | 'fixed')}
                  className="h-8 rounded-lg border border-[#D6D3D1] bg-white px-2 text-xs"
                >
                  <option value="percent">%</option>
                  <option value="fixed">₹</option>
                </select>
                <Input
                  type="number"
                  min={0}
                  max={discountType === 'percent' ? 100 : undefined}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="h-8 text-xs"
                  aria-label="Discount value"
                />
              </div>

              {/* Bill Breakdown */}
              <div className="space-y-1 border-t border-[#E7E5E4] pt-3 text-xs">
                <div className="flex justify-between text-[#57534E]">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatINR(bill.subtotalAfterItemDiscounts, true)}</span>
                </div>
                {bill.orderDiscountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span className="tabular-nums">-{formatINR(bill.orderDiscountAmount, true)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#57534E]">
                  <span>GST (CGST + SGST)</span>
                  <span className="tabular-nums">{formatINR(bill.gstAmount, true)}</span>
                </div>
                {bill.roundOff !== 0 && (
                  <div className="flex justify-between text-[#78716C]">
                    <span>Round Off</span>
                    <span className="tabular-nums">{formatINR(bill.roundOff, true)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-1.5 border-t border-[#E7E5E4] text-sm font-bold text-[#1C1917]">
                  <span>Final Payable</span>
                  <span className="tabular-nums">{formatINR(bill.finalPayable, true)}</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  disabled={ticket.length === 0}
                  onClick={handleHoldOrder}
                >
                  <PauseCircle className="h-3.5 w-3.5" />
                  Hold
                </Button>
                <Button
                  type="button"
                  className="col-span-2"
                  disabled={ticket.length === 0}
                  onClick={handleOpenPayment}
                >
                  Pay &amp; Send KOT
                </Button>
              </div>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="history">
          <PosOrderHistoryTab
            orders={posHistory}
            loading={historyLoading}
            onReprintReceipt={handleReprintReceipt}
          />
        </TabsContent>
      </Tabs>

      <FoodCustomizationDialog
        food={customizingFood}
        onClose={() => setCustomizingFood(null)}
        onConfirm={addOrderLine}
      />

      <PosPaymentDialog
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        finalPayable={bill.finalPayable}
        submitting={submitting}
        onConfirm={handleConfirmPosOrder}
      />

      <PosReceiptDialog receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />

      <HeldOrdersDrawer
        open={heldDrawerOpen}
        onOpenChange={setHeldDrawerOpen}
        heldOrders={heldOrders}
        onResume={handleResumeHeld}
        onDelete={handleDeleteHeld}
      />

      <Dialog open={clearConfirmOpen} onOpenChange={setClearConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clear POS Cart</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove all items from the current ticket?
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setClearConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                resetCartState();
                setClearConfirmOpen(false);
              }}
            >
              Clear Cart
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
