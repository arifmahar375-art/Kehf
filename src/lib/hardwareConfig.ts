import type { InvoiceFormat } from '../types/erp.ts';

export interface AppearanceConfig {
  density: 'comfortable' | 'compact';
  fontScale: 'sm' | 'normal' | 'large';
  accentTheme: 'emerald_gold' | 'forest_slate' | 'midnight_teal';
  sidebarDefaultCollapsed: boolean;
  showProductPhotos: boolean;
}

export interface HardwareConfig {
  printerProfile: 'thermal_80mm' | 'thermal_58mm' | 'a4_laser' | 'a5_half';
  autoPrintAfterSale: boolean;
  receiptCopies: 1 | 2;
  showBarcodeOnReceipt: boolean;
  showHeaderLogo: boolean;
  cashDrawerKick: boolean;
  scannerBeepEnabled: boolean;
  scannerEnterSubmit: boolean;
  pairedDeviceName: string;
}

export interface ParallelReconciliationEntry {
  id: string;
  date: string; // YYYY-MM-DD
  legacySalesTotal: number;
  appSalesTotal: number;
  legacyCashTotal: number;
  appCashTotal: number;
  variance: number;
  status: 'matched' | 'variance';
  notes: string;
  signedOffBy: string;
  createdAt: string;
}

export interface ParallelRunData {
  enabled: boolean;
  startDate: string;
  legacySystemName: string;
  checklist: Record<string, boolean>;
  reconciliations: ParallelReconciliationEntry[];
}

const APPEARANCE_KEY = 'kahf_appearance_config';
const HARDWARE_KEY = 'kahf_hardware_config';
const PARALLEL_KEY = 'kahf_parallel_run_data';

const DEFAULT_APPEARANCE: AppearanceConfig = {
  density: 'comfortable',
  fontScale: 'normal',
  accentTheme: 'emerald_gold',
  sidebarDefaultCollapsed: false,
  showProductPhotos: true,
};

const DEFAULT_HARDWARE: HardwareConfig = {
  printerProfile: 'thermal_80mm',
  autoPrintAfterSale: false,
  receiptCopies: 1,
  showBarcodeOnReceipt: true,
  showHeaderLogo: true,
  cashDrawerKick: false,
  scannerBeepEnabled: true,
  scannerEnterSubmit: true,
  pairedDeviceName: '',
};

const DEFAULT_PARALLEL: ParallelRunData = {
  enabled: true,
  startDate: new Date().toISOString().slice(0, 10),
  legacySystemName: 'Manual Khata / Old Register',
  checklist: {},
  reconciliations: [],
};

export function getAppearanceConfig(): AppearanceConfig {
  try {
    const raw = localStorage.getItem(APPEARANCE_KEY);
    if (!raw) return DEFAULT_APPEARANCE;
    return { ...DEFAULT_APPEARANCE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function applyAppearanceConfig(cfg: AppearanceConfig): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.density = cfg.density;
  root.dataset.accent = cfg.accentTheme;
  if (cfg.fontScale === 'sm') {
    root.style.fontSize = '14.5px';
  } else if (cfg.fontScale === 'large') {
    root.style.fontSize = '17px';
  } else {
    root.style.fontSize = '16px';
  }
}

export function saveAppearanceConfig(cfg: AppearanceConfig): void {
  try {
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify(cfg));
    applyAppearanceConfig(cfg);
    window.dispatchEvent(new CustomEvent('kahf-appearance-changed', { detail: cfg }));
  } catch {
    // Ignore storage errors
  }
}

export function getHardwareConfig(): HardwareConfig {
  try {
    const raw = localStorage.getItem(HARDWARE_KEY);
    if (!raw) return DEFAULT_HARDWARE;
    return { ...DEFAULT_HARDWARE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_HARDWARE;
  }
}

export function saveHardwareConfig(cfg: HardwareConfig): void {
  try {
    localStorage.setItem(HARDWARE_KEY, JSON.stringify(cfg));
    window.dispatchEvent(new CustomEvent('kahf-hardware-changed', { detail: cfg }));
  } catch {
    // Ignore storage errors
  }
}

export function printerProfileToInvoiceFormat(
  profile: HardwareConfig['printerProfile']
): InvoiceFormat {
  switch (profile) {
    case 'thermal_58mm':
      return '58mm';
    case 'thermal_80mm':
      return '80mm';
    case 'a5_half':
      return 'a5';
    default:
      return 'a4';
  }
}

export function getParallelRunData(): ParallelRunData {
  try {
    const raw = localStorage.getItem(PARALLEL_KEY);
    if (!raw) return DEFAULT_PARALLEL;
    const parsed = JSON.parse(raw) as Partial<ParallelRunData>;
    return {
      ...DEFAULT_PARALLEL,
      ...parsed,
      checklist: parsed.checklist ?? {},
      reconciliations: Array.isArray(parsed.reconciliations) ? parsed.reconciliations : [],
    };
  } catch {
    return DEFAULT_PARALLEL;
  }
}

export function saveParallelRunData(data: ParallelRunData): void {
  try {
    localStorage.setItem(PARALLEL_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}
