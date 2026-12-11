import React, { useMemo, useState } from 'react';
import {
  Barcode,
  Camera,
  CheckCircle2,
  FileText,
  Printer,
  RefreshCw,
  Save,
  Usb,
  Volume2,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import {
  getHardwareConfig,
  printerProfileToInvoiceFormat,
  saveHardwareConfig,
  type HardwareConfig,
} from '../../lib/hardwareConfig.ts';
import { playPosBeep } from '../../lib/localMedia.ts';
import { BarcodeSvg } from '../common/BarcodeSvg.tsx';
import { formatDateTimeKarachi, formatPKR } from '../../utils/formatters.ts';

export const PrinterHardwareView: React.FC = () => {
  const { settings, updateSettings, products, storeExtras, notifyToast } = useErp();

  const [hw, setHw] = useState<HardwareConfig>(() => getHardwareConfig());
  const [saving, setSaving] = useState(false);
  const [testScanInput, setTestScanInput] = useState('');
  const [lastScannedProduct, setLastScannedProduct] = useState<string | null>(null);
  const [cameraCheck, setCameraCheck] = useState<'idle' | 'ok' | 'unavailable'>('idle');
  const [showTestPrintSlip, setShowTestPrintSlip] = useState(false);

  const webUsbSupported = typeof navigator !== 'undefined' && 'usb' in navigator;
  const webSerialSupported = typeof navigator !== 'undefined' && 'serial' in navigator;

  const isThermal = hw.printerProfile === 'thermal_58mm' || hw.printerProfile === 'thermal_80mm';

  const handleSaveHardware = async () => {
    setSaving(true);
    try {
      saveHardwareConfig(hw);
      const nextFormat = printerProfileToInvoiceFormat(hw.printerProfile);
      if (settings.defaultInvoiceFormat !== nextFormat) {
        await updateSettings({ ...settings, defaultInvoiceFormat: nextFormat });
      }
      notifyToast(
        'success',
        'Printer & Hardware Saved',
        `Active profile: ${hw.printerProfile.replace('_', ' ').toUpperCase()} (${hw.receiptCopies} copy)`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleTestPrint = () => {
    saveHardwareConfig(hw);
    setShowTestPrintSlip(true);
    setTimeout(() => {
      window.print();
    }, 180);
  };

  const handleTestScannerKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || !testScanInput.trim()) return;
    e.preventDefault();
    const code = testScanInput.trim().toLowerCase();
    if (hw.scannerBeepEnabled) {
      playPosBeep();
    }
    const found = products.find(
      (p) =>
        p.barcode.toLowerCase() === code ||
        p.sku.toLowerCase() === code ||
        p.name.toLowerCase().includes(code)
    );
    if (found) {
      setLastScannedProduct(`Matched: ${found.name} (${formatPKR(found.retailPrice, settings.currency)})`);
    } else {
      setLastScannedProduct(`Scanned raw code "${testScanInput.trim()}" — no matching SKU/barcode in catalog yet.`);
    }
    setTestScanInput('');
  };

  const handlePairUsbOrSerial = async () => {
    try {
      const navAny = navigator as unknown as {
        usb?: { requestDevice: (opts: { filters: unknown[] }) => Promise<{ productName?: string; manufacturerName?: string }> };
        serial?: { requestPort: () => Promise<{ getInfo: () => { usbVendorId?: number } }> };
      };
      if (navAny.usb) {
        const device = await navAny.usb.requestDevice({ filters: [] });
        const label = [device.manufacturerName, device.productName].filter(Boolean).join(' ') || 'USB Thermal Printer';
        const next = { ...hw, pairedDeviceName: label };
        setHw(next);
        saveHardwareConfig(next);
        notifyToast('success', 'USB Printer Paired', `Connected to ${label}.`);
        return;
      }
      if (navAny.serial) {
        await navAny.serial.requestPort();
        const next = { ...hw, pairedDeviceName: 'Serial POS Printer (COM Port)' };
        setHw(next);
        saveHardwareConfig(next);
        notifyToast('success', 'Serial Port Paired', 'Serial thermal printer port authorized.');
        return;
      }
      notifyToast('info', 'Use System Printer Dialog', 'Your mobile/browser prints via the native OS print queue (Wi-Fi, Bluetooth, or USB).');
    } catch {
      notifyToast('info', 'Pairing Cancelled', 'No USB/Serial device was selected.');
    }
  };

  const handleCheckCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraCheck('unavailable');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      stream.getTracks().forEach((t) => t.stop());
      setCameraCheck('ok');
      notifyToast('success', 'Camera Ready', 'Camera permission is active for live POS barcode scanning.');
    } catch {
      setCameraCheck('unavailable');
      notifyToast('warning', 'Camera Blocked', 'Allow camera access in browser site settings to scan barcodes with your phone camera.');
    }
  };

  const paperLabel = useMemo(() => {
    switch (hw.printerProfile) {
      case 'thermal_58mm':
        return '58mm Thermal';
      case 'thermal_80mm':
        return '80mm Thermal';
      case 'a5_half':
        return 'A5 Half-Sheet';
      default:
        return 'A4 Standard';
    }
  }, [hw.printerProfile]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Printer Profile & Receipt Options */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Printer className="w-4 h-4 text-[#C6A24B]" />
              <h2 className="font-display text-sm font-bold">Receipt &amp; Invoice Printer Setup</h2>
            </div>
            <span className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              {paperLabel}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            {(
              [
                { id: 'thermal_80mm', title: '80mm Thermal', sub: 'Standard POS roll' },
                { id: 'thermal_58mm', title: '58mm Thermal', sub: 'Compact Bluetooth' },
                { id: 'a4_laser', title: 'A4 Page', sub: 'Office / wholesale' },
                { id: 'a5_half', title: 'A5 Half', sub: 'Compact memo' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setHw({ ...hw, printerProfile: opt.id })}
                className={`rounded-xl border p-3 text-start transition cursor-pointer ${
                  hw.printerProfile === opt.id
                    ? 'border-[#0C3B2E] bg-[#0C3B2E] text-white'
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                }`}
              >
                <p className="font-bold">{opt.title}</p>
                <p className={`text-[10px] mt-0.5 ${hw.printerProfile === opt.id ? 'text-emerald-200' : 'text-slate-500'}`}>
                  {opt.sub}
                </p>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
            <div>
              <label className="block font-semibold mb-1">Receipt Copies per Print</label>
              <select
                value={hw.receiptCopies}
                onChange={(e) => setHw({ ...hw, receiptCopies: Number(e.target.value) === 2 ? 2 : 1 })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-semibold"
              >
                <option value={1}>1 Copy (Customer Copy)</option>
                <option value={2}>2 Copies (Customer + Counter Copy)</option>
              </select>
            </div>

            <div className="flex flex-col justify-end gap-2">
              <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={hw.autoPrintAfterSale}
                  onChange={(e) => setHw({ ...hw, autoPrintAfterSale: e.target.checked })}
                  className="rounded border-slate-300"
                />
                <span>Auto-trigger print dialog right after checkout</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={hw.showBarcodeOnReceipt}
                  onChange={(e) => setHw({ ...hw, showBarcodeOnReceipt: e.target.checked })}
                  className="rounded border-slate-300"
                />
                <span>Print Invoice Barcode on Receipts</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={hw.cashDrawerKick}
                  onChange={(e) => setHw({ ...hw, cashDrawerKick: e.target.checked })}
                  className="rounded border-slate-300"
                />
                <span>Send Cash Drawer Kick on Cash Print (RJ11)</span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleTestPrint}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[#C6A24B]" />
              Print Test Slip ({paperLabel})
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveHardware()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0C3B2E] hover:bg-[#125240] px-5 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-[#E5B84B]" />
              {saving ? 'Saving...' : 'Save Printer Settings'}
            </button>
          </div>
        </div>

        {/* Barcode Scanner, Audio Beep & USB/Bluetooth Peripherals */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Barcode className="w-4 h-4 text-[#C6A24B]" />
              <h3 className="font-display text-sm font-bold">Barcode Scanner &amp; Audio Beep</h3>
            </div>

            <div className="space-y-2 text-xs">
              <label className="block font-medium">Test USB / Bluetooth Barcode Gun Here</label>
              <input
                value={testScanInput}
                onChange={(e) => setTestScanInput(e.target.value)}
                onKeyDown={handleTestScannerKeyDown}
                placeholder="Click here & scan any product barcode..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
              />
              {lastScannedProduct && (
                <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                  {lastScannedProduct}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={hw.scannerBeepEnabled}
                  onChange={(e) => {
                    const next = { ...hw, scannerBeepEnabled: e.target.checked };
                    setHw(next);
                    saveHardwareConfig(next);
                  }}
                  className="rounded border-slate-300"
                />
                <span>Play Scan Beep on POS</span>
              </label>

              <button
                type="button"
                onClick={() => playPosBeep()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Volume2 className="w-3.5 h-3.5 text-[#C6A24B]" />
                Test Beep
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-3 text-xs">
            <div className="flex items-center gap-2">
              <Usb className="w-4 h-4 text-[#0C3B2E] dark:text-[#E5B84B]" />
              <h3 className="font-display text-sm font-bold">Direct Hardware &amp; Camera</h3>
            </div>

            <div className="rounded-lg bg-slate-50 dark:bg-[#090E14] border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Paired Direct Device:</span>
                <span className="font-semibold">
                  {hw.pairedDeviceName || (webUsbSupported || webSerialSupported ? 'OS Print Queue (Default)' : 'System / Bluetooth Print')}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Phone Camera Scanner:</span>
                <span className="font-semibold">
                  {cameraCheck === 'ok' ? 'Verified Active' : cameraCheck === 'unavailable' ? 'Permission Needed' : 'Tap Test Below'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handlePairUsbOrSerial()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 font-semibold cursor-pointer hover:border-[#0C3B2E]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Pair USB / Serial Printer
              </button>
              <button
                type="button"
                onClick={() => void handleCheckCamera()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0C3B2E] text-white px-3 py-2 font-semibold cursor-pointer hover:bg-[#125240]"
              >
                <Camera className="w-3.5 h-3.5 text-[#E5B84B]" />
                Test Camera
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Printable Test Receipt Preview (active on screen & for @media print) */}
      {showTestPrintSlip && (
        <div className="rounded-xl border border-emerald-500/35 bg-white dark:bg-[#131C28] p-5 space-y-3">
          <div className="flex items-center justify-between print:hidden">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4" />
              Test Print Slip Ready ({paperLabel})
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-lg bg-[#0C3B2E] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                Print Again
              </button>
              <button
                type="button"
                onClick={() => setShowTestPrintSlip(false)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>

          <div
            id="kahf-printable-invoice"
            className={`mx-auto bg-white text-slate-900 border border-slate-300 rounded-lg p-4 ${
              hw.printerProfile === 'thermal_58mm'
                ? 'max-w-[230px] text-[11px]'
                : isThermal
                ? 'max-w-[310px] text-xs'
                : 'max-w-xl text-xs'
            }`}
          >
            <div className="text-center border-b border-dashed border-slate-400 pb-2 mb-2">
              <p className="font-bold text-sm">{settings.businessName}</p>
              <p className="text-[11px] text-slate-600">{settings.location}</p>
              {settings.phone && <p className="text-[11px] font-mono">{settings.phone}</p>}
              <p className="text-[10px] font-mono mt-1">HARDWARE ALIGNMENT TEST SLIP</p>
            </div>
            <div className="space-y-1 text-[11px] font-mono">
              <div className="flex justify-between">
                <span>Paper Profile:</span>
                <span>{paperLabel}</span>
              </div>
              <div className="flex justify-between">
                <span>Copies:</span>
                <span>{hw.receiptCopies}</span>
              </div>
              <div className="flex justify-between">
                <span>Time:</span>
                <span>{formatDateTimeKarachi(new Date(), settings.timezone)}</span>
              </div>
              {storeExtras.raastId && (
                <div className="flex justify-between">
                  <span>Raast ID:</span>
                  <span>{storeExtras.raastId}</span>
                </div>
              )}
            </div>
            {hw.showBarcodeOnReceipt && (
              <div className="mt-3 flex justify-center">
                <BarcodeSvg value="KAHF-TEST-001" height={34} />
              </div>
            )}
            <p className="text-center text-[10px] text-slate-500 mt-2">
              {settings.invoiceFooter || 'Thank you for shopping with Kahf Traders'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
