import { create } from 'zustand';
import type { OrderChannel } from '@/types';

export interface HotelSettingsState {
  // Hotel Profile
  hotelName: string;
  logoUrl: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  country: string;
  phone: string;
  email: string;
  gstin: string;
  fssaiNumber: string;

  // Invoice Settings
  invoicePrefix: string;
  nextInvoiceNumber: number;
  invoiceFooter: string;
  showGstBreakdown: boolean;
  showHotelLogo: boolean;
  printBusinessContact: boolean;
  defaultGstPercent: number;

  // Payment Settings (Static UPI QR only — no gateway)
  staticUpiVpa: string;
  staticUpiPayeeName: string;
  upiQrUrl: string;
  paymentInstructions: string;
  enableUpi: boolean;
  acceptCash: boolean;
  acceptCard: boolean;

  // Order & Kitchen Operational Settings
  orderPrefix: string;
  kotPrefix: string;
  defaultOrderType: Exclude<OrderChannel, 'online-pickup'>;
  kitchenWarningMinutes: number;
  kitchenDelayedMinutes: number;
  kotPrintIncludeNotes: boolean;
  receiptPrintIncludeGst: boolean;
  defaultCurrency: 'INR';

  updateSettings: (
    patch: Partial<Omit<HotelSettingsState, 'updateSettings' | 'resetDefaults'>>
  ) => void;
  resetDefaults: () => void;
}

export const DEFAULT_HOTEL_SETTINGS: Omit<
  HotelSettingsState,
  'updateSettings' | 'resetDefaults'
> = {
  hotelName: 'Mayur Hotel & Kitchen (Demo)',
  logoUrl: '',
  address: '142 MG Road, Camp',
  city: 'Pune',
  state: 'Maharashtra',
  pinCode: '411001',
  country: 'India',
  phone: '+91 20 2555 0199',
  email: 'manager@mayurhoteldemo.in',
  gstin: '27AABCM9910A1Z5',
  fssaiNumber: '11523034000112',
  invoicePrefix: 'INV-MH',
  nextInvoiceNumber: 8846,
  invoiceFooter: 'Thank you for dining with Mayur Hotel & Kitchen! (Demo Receipt)',
  showGstBreakdown: true,
  showHotelLogo: true,
  printBusinessContact: true,
  defaultGstPercent: 5,
  staticUpiVpa: 'mayurhotel.demo@upi',
  staticUpiPayeeName: 'Mayur Hotel & Kitchen',
  upiQrUrl: '',
  paymentInstructions:
    'Scan static hotel UPI QR and share UTR. Manager must verify bank credit manually before Kitchen release.',
  enableUpi: true,
  acceptCash: true,
  acceptCard: true,
  orderPrefix: 'MH',
  kotPrefix: 'KOT',
  defaultOrderType: 'dine-in',
  kitchenWarningMinutes: 15,
  kitchenDelayedMinutes: 25,
  kotPrintIncludeNotes: true,
  receiptPrintIncludeGst: true,
  defaultCurrency: 'INR',
};

export const useHotelSettingsStore = create<HotelSettingsState>((set) => ({
  ...DEFAULT_HOTEL_SETTINGS,
  updateSettings: (patch) => set((state) => ({ ...state, ...patch })),
  resetDefaults: () => set({ ...DEFAULT_HOTEL_SETTINGS }),
}));
